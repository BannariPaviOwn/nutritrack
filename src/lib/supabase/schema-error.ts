/**
 * Detect PostgREST "table not in schema cache" errors (unapplied migrations)
 * and surface a clear fix path. Keep Supabase as source of truth when configured —
 * do not silently fall back to local JSON.
 */

export const MEAL_TIP_MIGRATION_FILES = [
  "supabase/migrations/001_daily_metrics_and_food_prefs.sql",
  "supabase/migrations/002_meal_tip_charts.sql",
  "supabase/migrations/003_admin_patient_access.sql",
  "supabase/migrations/004_meal_menu_items.sql",
  "supabase/migrations/005_meal_plan_assignments.sql",
  "supabase/migrations/006_patient_health_intake.sql",
  "supabase/migrations/007_meal_menu_recipes.sql",
  "supabase/migrations/008_patients_table.sql",
] as const;

/** Preferred single-file bootstrap (includes all of the above on this branch). */
export const SCHEMA_BOOTSTRAP_FILE = "supabase/schema.sql";

export class SchemaMissingError extends Error {
  readonly table: string;
  readonly code?: string;

  constructor(table: string, options?: { causeMessage?: string; code?: string }) {
    super(formatSchemaMissingMessage(table, options?.causeMessage));
    this.name = "SchemaMissingError";
    this.table = table;
    this.code = options?.code;
  }
}

export function isMissingRelationError(error: {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
} | null | undefined): boolean {
  if (!error) return false;
  // PostgREST: relation/table missing from schema cache
  if (error.code === "PGRST205") return true;
  const blob = [error.message, error.details, error.hint]
    .filter(Boolean)
    .join(" ");
  return (
    /Could not find the table/i.test(blob) ||
    /schema cache/i.test(blob) ||
    /relation ["'].+["'] does not exist/i.test(blob)
  );
}

export function isSchemaMissingError(error: unknown): error is SchemaMissingError {
  return (
    error instanceof SchemaMissingError ||
    (error instanceof Error && error.name === "SchemaMissingError")
  );
}

export function throwIfMissingRelation(
  error: { message?: string; code?: string; details?: string; hint?: string } | null,
  table: string,
): void {
  if (!error) return;
  if (isMissingRelationError(error)) {
    throw new SchemaMissingError(table, {
      causeMessage: error.message,
      code: error.code,
    });
  }
}

export function formatSchemaMissingMessage(
  table: string,
  causeMessage?: string,
): string {
  const cause = causeMessage?.trim() ? ` (${causeMessage.trim()})` : "";
  return [
    `Missing database table public.${table}${cause}.`,
    `In the Supabase Dashboard → SQL Editor, run ${SCHEMA_BOOTSTRAP_FILE} (full bootstrap on this branch),`,
    `or apply migrations in order: ${MEAL_TIP_MIGRATION_FILES.map((f) => f.replace("supabase/migrations/", "")).join(" → ")}.`,
    "Then refresh this page. Do not invent credentials; use your project’s SQL Editor.",
  ].join(" ");
}
