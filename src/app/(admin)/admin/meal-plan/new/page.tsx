import Link from "next/link";
import { MealPlanEditor } from "@/components/MealPlanEditor";
import { SchemaMigrationAlert } from "@/components/SchemaMigrationAlert";
import { PageHeader } from "@/components/ui";
import { listMealMenuItems } from "@/lib/data/meal-menu";
import { getNewChartDraft } from "@/lib/data/meal-plan";
import {
  isSchemaMissingError,
  type SchemaMissingError,
} from "@/lib/supabase/schema-error";
import type { MealMenuItem, MealTipChartWithDays } from "@/lib/types";

export default async function AdminMealPlanNewPage() {
  let draft: MealTipChartWithDays | null = null;
  let menuItems: MealMenuItem[] = [];
  let schemaError: SchemaMissingError | null = null;

  try {
    [draft, menuItems] = await Promise.all([
      getNewChartDraft(),
      listMealMenuItems(),
    ]);
  } catch (error) {
    if (isSchemaMissingError(error)) {
      schemaError = error;
    } else {
      throw error;
    }
  }

  if (schemaError || !draft) {
    return (
      <div>
        <PageHeader
          title="New meal tip chart"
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
          table={schemaError?.table ?? "meal_menu_items"}
          detail={schemaError?.message}
        />
      </div>
    );
  }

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
