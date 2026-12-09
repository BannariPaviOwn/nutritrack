import Link from "next/link";
import { redirect } from "next/navigation";
import { MealPlanView } from "@/components/MealPlanView";
import { SchemaMigrationAlert } from "@/components/SchemaMigrationAlert";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { currentUserIsAdmin } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listMealMenuItems } from "@/lib/data/meal-menu";
import {
  getActiveMealPlanAssignment,
  getPatientMealTipChart,
} from "@/lib/data/meal-plan";
import { formatDisplayDate, todayISO } from "@/lib/dates";
import {
  daysRemainingInclusive,
  formatDurationLabel,
  isAssignmentWindowActive,
} from "@/lib/meal-plan/duration";
import {
  isSchemaMissingError,
  type SchemaMissingError,
} from "@/lib/supabase/schema-error";
import type {
  MealMenuItem,
  MealPlanAssignment,
  MealTipChartWithDays,
} from "@/lib/types";

export default async function MealPlanPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  let chart: MealTipChartWithDays | null = null;
  let assignment: MealPlanAssignment | null = null;
  let menuItems: MealMenuItem[] = [];
  let isAdmin = false;
  let schemaError: SchemaMissingError | null = null;

  try {
    [chart, isAdmin, assignment, menuItems] = await Promise.all([
      getPatientMealTipChart(),
      currentUserIsAdmin(),
      getActiveMealPlanAssignment(user.id),
      listMealMenuItems(),
    ]);
  } catch (error) {
    if (isSchemaMissingError(error)) {
      schemaError = error;
    } else {
      throw error;
    }
  }

  const remaining = assignment
    ? daysRemainingInclusive(assignment.end_date)
    : null;
  const windowActive = assignment
    ? isAssignmentWindowActive(assignment.start_date, assignment.end_date)
    : false;
  const notStartedYet =
    assignment != null && todayISO() < assignment.start_date;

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

      {schemaError ? (
        <SchemaMigrationAlert
          table={schemaError.table}
          detail={schemaError.message}
        />
      ) : !chart ? (
        <EmptyState>
          No meal tip chart yet. Ask your coach to publish one, or check back
          after the default template is loaded.
        </EmptyState>
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-600">
            <span className="font-medium text-slate-800">{chart.title}</span>
            {assignment
              ? " · your assigned plan"
              : chart.is_default
                ? " · clinic default (your coach can assign a personal plan)"
                : " · your assigned plan"}
          </p>

          {assignment ? (
            <Card className="mb-4 space-y-1">
              <p className="text-sm font-semibold text-slate-900">
                Follow this plan
              </p>
              <p className="text-sm text-slate-600">
                {formatDisplayDate(assignment.start_date)} –{" "}
                {formatDisplayDate(assignment.end_date)} ·{" "}
                {formatDurationLabel(
                  assignment.duration_value,
                  assignment.duration_unit,
                )}
              </p>
              <p className="text-sm text-slate-700">
                {notStartedYet
                  ? `Starts ${formatDisplayDate(assignment.start_date)}`
                  : windowActive
                    ? `${remaining} day${remaining === 1 ? "" : "s"} remaining (including today)`
                    : `Follow period ended ${formatDisplayDate(assignment.end_date)}`}
              </p>
            </Card>
          ) : null}

          <MealPlanView chart={chart} menuItems={menuItems} />
        </>
      )}
    </div>
  );
}
