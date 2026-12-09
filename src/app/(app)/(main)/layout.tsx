import { BottomNav } from "@/components/BottomNav";
import { isAdminEmail } from "@/lib/auth/admin-emails";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getOnboardingStatus } from "@/lib/data/onboarding";
import { redirect } from "next/navigation";

export default async function MainAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // Admins land on /admin only — never the patient tracking shell.
  if (isAdminEmail(user.email)) {
    redirect("/admin");
  }

  const status = await getOnboardingStatus();
  if (!status.complete) {
    redirect("/onboarding");
  }

  return (
    <>
      {children}
      <BottomNav />
    </>
  );
}
