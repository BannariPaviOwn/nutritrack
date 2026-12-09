import { NextResponse } from "next/server";
import { isAdminEmail, postAuthHomePath } from "@/lib/auth/admin-emails";
import { createClient } from "@/lib/supabase/server";

/**
 * Supabase return-login magic-link / email OTP landing route.
 * (Create account is instant and does not use this path.)
 * Exchanges ?code= for a session, then ensures clinic patient row exists.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next");

  if (!code) {
    const login = new URL("/login", url.origin);
    login.searchParams.set("error", "missing_code");
    return NextResponse.redirect(login);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const login = new URL("/login", url.origin);
    login.searchParams.set("error", "auth_callback");
    return NextResponse.redirect(login);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const email = user?.email ?? "";

  // Safety net: persist patient details from signup metadata if patients exists.
  // Primary path is the Auth trigger (handle_new_user); this covers races / older DBs.
  if (user && email && !isAdminEmail(email)) {
    const meta = user.user_metadata ?? {};
    const name =
      (typeof meta.name === "string" && meta.name.trim()) ||
      email.split("@")[0];
    const gender =
      meta.gender === "male" || meta.gender === "female" ? meta.gender : null;
    const phone =
      typeof meta.phone === "string" && meta.phone.trim()
        ? meta.phone.trim()
        : null;

    const { error: patientError } = await supabase.from("patients").upsert(
      {
        id: user.id,
        email,
        name,
        gender,
        phone,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );

    // If patients table is not migrated yet, fall back to profiles identity only.
    if (patientError) {
      await supabase.from("profiles").upsert(
        {
          id: user.id,
          email,
          name,
          gender,
          phone,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
    }
  }

  const safeNext =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : postAuthHomePath(email);

  return NextResponse.redirect(new URL(safeNext, url.origin));
}
