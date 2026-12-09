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
          No password — we email you a secure link. Then you&apos;ll add height,
          weight, and food preferences so you can log daily metrics.
        </p>
      </div>
      {status.misconfigured ? <DataModeBanner /> : null}
      {status.mode === "local" && !status.misconfigured ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
          You&apos;re on <span className="font-semibold">local demo storage</span>.
          No email is sent — your account is created and you&apos;re signed in
          right away. Connect Supabase (README) for cloud backup across devices.
        </p>
      ) : null}
      {status.mode === "supabase" && !status.misconfigured ? (
        <p className="rounded-xl border border-teal-200/80 bg-teal-50/80 px-3 py-2 text-xs leading-relaxed text-teal-950">
          Patient signup only — we send a magic link to your email (no password).
          After you open it, you&apos;ll add height, weight, and food likes.
          Doctors are added by the clinic in Supabase (Auth user +{" "}
          <span className="font-semibold">app_admins</span> +{" "}
          <span className="font-semibold">ADMIN_EMAILS</span>), not via this form.
        </p>
      ) : null}
      <AuthForm mode="signup" />
      <DataModeBanner compact />
    </div>
  );
}
