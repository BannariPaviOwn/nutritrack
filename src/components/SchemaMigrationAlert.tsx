import {
  MEAL_TIP_MIGRATION_FILES,
  SCHEMA_BOOTSTRAP_FILE,
} from "@/lib/supabase/schema-error";

export function SchemaMigrationAlert({
  table = "meal_tip_charts",
  detail,
}: {
  table?: string;
  detail?: string;
}) {
  return (
    <div
      role="alert"
      className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-950"
    >
      <p className="font-semibold text-amber-950">
        Database schema incomplete — table{" "}
        <code className="rounded bg-amber-100/80 px-1 text-xs">
          public.{table}
        </code>{" "}
        is missing
      </p>
      {detail ? (
        <p className="mt-2 text-amber-900/90">{detail}</p>
      ) : (
        <p className="mt-2 text-amber-900/90">
          Supabase is configured, but meal-tip migrations were never applied (or
          only partially). Stay on Supabase — do not switch to local JSON to
          “fix” this if you need cloud data.
        </p>
      )}
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-amber-950">
        <li>
          Open your project at{" "}
          <span className="font-medium">supabase.com/dashboard</span> →{" "}
          <span className="font-medium">SQL Editor</span>
        </li>
        <li>
          <span className="font-medium">Fresh project (preferred):</span> paste
          and run the full contents of{" "}
          <code className="rounded bg-amber-100/80 px-1 text-xs">
            {SCHEMA_BOOTSTRAP_FILE}
          </code>
        </li>
        <li>
          <span className="font-medium">Existing older schema:</span> run these
          files in order (do not invent credentials — use the SQL Editor only):
          <ul className="mt-1 list-disc space-y-0.5 pl-5 font-mono text-xs">
            {MEAL_TIP_MIGRATION_FILES.map((file) => (
              <li key={file}>{file.replace("supabase/migrations/", "")}</li>
            ))}
          </ul>
        </li>
        <li>
          Confirm{" "}
          <code className="rounded bg-amber-100/80 px-1 text-xs">
            meal_tip_charts
          </code>
          ,{" "}
          <code className="rounded bg-amber-100/80 px-1 text-xs">
            meal_tip_days
          </code>
          , and{" "}
          <code className="rounded bg-amber-100/80 px-1 text-xs">
            app_admins
          </code>{" "}
          appear in Table Editor, then refresh this page.
        </li>
      </ol>
    </div>
  );
}
