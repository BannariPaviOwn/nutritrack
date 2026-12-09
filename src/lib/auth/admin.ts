import {
  getAdminEmails,
  isAdminEmail,
  postAuthHomePath,
} from "@/lib/auth/admin-emails";
import { getCurrentUser } from "@/lib/auth/current-user";
import { redirect } from "next/navigation";

export { getAdminEmails, isAdminEmail, postAuthHomePath };

export async function currentUserIsAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return Boolean(user && isAdminEmail(user.email));
}

/** Require a signed-in admin; redirect others away from /admin. */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!isAdminEmail(user.email)) redirect("/today");
  return user;
}
