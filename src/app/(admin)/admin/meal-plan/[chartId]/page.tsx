import Link from "next/link";
import { notFound } from "next/navigation";
import { MealPlanEditor } from "@/components/MealPlanEditor";
import { PageHeader } from "@/components/ui";
import { getMealTipChart } from "@/lib/data/meal-plan";

export default async function AdminMealPlanEditPage({
  params,
}: {
  params: Promise<{ chartId: string }>;
}) {
  const { chartId } = await params;
  const chart = await getMealTipChart(chartId);
  if (!chart) notFound();

  return (
    <div>
      <PageHeader
        title="Edit meal tip chart"
        subtitle={chart.title}
        action={
          <Link
            href="/admin/meal-plan"
            className="inline-flex min-h-11 items-center rounded-xl bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900"
          >
            All charts
          </Link>
        }
      />
      <MealPlanEditor chart={chart} mode="edit" />
    </div>
  );
}
