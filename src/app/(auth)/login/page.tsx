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
            ? "Log in with the email you signed up in Supabase Auth (not the local demo addresses)."
            : "Log in to continue tracking weight, meals, and daily metrics."}
        </p>
      </div>
      {status.misconfigured ? <DataModeBanner /> : null}
      <AuthForm mode="login" showDemoHint={mode === "local"} />
      <DataModeBanner compact />
    </div>
  );
}
