import Link from "next/link";
import { notFound } from "next/navigation";
import { MealPlanEditor } from "@/components/MealPlanEditor";
import { SchemaMigrationAlert } from "@/components/SchemaMigrationAlert";
import { PageHeader } from "@/components/ui";
import { listMealMenuItems } from "@/lib/data/meal-menu";
import { getMealTipChart } from "@/lib/data/meal-plan";
import {
  isSchemaMissingError,
  type SchemaMissingError,
} from "@/lib/supabase/schema-error";
import type { MealMenuItem, MealTipChartWithDays } from "@/lib/types";

export default async function AdminMealPlanEditPage({
  params,
}: {
  params: Promise<{ chartId: string }>;
}) {
  const { chartId } = await params;
  let chart: MealTipChartWithDays | null = null;
  let menuItems: MealMenuItem[] = [];
  let schemaError: SchemaMissingError | null = null;

  try {
    [chart, menuItems] = await Promise.all([
      getMealTipChart(chartId),
      listMealMenuItems(),
    ]);
  } catch (error) {
    if (isSchemaMissingError(error)) {
      schemaError = error;
    } else {
      throw error;
    }
  }

  if (schemaError) {
    return (
      <div>
        <PageHeader
          title="Edit meal tip chart"
          subtitle="Database schema is incomplete."
          action={
            <Link
              href="/admin/meal-plan"
              className="inline-flex min-h-11 items-center rounded-xl bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900"
            >
              All charts
            </Link>
          }
        />
        <SchemaMigrationAlert
          table={schemaError.table}
          detail={schemaError.message}
        />
      </div>
    );
  }

  if (!chart) notFound();

  return (
    <div>
      <PageHeader
        title="Edit meal tip chart"
        subtitle={`${chart.title} — drag menu items onto day slots, then save.`}
        action={
          <Link
            href="/admin/meal-plan"
            className="inline-flex min-h-11 items-center rounded-xl bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900"
          >
            All charts
          </Link>
        }
      />
      <MealPlanEditor chart={chart} mode="edit" menuItems={menuItems} />
    </div>
  );
}
