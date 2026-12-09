import Link from "next/link";
import { MealPlanView } from "@/components/MealPlanView";
import { EmptyState, PageHeader } from "@/components/ui";
import { currentUserIsAdmin } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getPatientMealTipChart } from "@/lib/data/meal-plan";
import { redirect } from "next/navigation";

export default async function MealPlanPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [chart, isAdmin] = await Promise.all([
    getPatientMealTipChart(),
    currentUserIsAdmin(),
  ]);

  return (
    <div>
      <PageHeader
        title="Meal tips"
        subtitle="What to eat morning through evening, plus a drink tip for between meals."
        action={
          isAdmin ? (
            <Link
              href="/admin/meal-plan"
              className="inline-flex min-h-11 items-center rounded-xl bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900"
            >
              Edit charts
            </Link>
          ) : null
        }
      />

      {!chart ? (
        <EmptyState>
          No meal tip chart yet. Ask your coach to publish one, or check back
          after the default template is loaded.
        </EmptyState>
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-600">
            <span className="font-medium text-slate-800">{chart.title}</span>
            {chart.is_default
              ? " · clinic default (your coach can assign a personal plan)"
              : " · your assigned plan"}
          </p>
          <MealPlanView chart={chart} />
        </>
      )}
    </div>
  );
}
