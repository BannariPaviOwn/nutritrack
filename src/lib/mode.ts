/**
 * Data backend selection.
 *
 * Resolution order:
 * 1) DATA_MODE=local → always JSON store (demo / offline)
 * 2) DATA_MODE=supabase → Supabase (requires URL + anon key)
 * 3) Unset / other → auto: Supabase when URL + anon key are set, else local
 *
 * Production / multi-device user data should use Supabase.
 */
export type DataMode = "local" | "supabase";

export type DataBackendStatus = {
  /** Effective backend actually used for reads/writes. */
  mode: DataMode;
  /** Raw DATA_MODE env (may be empty). */
  requested: string | null;
  hasUrl: boolean;
  hasAnonKey: boolean;
  /** DATA_MODE=supabase but keys missing — do not invent credentials. */
  misconfigured: boolean;
  label: "Supabase" | "Local JSON";
  hint: string;
};

function hasSupabaseEnv(): { hasUrl: boolean; hasAnonKey: boolean } {
  const hasUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const hasAnonKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());
  return { hasUrl, hasAnonKey };
}

export function getDataMode(): DataMode {
  const raw = process.env.DATA_MODE?.trim().toLowerCase() ?? "";
  const { hasUrl, hasAnonKey } = hasSupabaseEnv();
  const keysOk = hasUrl && hasAnonKey;

  if (raw === "local") return "local";
  if (raw === "supabase") {
    // Prefer failing closed to local store only when keys are absent so the
    // app still boots; UI surfaces misconfigured status separately.
    return keysOk ? "supabase" : "local";
  }

  // Auto: credentials present → Supabase; otherwise local demo store.
  return keysOk ? "supabase" : "local";
}

export function getDataBackendStatus(): DataBackendStatus {
  const requested = process.env.DATA_MODE?.trim() || null;
  const { hasUrl, hasAnonKey } = hasSupabaseEnv();
  const keysOk = hasUrl && hasAnonKey;
  const requestedSupabase = requested?.toLowerCase() === "supabase";
  const misconfigured = requestedSupabase && !keysOk;
  const mode = getDataMode();

  let hint: string;
  if (misconfigured) {
    hint =
      "DATA_MODE is supabase but NEXT_PUBLIC_SUPABASE_URL / ANON_KEY are missing. Add keys from your Supabase project (see README), then restart the app. Falling back to local JSON until then.";
  } else if (mode === "supabase") {
    hint =
      "Saving to your Supabase project (Postgres + Auth). Demo emails like demo@nutritrack.local / coach@nutritrack.local only work when DATA_MODE=local — sign up a real account here, or switch to local for demos.";
  } else if (requested?.toLowerCase() === "local") {
    hint =
      "Local JSON mode (DATA_MODE=local). For durable cloud storage, set Supabase URL + anon key and DATA_MODE=supabase (or leave DATA_MODE unset once keys are present).";
  } else {
    hint =
      "Local JSON demo store. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local to persist in Supabase automatically.";
  }

  return {
    mode,
    requested,
    hasUrl,
    hasAnonKey,
    misconfigured,
    label: mode === "supabase" ? "Supabase" : "Local JSON",
    hint,
  };
}

export function isSupabaseConfigured(): boolean {
  return getDataMode() === "supabase";
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return secret;
  // Dev / demo fallback so local mode boots without .env.
  // Production (Vercel) should set AUTH_SECRET explicitly.
  if (process.env.VERCEL) {
    console.warn(
      "[nutritrack] AUTH_SECRET is not set on Vercel; using insecure fallback. Set AUTH_SECRET in project env.",
    );
  }
  return "nutritrack-dev-secret-change-me";
}

export function dataModeLabel(): "supabase" | "local" {
  return isSupabaseConfigured() ? "supabase" : "local";
}

export function isVercelRuntime(): boolean {
  return Boolean(process.env.VERCEL);
}
