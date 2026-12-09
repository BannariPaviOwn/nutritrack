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
          Takes a minute. Next you&apos;ll add height, weight, and food preferences —
          then you can log daily metrics.
        </p>
      </div>
      {status.misconfigured ? <DataModeBanner /> : null}
      {status.mode === "local" && !status.misconfigured ? (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
          You&apos;re on <span className="font-semibold">local demo storage</span>.
          Accounts stay on this device. Connect Supabase (README) for cloud backup
          across devices.
        </p>
      ) : null}
      <AuthForm mode="signup" />
      <DataModeBanner compact />
    </div>
  );
}
