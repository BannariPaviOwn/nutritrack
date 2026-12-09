import { DeleteWeightButton } from "@/components/DeleteButtons";
import { WeightForm } from "@/components/WeightForm";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getProfile } from "@/lib/data/profiles";
import { listWeightLogs } from "@/lib/data/weight";
import { formatDisplayDate, todayISO } from "@/lib/dates";
import { formatWeight, normalizeWeightUnit } from "@/lib/units";
import { redirect } from "next/navigation";

export default async function WeightPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [logs, profile] = await Promise.all([listWeightLogs(20), getProfile()]);
  const weightUnit = normalizeWeightUnit(profile?.weight_unit);

  return (
    <div>
      <PageHeader
        title="Weight"
        subtitle="One entry per day. Saving also updates that day on Calendar (BMI when height is set)."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
        <Card>
          <WeightForm defaultDate={todayISO()} weightUnit={weightUnit} />
        </Card>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Recent weights</h2>
          {logs.length === 0 ? (
            <EmptyState>No weight entries yet.</EmptyState>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {logs.map((log) => (
                <li key={log.id}>
                  <Card className="flex items-center justify-between gap-3 !py-3">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-500">{formatDisplayDate(log.logged_on)}</p>
                      <p className="text-lg font-semibold text-slate-900">
                        {formatWeight(log.weight_kg, weightUnit)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <DeleteWeightButton id={log.id} />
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
