import Link from "next/link";
import { MealPlanEditor } from "@/components/MealPlanEditor";
import { PageHeader } from "@/components/ui";
import { listMealMenuItems } from "@/lib/data/meal-menu";
import { getNewChartDraft } from "@/lib/data/meal-plan";

export default async function AdminMealPlanNewPage() {
  const [draft, menuItems] = await Promise.all([
    getNewChartDraft(),
    listMealMenuItems(),
  ]);

  return (
    <div>
      <PageHeader
        title="New meal tip chart"
        subtitle="Starts from the handwritten weekly template — drag from the menu or edit freely."
        action={
          <Link
            href="/admin/meal-plan"
            className="inline-flex min-h-11 items-center rounded-xl bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900"
          >
            All charts
          </Link>
        }
      />
      <MealPlanEditor chart={draft} mode="create" menuItems={menuItems} />
    </div>
  );
}
