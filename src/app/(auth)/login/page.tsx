import { AuthForm } from "@/components/AuthForm";
import { DataModeBanner } from "@/components/DataModeBanner";
import { Alert } from "@/components/ui";
import { dataModeLabel, getDataBackendStatus } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const mode = dataModeLabel();
  const status = getDataBackendStatus();
  const params = await searchParams;
  const callbackError =
    params.error === "missing_code" || params.error === "auth_callback"
      ? "That login link is invalid or expired. Request a new one below."
      : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-600">
          {mode === "supabase"
            ? "Returning patients: email yourself a login link (no password). New patients create an account instantly on Sign up. Doctors: clinic staff password login."
            : "Patients sign in by email (no password). Demo / clinic accounts can still use a password."}
        </p>
      </div>
      {callbackError ? <Alert>{callbackError}</Alert> : null}
      {status.misconfigured ? <DataModeBanner /> : null}
      {mode === "supabase" && !status.misconfigured ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
          Clinic doctors are provisioned in Supabase Auth +{" "}
          <span className="font-semibold">app_admins</span> /{" "}
          <span className="font-semibold">ADMIN_EMAILS</span> with a password —
          use “Clinic staff / password login”. They skip height/weight
          onboarding and land on the patient roster. See README.
        </p>
      ) : null}
      <AuthForm mode="login" showDemoHint={mode === "local"} />
      <DataModeBanner compact />
    </div>
  );
}
