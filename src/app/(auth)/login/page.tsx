import { AuthForm } from "@/components/AuthForm";
import { DataModeBanner } from "@/components/DataModeBanner";
import { dataModeLabel, getDataBackendStatus } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const mode = dataModeLabel();
  const status = getDataBackendStatus();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-600">
          {mode === "supabase"
            ? "Patients: use the email you signed up with. Doctors: use the clinic account added in Supabase (not patient Sign up)."
            : "Log in to continue tracking weight, meals, and daily metrics."}
        </p>
      </div>
      {status.misconfigured ? <DataModeBanner /> : null}
      {mode === "supabase" && !status.misconfigured ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
          Clinic doctors are provisioned in Supabase Auth +{" "}
          <span className="font-semibold">app_admins</span> /{" "}
          <span className="font-semibold">ADMIN_EMAILS</span> — they skip
          height/weight onboarding and land on the patient roster. See README.
        </p>
      ) : null}
      <AuthForm mode="login" showDemoHint={mode === "local"} />
      <DataModeBanner compact />
    </div>
  );
}
