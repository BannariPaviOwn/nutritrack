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

  // Doctors/admins are provisioned in Supabase — never force patient onboarding.
  if (!isAdminEmail(user.email)) {
    const status = await getOnboardingStatus();
    if (!status.complete) {
      redirect("/onboarding");
    }
  }

  return (
    <>
      {children}
      <BottomNav />
    </>
  );
}
