import { DeleteBodyButton, DeleteStepsButton } from "@/components/DeleteButtons";
import { MeasuresForm } from "@/components/MeasuresForm";
import { StepsForm } from "@/components/StepsForm";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getBodyForDate, listBodyLogs } from "@/lib/data/body";
import { getStepsForDate, listStepLogs } from "@/lib/data/steps";
import { formatDisplayDate, todayISO } from "@/lib/dates";
import { redirect } from "next/navigation";

export default async function MeasuresPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const today = todayISO();
  const [logs, todayLog, stepLogs, todaySteps] = await Promise.all([
    listBodyLogs(30),
    getBodyForDate(today),
    listStepLogs(30),
    getStepsForDate(today),
  ]);

  return (
    <div>
      <PageHeader
        title="Measures"
        subtitle="Body inches and daily steps are separate — log either one anytime."
      />

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card id="steps">
          <h2 className="text-base font-semibold text-slate-900">Daily steps</h2>
          <p className="mb-3 mt-1 text-sm text-slate-500">
            Steps only — no waist, hip, or thigh needed.
          </p>
          <StepsForm defaultDate={today} defaultSteps={todaySteps?.steps} />
        </Card>

        <Card id="body">
          <h2 className="text-base font-semibold text-slate-900">Body (inches)</h2>
          <p className="mb-3 mt-1 text-sm text-slate-500">
            Waist, hip, and thigh — independent from steps.
          </p>
          <MeasuresForm
            defaultDate={today}
            defaults={{
              waist_in: todayLog?.waist_in,
              hip_in: todayLog?.hip_in,
              thigh_in: todayLog?.thigh_in,
            }}
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Recent measurements</h2>
          {logs.length === 0 ? (
            <EmptyState>No measurements yet. Log waist, hip, and thigh above.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {logs.map((log) => (
                <li key={log.id}>
                  <Card className="flex flex-col gap-2 !py-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-500">{formatDisplayDate(log.logged_on)}</p>
                      <p className="mt-1 flex flex-wrap gap-x-1.5 gap-y-0.5 text-sm text-slate-700">
                        <span>
                          Waist{" "}
                          <span className="font-semibold text-slate-900">{log.waist_in}</span> in
                        </span>
                        <span className="text-slate-300" aria-hidden>
                          ·
                        </span>
                        <span>
                          Hip{" "}
                          <span className="font-semibold text-slate-900">{log.hip_in}</span> in
                        </span>
                        <span className="text-slate-300" aria-hidden>
                          ·
                        </span>
                        <span>
                          Thigh{" "}
                          <span className="font-semibold text-slate-900">
                            {log.thigh_in != null ? `${log.thigh_in}` : "—"}
                          </span>
                          {log.thigh_in != null ? " in" : ""}
                        </span>
                      </p>
                    </div>
                    <div className="shrink-0 self-end sm:self-start">
                      <DeleteBodyButton id={log.id} />
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Recent steps</h2>
          {stepLogs.length === 0 ? (
            <EmptyState>No steps logged yet.</EmptyState>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {stepLogs.map((log) => (
                <li key={log.id}>
                  <Card className="flex items-center justify-between gap-2 !py-3">
                    <div>
                      <p className="text-sm text-slate-500">{formatDisplayDate(log.logged_on)}</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {log.steps.toLocaleString()} steps
                      </p>
                    </div>
                    <DeleteStepsButton id={log.id} />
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
