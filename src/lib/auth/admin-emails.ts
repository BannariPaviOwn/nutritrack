/** Emails listed in ADMIN_EMAILS (comma-separated) may open /admin. */
export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getAdminEmails().includes(normalized);
}

/** Landing path after login / auth redirects: admin roster vs patient today. */
export function postAuthHomePath(email: string): "/admin" | "/today" {
  return isAdminEmail(email) ? "/admin" : "/today";
}
