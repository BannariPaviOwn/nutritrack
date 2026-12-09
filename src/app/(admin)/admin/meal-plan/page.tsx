import Link from "next/link";
import { Alert, Card, EmptyState, PageHeader } from "@/components/ui";
import { listMealTipCharts } from "@/lib/data/meal-plan";
import { isSupabaseConfigured } from "@/lib/mode";

export default async function AdminMealPlanListPage() {
  const charts = await listMealTipCharts();
  const supabase = isSupabaseConfigured();

  return (
    <div>
      <PageHeader
        title="Meal tip charts"
        subtitle="Build weekly charts with a drag-and-drop menu list. Patients see the assigned or default chart."
        action={
          <Link
            href="/admin/meal-plan/new"
            className="inline-flex min-h-11 items-center rounded-xl bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            New chart
          </Link>
        }
      />

      {supabase ? (
        <Alert tone="success">
          Supabase mode: patients read charts via RLS. To edit charts, add your
          login email to <code className="text-xs">public.app_admins</code>{" "}
          (see migration 002). Keep that list aligned with ADMIN_EMAILS.
        </Alert>
      ) : null}

      {charts.length === 0 ? (
        <EmptyState className="mt-4">
          No charts yet. Create one or run the seed migration.
        </EmptyState>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {charts.map((chart) => (
            <li key={chart.id}>
              <Link href={`/admin/meal-plan/${chart.id}`} className="block h-full">
                <Card className="h-full transition hover:border-teal-300">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {chart.title}
                      </p>
                      {chart.early_morning_note ? (
                        <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                          {chart.early_morning_note}
                        </p>
                      ) : null}
                    </div>
                    {chart.is_default ? (
                      <span className="shrink-0 rounded-lg bg-teal-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-teal-900">
                        Default
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-xs font-medium text-teal-800">
                    Edit chart →
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-sm text-slate-500">
        <Link href="/meal-plan" className="font-semibold text-teal-800">
          Preview patient view
        </Link>
      </p>
    </div>
  );
}
