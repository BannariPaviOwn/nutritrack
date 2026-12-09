import Link from "next/link";
import { DataModeBanner } from "@/components/DataModeBanner";
import { OnboardingHealthForm } from "@/components/OnboardingHealthForm";
import { ProfileForm } from "@/components/ProfileForm";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import { logoutAction } from "@/lib/auth/actions";
import { currentUserIsAdmin } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getProfile } from "@/lib/data/profiles";
import { getDataBackendStatus } from "@/lib/mode";
import { redirect } from "next/navigation";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [profile, isAdmin] = await Promise.all([
    getProfile(),
    currentUserIsAdmin(),
  ]);
  const backend = getDataBackendStatus();

  if (!profile) {
    return (
      <div>
        <PageHeader title="Profile" />
        <Alert>Profile not found. Try signing out and back in.</Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Profile"
        subtitle="Your height, goals, health intake, and food preferences — private to this account."
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="min-w-0 space-y-4">
          <Card className="max-w-3xl">
            <ProfileForm profile={profile} requirePhone={!isAdmin} />
          </Card>

          {!isAdmin ? (
            <Card className="max-w-3xl">
              <h2 className="mb-1 text-base font-semibold text-slate-900">
                Health intake
              </h2>
              <p className="mb-3 text-sm text-slate-600">
                Concerns, prior fracture or surgery, and notes for the clinic.
              </p>
              <OnboardingHealthForm
                profile={profile}
                requirePhone={false}
                showPhoneField={false}
                next=""
                submitLabel="Save health details"
              />
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card>
            <p className="text-sm font-semibold text-slate-900">Weekly meal tips</p>
            <p className="mt-1 text-sm text-slate-600">
              Coach food and drink ideas for each day of the week.
            </p>
            <Link
              href="/meal-plan"
              className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-teal-50 px-4 py-3.5 text-base font-semibold text-teal-900 ring-1 ring-teal-200 hover:bg-teal-100"
            >
              View meal tip chart
            </Link>
          </Card>

          {isAdmin ? (
            <Card className="space-y-3">
              <p className="text-sm text-slate-600">
                Your email is listed in{" "}
                <span className="font-medium">ADMIN_EMAILS</span>.
              </p>
              <Link
                href="/admin"
                className="inline-flex w-full items-center justify-center rounded-xl bg-teal-700 px-4 py-3.5 text-base font-semibold text-white hover:bg-teal-800"
              >
                Patient reports
              </Link>
              <Link
                href="/admin/meal-plan"
                className="inline-flex w-full items-center justify-center rounded-xl bg-teal-50 px-4 py-3.5 text-base font-semibold text-teal-900 ring-1 ring-teal-200 hover:bg-teal-100"
              >
                Edit meal tip charts
              </Link>
            </Card>
          ) : null}

          <Card className="space-y-3">
            <p className="text-sm font-semibold text-slate-900">Data storage</p>
            <p className="text-sm text-slate-600">
              Active backend:{" "}
              <span className="font-semibold text-slate-800">{backend.label}</span>
            </p>
            <DataModeBanner />
            <form action={logoutAction}>
              <Button type="submit" variant="secondary" className="w-full">
                Log out
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
