import { AuthForm } from "@/components/AuthForm";
import { DataModeBanner } from "@/components/DataModeBanner";
import { getDataBackendStatus } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  const status = getDataBackendStatus();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Create your account</h1>
        <p className="mt-1 text-sm text-slate-600">
          No password. Submit name, email, and phone — your account is created
          right away, then you&apos;ll add height, weight, and food preferences.
        </p>
      </div>
      {status.misconfigured ? <DataModeBanner /> : null}
      {status.mode === "local" && !status.misconfigured ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
          You&apos;re on <span className="font-semibold">local demo storage</span>.
          Your account is created and you&apos;re signed in right away. Connect
          Supabase (README) for cloud backup across devices.
        </p>
      ) : null}
      {status.mode === "supabase" && !status.misconfigured ? (
        <p className="rounded-xl border border-teal-200/80 bg-teal-50/80 px-3 py-2 text-xs leading-relaxed text-teal-950">
          Patient signup only — no password and no email wait. After create,
          you&apos;ll add height, weight, and food likes. Coming back later? Use
          Log in → email login link. Doctors are added by the clinic in Supabase
          (Auth user + <span className="font-semibold">app_admins</span> +{" "}
          <span className="font-semibold">ADMIN_EMAILS</span>), not via this form.
        </p>
      ) : null}
      <AuthForm mode="signup" />
      <DataModeBanner compact />
    </div>
  );
}
