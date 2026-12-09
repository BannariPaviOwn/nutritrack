"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isAdminEmail, postAuthHomePath } from "@/lib/auth/admin-emails";
import {
  clearSessionCookie,
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth/session";
import {
  isValidPhone,
  normalizePhoneInput,
} from "@/lib/health-concerns";
import { StoreWriteError, updateStore } from "@/lib/local/db";
import { isSupabaseConfigured } from "@/lib/mode";
import {
  createClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { randomBytes, randomUUID } from "crypto";
import type { User } from "@supabase/supabase-js";

const signupSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(80).optional(),
  gender: z.enum(["male", "female"]).optional(),
  phone: z.string().min(1).max(30).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().optional(),
  intent: z.enum(["magic", "password"]).optional(),
});

export type AuthState = {
  error?: string;
  success?: string;
};

const RATE_LIMIT_SIGNUP_HINT =
  "Supabase is rate-limiting confirmation emails. For silent Create account: add SUPABASE_SERVICE_ROLE_KEY (server-only) to .env.local, or turn off “Confirm email” under Authentication → Providers → Email. Magic-link emails are only for Login.";

function friendlyAuthError(message: string, context: "signup" | "login" = "login"): string {
  const msg = message.toLowerCase();
  if (msg.includes("rate limit") || msg.includes("email rate limit")) {
    if (context === "signup") return RATE_LIMIT_SIGNUP_HINT;
    return "Too many emails sent just now. Wait about a minute, then try again.";
  }
  if (msg.includes("already registered") || msg.includes("already been registered")) {
    return "An account with this email already exists. On Login, use “Email me a login link”.";
  }
  if (msg.includes("signups not allowed") || msg.includes("signup is disabled")) {
    return "New signups are disabled in Supabase Auth. Ask the clinic to enable email signups.";
  }
  return message;
}

/** Hidden Auth password for passwordless patients — never shown or stored by the app. */
function randomAuthPassword(): string {
  return randomBytes(32).toString("base64url");
}

async function ensurePatientRow(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: User,
  details: { name: string; gender: "male" | "female"; phone: string },
): Promise<void> {
  const email = user.email ?? "";
  if (!email || isAdminEmail(email)) return;

  const { error: patientError } = await supabase.from("patients").upsert(
    {
      id: user.id,
      email,
      name: details.name,
      gender: details.gender,
      phone: details.phone,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );

  // Older DBs without patients: keep slim profiles identity in sync.
  if (patientError) {
    await supabase.from("profiles").upsert(
      {
        id: user.id,
        email,
        name: details.name,
        gender: details.gender,
        phone: details.phone,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
  }
}

async function appOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  if (host) return `${proto}://${host}`;
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return "http://localhost:3000";
}

function magicLinkRedirectTo(origin: string): string {
  return `${origin}/auth/callback`;
}

export async function signupAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = signupSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    name: String(formData.get("name") ?? "").trim() || undefined,
    gender: String(formData.get("gender") ?? "").trim() || undefined,
    phone: String(formData.get("phone") ?? "").trim() || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { email, name, gender } = parsed.data;
  if (!gender) {
    return { error: "Please select male or female" };
  }

  const phoneRaw = parsed.data.phone ?? "";
  if (!phoneRaw) {
    return { error: "Enter your phone number" };
  }
  if (!isValidPhone(phoneRaw)) {
    return {
      error:
        "Enter a valid phone number (10-digit India mobile, or include country code)",
    };
  }
  const phone = normalizePhoneInput(phoneRaw);

  const displayName = name ?? email.split("@")[0];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    // Instant passwordless signup: random secret password the patient never sees.
    // Prefer admin.createUser (no email) when SUPABASE_SERVICE_ROLE_KEY is set.
    // Fallback: anon signUp — requires Confirm email OFF to avoid rate limits / email gate.
    // name/gender/phone go into user_metadata → handle_new_user → patients.
    // Never call signInWithOtp here — magic links are login-only.
    const password = randomAuthPassword();
    const meta = { name: displayName, gender, phone };
    let user: User | null = null;

    const admin = createServiceRoleClient();
    if (admin) {
      const { data: created, error: createError } =
        await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: meta,
        });
      if (createError) {
        return { error: friendlyAuthError(createError.message, "signup") };
      }
      user = created.user;

      // Establish cookie session with the anon SSR client (no email).
      const { data: signedIn, error: signInError } =
        await supabase.auth.signInWithPassword({ email, password });
      if (signInError || !signedIn.session) {
        return {
          error:
            "Account was created, but signing in failed. Open Login and use “Email me a login link”.",
        };
      }
      user = signedIn.user;
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: meta },
      });
      if (error) {
        return { error: friendlyAuthError(error.message, "signup") };
      }

      user = data.user;
      if (!data.session) {
        // Confirm-email still enabled: try immediate sign-in (works only if confirm is off
        // or auto-confirm is configured). Otherwise tell the clinic what to change.
        const { data: signedIn, error: signInError } =
          await supabase.auth.signInWithPassword({ email, password });
        if (signInError || !signedIn.session) {
          return {
            error:
              "Account may have been created, but Supabase still requires email confirmation. In Authentication → Providers → Email, turn off “Confirm email”, then open Login and use “Email me a login link”. Or set SUPABASE_SERVICE_ROLE_KEY for silent create (no email).",
          };
        }
        user = signedIn.user;
      }
    }

    if (user) {
      await ensurePatientRow(supabase, user, {
        name: displayName,
        gender,
        phone,
      });
    }

    redirect(postAuthHomePath(email));
  }

  // Local JSON mode: no email delivery — create the patient and sign in immediately.
  const now = new Date().toISOString();
  const id = randomUUID();

  try {
    await updateStore((store) => {
      if (store.users.some((u) => u.email === email)) {
        throw new Error("An account with this email already exists");
      }
      store.users.push({
        id,
        email,
        name: displayName,
        password_hash: null,
        created_at: now,
      });
      // Admins/doctors are users only — not written into patients.
      if (!isAdminEmail(email)) {
        store.patients.push({
          id,
          email,
          name: displayName,
          gender,
          phone,
          height_cm: null,
          height_unit: "cm",
          starting_weight_kg: null,
          target_weight_kg: null,
          weight_unit: "kg",
          daily_calorie_goal: null,
          food_likes: null,
          food_dislikes: null,
          health_concerns: [],
          prior_fracture_or_surgery: null,
          prior_surgery_notes: null,
          intake_comments: null,
          meal_tip_chart_id: null,
          created_at: now,
          updated_at: now,
        });
      }
    });
  } catch (error) {
    if (error instanceof StoreWriteError) {
      return { error: error.message };
    }
    return {
      error: error instanceof Error ? error.message : "Could not create account",
    };
  }

  const token = await createSessionToken({
    id,
    email,
    name: displayName,
  });
  await setSessionCookie(token);
  redirect(postAuthHomePath(email));
}

export async function loginAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? "") || undefined,
    intent: String(formData.get("intent") ?? "").trim() || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { email, password } = parsed.data;
  const intent =
    parsed.data.intent ?? (password ? "password" : "magic");

  if (intent === "password") {
    if (!password || password.length < 6) {
      return { error: "Enter your clinic password (at least 6 characters)." };
    }
    return loginWithPassword(email, password);
  }

  return loginWithMagicLink(email);
}

async function loginWithMagicLink(email: string): Promise<AuthState> {
  if (isSupabaseConfigured()) {
    if (email.endsWith("@nutritrack.local")) {
      return {
        error:
          "Demo emails (@nutritrack.local) exist only in local JSON mode. Create an account with Sign up, or set DATA_MODE=local in .env.local and restart to use coach@ / demo@ credentials.",
      };
    }
    const supabase = await createClient();
    const origin = await appOrigin();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: magicLinkRedirectTo(origin),
      },
    });
    if (error) {
      const msg = error.message.toLowerCase();
      if (
        msg.includes("signups not allowed") ||
        msg.includes("user not found") ||
        msg.includes("unable to validate")
      ) {
        return {
          error:
            "No account found for that email. Create an account first, or ask the clinic if you need a staff login.",
        };
      }
      return { error: friendlyAuthError(error.message) };
    }
    return {
      success:
        "Check your email for a login link. Open it on this device to continue.",
    };
  }

  // Local mode: passwordless patients sign in by email only (no SMTP).
  try {
    const { readStore } = await import("@/lib/local/db");
    const store = await readStore();
    const user = store.users.find((u) => u.email === email);
    if (!user) {
      return { error: "No account found for that email. Create an account first." };
    }
    if (user.password_hash) {
      return {
        error:
          "This account uses a password. Expand “Clinic staff / password login” and sign in with your password.",
      };
    }

    const token = await createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(token);
  } catch (error) {
    if (error instanceof StoreWriteError) {
      return { error: error.message };
    }
    return {
      error:
        error instanceof Error
          ? error.message
          : "Could not load local account data",
    };
  }
  redirect(postAuthHomePath(email));
}

async function loginWithPassword(
  email: string,
  password: string,
): Promise<AuthState> {
  if (isSupabaseConfigured()) {
    if (email.endsWith("@nutritrack.local")) {
      return {
        error:
          "Demo emails (@nutritrack.local) exist only in local JSON mode. Create an account with Sign up, or set DATA_MODE=local in .env.local and restart to use coach@ / demo@ credentials.",
      };
    }
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
        return {
          error:
            "Wrong email or password. Patients: use “Email me a login link” instead. Clinic staff: check the password set in Supabase Auth.",
        };
      }
      if (msg.includes("email not confirmed")) {
        return {
          error:
            "This account still needs email confirmation in Supabase. Patients: use “Email me a login link”. Clinic: turn off “Confirm email” under Authentication → Providers → Email for instant signup.",
        };
      }
      return { error: friendlyAuthError(error.message) };
    }
    redirect(postAuthHomePath(email));
  }

  try {
    const { readStore } = await import("@/lib/local/db");
    const store = await readStore();
    const user = store.users.find((u) => u.email === email);
    if (!user || !user.password_hash) {
      return {
        error:
          user && !user.password_hash
            ? "This account has no password. Use “Email me a login link” (instant in local mode)."
            : "Invalid email or password",
      };
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return { error: "Invalid email or password" };

    const token = await createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(token);
  } catch (error) {
    if (error instanceof StoreWriteError) {
      return { error: error.message };
    }
    return {
      error:
        error instanceof Error
          ? error.message
          : "Could not load local account data",
    };
  }
  redirect(postAuthHomePath(email));
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  await clearSessionCookie();
  redirect("/login");
}
