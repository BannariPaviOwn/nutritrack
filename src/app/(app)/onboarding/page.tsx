import { MeasuresForm } from "@/components/MeasuresForm";
import { OnboardingBasicsForm } from "@/components/OnboardingBasicsForm";
import { OnboardingHealthForm } from "@/components/OnboardingHealthForm";
import { Alert, Card, PageHeader } from "@/components/ui";
import { isAdminEmail } from "@/lib/auth/admin-emails";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getBodyForDate } from "@/lib/data/body";
import { getOnboardingStatus } from "@/lib/data/onboarding";
import { getProfile } from "@/lib/data/profiles";
import { todayISO } from "@/lib/dates";
import { redirect } from "next/navigation";

function ProgressSteps({
  items,
}: {
  items: { label: string; done: boolean }[];
}) {
  const doneCount = items.filter((i) => i.done).length;
  const total = items.length;
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600">
        <span>Setup progress</span>
        <span>
          {doneCount}/{total} done
        </span>
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-teal-700 transition-[width]"
          style={{ width: `${Math.round((doneCount / total) * 100)}%` }}
        />
      </div>
      <ol className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <li
            key={item.label}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              item.done
                ? "bg-teal-700 text-white"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {item.label}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // Doctors skip patient setup (height, weight, food, health) → admin roster.
  if (isAdminEmail(user.email)) redirect("/admin");

  const status = await getOnboardingStatus();
  if (status.complete) redirect("/today");

  const [profile, todayLog] = await Promise.all([
    getProfile(),
    getBodyForDate(todayISO()),
  ]);

  if (!profile) {
    return (
      <div>
        <PageHeader title="Get started" />
        <Alert>Profile not found. Try signing out and back in.</Alert>
      </div>
    );
  }

  const showBasics = !status.basicsComplete;
  const showHealth = status.basicsComplete && !status.healthIntakeComplete;

  return (
    <div className="mx-auto w-full max-w-2xl lg:mx-0">
      <PageHeader
        title="Quick setup"
        subtitle="A few details once — then log weight, sugar, and meals day by day."
      />

      <ProgressSteps
        items={[
          { label: "Gender", done: status.hasGender },
          { label: "Height", done: status.hasHeight },
          { label: "Weight", done: status.hasWeight },
          { label: "Food likes", done: status.hasFoodLikes },
          { label: "Phone", done: status.hasPhone },
          { label: "Concerns", done: status.hasHealthConcerns },
          { label: "History", done: status.hasSurgeryAnswer },
        ]}
      />

      {showBasics ? (
        <>
          <Alert>
            Required: gender, height, current weight, and foods you like. Body
            measures below are optional — you can skip them.
          </Alert>

          <Card className="mt-4">
            <OnboardingBasicsForm
              profile={profile}
              requireGender={!status.hasGender}
              requireHeight={!status.hasHeight}
              requireWeight={!status.hasWeight}
              requireFoodLikes={!status.hasFoodLikes}
            />
          </Card>

          {!status.hasCompleteMeasures ? (
            <Card className="mt-4">
              <h2 className="mb-1 text-base font-semibold text-slate-900">
                Body measures (optional)
              </h2>
              <p className="mb-3 text-sm text-slate-600">
                Waist / hip / thigh in inches. Skip for now if you want —
                available later under Measures.
              </p>
              <MeasuresForm
                defaultDate={todayISO()}
                next="/onboarding"
                defaults={{
                  waist_in: todayLog?.waist_in,
                  hip_in: todayLog?.hip_in,
                  thigh_in: todayLog?.thigh_in,
                }}
              />
            </Card>
          ) : null}
        </>
      ) : null}

      {showHealth ? (
        <>
          <Alert>
            Tell us your health concerns and any past fracture or surgery. This
            stays on your clinic profile.
          </Alert>

          <Card className="mt-4">
            <OnboardingHealthForm
              profile={profile}
              requirePhone={!status.hasPhone}
            />
          </Card>
        </>
      ) : null}
    </div>
  );
}
