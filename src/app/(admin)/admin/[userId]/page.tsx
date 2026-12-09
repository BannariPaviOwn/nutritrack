import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignMealPlanForm } from "@/components/AssignMealPlanForm";
import { MealPhotoThumb } from "@/components/MealPhotoThumb";
import { MealPlanView } from "@/components/MealPlanView";
import { Alert, Card, EmptyState, PageHeader } from "@/components/ui";
import { bmiCategory } from "@/lib/bmi";
import {
  getAdminReportsAvailability,
  getPatientDetail,
} from "@/lib/data/admin-reports";
import {
  getActiveMealPlanAssignment,
  getMealTipChartForUser,
  listMealTipCharts,
} from "@/lib/data/meal-plan";
import { formatDisplayDate } from "@/lib/dates";
import { labelForHealthConcern } from "@/lib/health-concerns";
import {
  formatHeight,
  formatWeight,
  normalizeHeightUnit,
  normalizeWeightUnit,
} from "@/lib/units";

export default async function AdminPatientDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const availability = await getAdminReportsAvailability();

  if (!availability.supported) {
    return (
      <div>
        <PageHeader title="Patient" />
        <Alert>{availability.message}</Alert>
        <Link
          href="/admin"
          className="mt-4 inline-block text-sm font-semibold text-teal-800"
        >
          ← All patients
        </Link>
      </div>
    );
  }

  let detail: Awaited<ReturnType<typeof getPatientDetail>> = null;
  let loadError: string | null = null;
  try {
    detail = await getPatientDetail(userId);
  } catch (error) {
    loadError =
      error instanceof Error ? error.message : "Could not load patient";
  }

  if (loadError) {
    return (
      <div>
        <PageHeader title="Patient" />
        <Alert>{loadError}</Alert>
        <Link
          href="/admin"
          className="mt-4 inline-block text-sm font-semibold text-teal-800"
        >
          ← All patients
        </Link>
      </div>
    );
  }

  if (!detail) notFound();

  const [charts, assignedChart, activeAssignment] = await Promise.all([
    listMealTipCharts(),
    getMealTipChartForUser(userId),
    getActiveMealPlanAssignment(userId),
  ]);

  const {
    profile,
    weights,
    bodies,
    steps,
    foods,
    foodCalorieTotal,
    foodDaysWithCalories,
    meal_tip_chart_title,
    latest_bmi,
  } = detail;
  const heightUnit = normalizeHeightUnit(profile.height_unit);
  const weightUnit = normalizeWeightUnit(profile.weight_unit);
  const assignedTitle =
    meal_tip_chart_title ??
    (activeAssignment
      ? (charts.find((c) => c.id === activeAssignment.chart_id)?.title ??
        "Assigned chart")
      : profile.meal_tip_chart_id
        ? "Assigned chart"
        : (assignedChart?.title ?? "Default chart"));

  return (
    <div>
      <PageHeader
        title={profile.name}
        subtitle="Patient profile, meal tip plan, and recent logs"
        action={
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center rounded-xl bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900"
          >
            All patients
          </Link>
        }
      />

      <Card>
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Email
            </dt>
            <dd className="break-all text-sm text-slate-800">{profile.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Phone
            </dt>
            <dd className="text-sm text-slate-800">{profile.phone ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Gender
            </dt>
            <dd className="capitalize text-sm text-slate-800">
              {profile.gender ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Height
            </dt>
            <dd className="text-sm text-slate-800">
              {formatHeight(profile.height_cm, heightUnit)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Starting / target wt
            </dt>
            <dd className="text-sm text-slate-800">
              {formatWeight(profile.starting_weight_kg, weightUnit)} /{" "}
              {formatWeight(profile.target_weight_kg, weightUnit)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Latest BMI
            </dt>
            <dd className="text-sm text-slate-800">
              {latest_bmi != null
                ? `${latest_bmi} (${bmiCategory(latest_bmi)})`
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Calorie goal
            </dt>
            <dd className="text-sm text-slate-800">
              {profile.daily_calorie_goal ?? "—"}
            </dd>
          </div>
          <div className="sm:col-span-2 xl:col-span-2">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Health concerns
            </dt>
            <dd className="text-sm text-slate-800">
              {profile.health_concerns?.length
                ? profile.health_concerns.map(labelForHealthConcern).join(", ")
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Prior fracture / surgery
            </dt>
            <dd className="text-sm text-slate-800">
              {profile.prior_fracture_or_surgery == null
                ? "—"
                : profile.prior_fracture_or_surgery
                  ? "Yes"
                  : "No"}
            </dd>
          </div>
          {profile.prior_surgery_notes ? (
            <div className="sm:col-span-2 xl:col-span-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Surgery notes
              </dt>
              <dd className="text-sm text-slate-800">
                {profile.prior_surgery_notes}
              </dd>
            </div>
          ) : null}
          {profile.intake_comments ? (
            <div className="sm:col-span-2 xl:col-span-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Intake comments
              </dt>
              <dd className="text-sm text-slate-800">
                {profile.intake_comments}
              </dd>
            </div>
          ) : null}
          {profile.food_likes ? (
            <div className="sm:col-span-2 xl:col-span-1">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Likes
              </dt>
              <dd className="text-sm text-slate-800">{profile.food_likes}</dd>
            </div>
          ) : null}
          {profile.food_dislikes ? (
            <div className="sm:col-span-2 xl:col-span-1">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Dislikes
              </dt>
              <dd className="text-sm text-slate-800">{profile.food_dislikes}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Joined
            </dt>
            <dd className="text-sm text-slate-800">
              {formatDisplayDate(profile.created_at.slice(0, 10))}
            </dd>
          </div>
        </dl>
      </Card>

      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Meal tip plan
            </h2>
            <p className="text-sm text-slate-600">
              Active plan:{" "}
              <span className="font-medium text-slate-800">{assignedTitle}</span>
              {!activeAssignment && !profile.meal_tip_chart_id
                ? " (default)"
                : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(activeAssignment?.chart_id ?? profile.meal_tip_chart_id) ? (
              <Link
                href={`/admin/meal-plan/${activeAssignment?.chart_id ?? profile.meal_tip_chart_id}`}
                className="inline-flex min-h-10 items-center rounded-xl bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900"
              >
                Edit this chart
              </Link>
            ) : null}
            <Link
              href="/admin/meal-plan"
              className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800"
            >
              All charts
            </Link>
          </div>
        </div>

        <Card className="mb-4">
          <p className="mb-2 text-sm font-semibold text-slate-900">
            Assign a chart with follow period
          </p>
          <p className="mb-3 text-xs text-slate-500">
            Each patient can have their own meal tip chart with a start date and
            duration. Clear the chart to fall back to the clinic default.
          </p>
          <AssignMealPlanForm
            userId={profile.id}
            charts={charts}
            currentChartId={
              activeAssignment?.chart_id ?? profile.meal_tip_chart_id
            }
            activeAssignment={activeAssignment}
          />
        </Card>

        {assignedChart ? (
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">
              Today&apos;s tips preview
            </p>
            <MealPlanView chart={assignedChart} mode="today" />
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-teal-800">
                Show full week
              </summary>
              <div className="mt-3">
                <MealPlanView chart={assignedChart} mode="week" />
              </div>
            </details>
          </div>
        ) : (
          <EmptyState>
            No meal tip chart available yet. Create one under Meal tip charts.
          </EmptyState>
        )}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">
            Recent weights
          </h2>
          {weights.length === 0 ? (
            <EmptyState>No weight logs.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {weights.map((log) => (
                <li key={log.id}>
                  <Card className="flex items-center justify-between !py-3">
                    <span className="text-sm text-slate-600">
                      {formatDisplayDate(log.logged_on)}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatWeight(log.weight_kg, weightUnit)}
                    </span>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">
            Recent measures (in)
          </h2>
          {bodies.length === 0 ? (
            <EmptyState>No body measures.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {bodies.map((log) => (
                <li key={log.id}>
                  <Card className="!py-3">
                    <p className="text-sm text-slate-500">
                      {formatDisplayDate(log.logged_on)}
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      Waist {log.waist_in} · Hip {log.hip_in} · Thigh{" "}
                      {log.thigh_in != null ? log.thigh_in : "—"}
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">
            Recent steps
          </h2>
          {steps.length === 0 ? (
            <EmptyState>No step logs.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {steps.map((log) => (
                <li key={log.id}>
                  <Card className="flex items-center justify-between !py-3">
                    <span className="text-sm text-slate-600">
                      {formatDisplayDate(log.logged_on)}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {log.steps.toLocaleString()} steps
                    </span>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-2 xl:col-span-3">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">
            Recent food
          </h2>
          <p className="mb-3 text-sm text-slate-600">
            Shown meals calorie sum:{" "}
            <span className="font-semibold text-slate-800">
              {foodCalorieTotal || "—"}
            </span>
            {foodDaysWithCalories > 0
              ? ` across ${foodDaysWithCalories} day${foodDaysWithCalories === 1 ? "" : "s"}`
              : ""}
          </p>
          {foods.length === 0 ? (
            <EmptyState>No food logs.</EmptyState>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {foods.map((meal) => (
                <li key={meal.id}>
                  <Card className="!py-3">
                    <div className="flex items-start gap-3">
                      <MealPhotoThumb
                        src={meal.photo_url}
                        alt={meal.food_name}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          {formatDisplayDate(meal.logged_on)} · {meal.meal_type}
                        </p>
                        <div className="mt-1 flex items-start justify-between gap-3">
                          <p className="font-medium text-slate-900">
                            {meal.food_name}
                          </p>
                          <p className="shrink-0 text-sm font-semibold text-slate-700">
                            {meal.calories != null
                              ? `${meal.calories} kcal`
                              : "—"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
