import { redirect } from "next/navigation";
import { postAuthHomePath } from "@/lib/auth/admin-emails";
import { getCurrentUser } from "@/lib/auth/current-user";

export default async function HomePage() {
  const user = await getCurrentUser();
  redirect(user ? postAuthHomePath(user.email) : "/login");
}
