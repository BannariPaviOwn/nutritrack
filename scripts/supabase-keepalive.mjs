/**
 * Lightweight Supabase keep-alive ping.
 *
 * Free-tier projects pause after ~7 days with no activity. This script hits
 * Auth health + a trivial PostgREST select so the project stays warm.
 * It never prints secrets and only requests a single id column (RLS may
 * return zero rows when unauthenticated — that is fine).
 *
 * Env (either naming style works):
 *   SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY
 *
 * Usage:
 *   node scripts/supabase-keepalive.mjs
 *   npm run keepalive:supabase
 */

function requiredEnv(names) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  throw new Error(
    `Missing env: set one of ${names.join(" / ")}. See README (Supabase keep-alive).`,
  );
}

function joinUrl(base, path) {
  return `${base.replace(/\/+$/, "")}${path}`;
}

async function ping(label, url, headers) {
  const res = await fetch(url, { method: "GET", headers });
  const ok = res.ok || res.status === 200 || res.status === 206;
  console.log(`[keepalive] ${label}: HTTP ${res.status}${ok ? "" : " (unexpected)"}`);
  if (!ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`${label} failed (${res.status}): ${body.slice(0, 200)}`);
  }
}

async function main() {
  const url = requiredEnv(["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"]);
  const anonKey = requiredEnv([
    "SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ]);

  const headers = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    Accept: "application/json",
  };

  // Auth service touch (cheap).
  await ping("auth/health", joinUrl(url, "/auth/v1/health"), headers);

  // DB / PostgREST touch — limit 1 id only; empty under anon+RLS is OK.
  await ping(
    "rest/profiles",
    joinUrl(url, "/rest/v1/profiles?select=id&limit=1"),
    {
      ...headers,
      Prefer: "count=none",
    },
  );

  console.log("[keepalive] ok — project activity recorded");
}

main().catch((err) => {
  console.error(`[keepalive] ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
