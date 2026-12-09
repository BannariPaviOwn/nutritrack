import { Alert } from "@/components/ui";
import { getDataBackendStatus } from "@/lib/mode";

/** Surfaces misconfigured Supabase env or clarifies local vs cloud storage. */
export function DataModeBanner({
  compact = false,
}: {
  compact?: boolean;
}) {
  const status = getDataBackendStatus();

  if (status.misconfigured) {
    return (
      <Alert>
        {status.hint}
      </Alert>
    );
  }

  if (compact) {
    return (
      <p className="text-center text-xs text-slate-500">
        Storage:{" "}
        <span className="font-medium text-slate-700">{status.label}</span>
        {status.mode === "supabase" ? (
          <>
            {" "}
            — demo@ / coach@nutritrack.local need{" "}
            <span className="font-medium text-slate-600">DATA_MODE=local</span>
          </>
        ) : null}
      </p>
    );
  }

  if (status.mode === "local") {
    return (
      <p className="rounded-xl border border-amber-200/80 bg-amber-50/90 px-3 py-2 text-xs leading-relaxed text-amber-950">
        <span className="font-semibold">Local demo storage.</span>{" "}
        {status.hint}
      </p>
    );
  }

  return (
    <p className="rounded-xl border border-teal-200/80 bg-teal-50/80 px-3 py-2 text-xs leading-relaxed text-teal-950">
      <span className="font-semibold">Cloud storage (Supabase).</span>{" "}
      {status.hint}
    </p>
  );
}
