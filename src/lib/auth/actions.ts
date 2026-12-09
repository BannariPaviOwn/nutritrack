"use server";

import bcrypt from "bcryptjs";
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
import { createClient } from "@/lib/supabase/server";
import { randomUUID } from "crypto";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  name: z.string().min(1).max(80).optional(),
  gender: z.enum(["male", "female"]).optional(),
  phone: z.string().min(1).max(30).optional(),
});

export type AuthState = {
  error?: string;
  success?: string;
};

export async function signupAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
    name: String(formData.get("name") ?? "").trim() || undefined,
    gender: String(formData.get("gender") ?? "").trim() || undefined,
    phone: String(formData.get("phone") ?? "").trim() || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { email, password, name, gender } = parsed.data;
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
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: displayName, gender, phone } },
    });
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already registered") || msg.includes("already been registered")) {
        return { error: "An account with this email already exists. Try logging in." };
      }
      if (msg.includes("rate limit") || msg.includes("email rate limit")) {
        return {
          error:
            "Email rate limit exceeded — Supabase Auth is throttling confirmation emails. Wait a few minutes and try again, or turn off “Confirm email” under Authentication → Providers for local testing.",
        };
      }
      return { error: error.message };
    }

    if (!data.session) {
      return {
        success:
          "Check your email to confirm your account, then log in. (Or disable email confirmations in Supabase Auth → Providers for local testing.)",
      };
    }

    const userId = data.user?.id;
    // Clinic patient details live in public.patients (not Auth-only / not for admins).
    if (userId && !isAdminEmail(email)) {
      const { error: patientError } = await supabase.from("patients").upsert(
        {
          id: userId,
          email,
          name: displayName,
          gender,
          phone,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (patientError) return { error: patientError.message };
    }

    // Patients with incomplete profiles go to /onboarding; admins → /admin.
    redirect(postAuthHomePath(email));
  }

  const passwordHash = await bcrypt.hash(password, 10);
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
        password_hash: passwordHash,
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
  const parsed = credentialsSchema.safeParse({
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { email, password } = parsed.data;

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
        return { error: "Wrong email or password. Check your details and try again." };
      }
      if (msg.includes("email not confirmed")) {
        return {
          error:
            "Confirm your email before logging in (check inbox), or disable confirmations in Supabase Auth for testing.",
        };
      }
      return { error: error.message };
    }
    redirect(postAuthHomePath(email));
  }

  try {
    const { readStore } = await import("@/lib/local/db");
    const store = await readStore();
    const user = store.users.find((u) => u.email === email);
    if (!user) return { error: "Invalid email or password" };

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
