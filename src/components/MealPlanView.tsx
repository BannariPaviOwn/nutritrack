import { Card } from "@/components/ui";
import {
  WEEKDAY_KEYS,
  WEEKDAY_LABELS,
  type WeekdayKey,
} from "@/lib/meal-plan/constants";
import type { MealTipChartWithDays } from "@/lib/types";

function dayRow(chart: MealTipChartWithDays, day: WeekdayKey) {
  return chart.days.find((d) => d.day_of_week === day) ?? null;
}

function MealBlock({
  label,
  note,
  value,
}: {
  label: string;
  note?: string | null;
  value: string | null | undefined;
}) {
  if (!value?.trim() && !note?.trim()) return null;
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800/80">
        {label}
        {note?.trim() ? (
          <span className="ml-1 font-medium normal-case tracking-normal text-slate-500">
            ({note.trim()})
          </span>
        ) : null}
      </p>
      <p className="mt-0.5 break-words text-sm text-slate-800">
        {value?.trim() || "—"}
      </p>
    </div>
  );
}

export function MealPlanView({
  chart,
  mode = "week",
}: {
  chart: MealTipChartWithDays;
  /** `today` shows only the current weekday (admin patient preview). */
  mode?: "week" | "today";
}) {
  const todayKey = WEEKDAY_KEYS[(new Date().getDay() + 6) % 7];
  const daysToShow =
    mode === "today" ? ([todayKey] as WeekdayKey[]) : WEEKDAY_KEYS;

  return (
    <div className="space-y-4">
      {(chart.early_morning_note || chart.legend_note) && (
        <Card className="space-y-2 bg-teal-50/60">
          {chart.early_morning_note ? (
            <p className="text-sm text-slate-800">
              <span className="font-semibold text-teal-900">Morning drink: </span>
              {chart.early_morning_note}
            </p>
          ) : null}
          {chart.legend_note ? (
            <p className="text-xs text-slate-600">{chart.legend_note}</p>
          ) : null}
        </Card>
      )}

      {/* Phone / tablet: day cards (readable without horizontal scroll) */}
      <ul className={`space-y-3 ${mode === "week" ? "lg:hidden" : ""}`}>
        {daysToShow.map((day) => {
          const row = dayRow(chart, day);
          const isToday = day === todayKey;
          return (
            <li key={day}>
              <Card
                className={
                  isToday ? "ring-2 ring-teal-600/30 border-teal-300" : ""
                }
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    {WEEKDAY_LABELS[day]}
                  </h2>
                  {isToday ? (
                    <span className="rounded-lg bg-teal-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      Today
                    </span>
                  ) : null}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <MealBlock
                    label="Breakfast"
                    note={chart.breakfast_note}
                    value={row?.breakfast}
                  />
                  <MealBlock label="Mid-meal / soup" value={row?.mid_meal} />
                  <MealBlock
                    label="Lunch"
                    note={chart.lunch_note}
                    value={row?.lunch}
                  />
                  <MealBlock
                    label="Dinner"
                    note={chart.dinner_note}
                    value={row?.dinner}
                  />
                  <div className="rounded-xl bg-sky-50/80 px-3 py-2 sm:col-span-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-900/80">
                      Infused water / juice
                    </p>
                    <p className="mt-0.5 break-words text-sm font-medium text-sky-950">
                      {row?.drink_tip?.trim() || "—"}
                    </p>
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      {/* Wide desktop: week table (needs room; shell is lg:max-w-6xl+) */}
      {mode === "week" ? (
        <div className="hidden overflow-x-auto rounded-2xl border border-teal-900/8 bg-white shadow-sm lg:block">
          <table className="w-full min-w-[52rem] table-fixed text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-[7.5rem] px-3 py-3 font-semibold">Day</th>
                <th className="px-3 py-3 font-semibold">
                  Breakfast
                  {chart.breakfast_note ? (
                    <span className="mt-0.5 block font-normal normal-case tracking-normal text-slate-400">
                      {chart.breakfast_note}
                    </span>
                  ) : null}
                </th>
                <th className="px-3 py-3 font-semibold">Mid-meal</th>
                <th className="px-3 py-3 font-semibold">
                  Lunch
                  {chart.lunch_note ? (
                    <span className="mt-0.5 block font-normal normal-case tracking-normal text-slate-400">
                      {chart.lunch_note}
                    </span>
                  ) : null}
                </th>
                <th className="px-3 py-3 font-semibold">
                  Dinner
                  {chart.dinner_note ? (
                    <span className="mt-0.5 block font-normal normal-case tracking-normal text-slate-400">
                      {chart.dinner_note}
                    </span>
                  ) : null}
                </th>
                <th className="w-[9rem] px-3 py-3 font-semibold text-sky-900">
                  Drink tip
                </th>
              </tr>
            </thead>
            <tbody>
              {WEEKDAY_KEYS.map((day) => {
                const row = dayRow(chart, day);
                const isToday = day === todayKey;
                return (
                  <tr
                    key={day}
                    className={`border-b border-slate-50 last:border-0 ${
                      isToday ? "bg-teal-50/50" : "hover:bg-slate-50/80"
                    }`}
                  >
                    <td className="px-3 py-3 align-top font-semibold text-slate-900">
                      {WEEKDAY_LABELS[day]}
                      {isToday ? (
                        <span className="ml-2 text-[10px] font-semibold uppercase text-teal-700">
                          Today
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 align-top break-words text-slate-700">
                      {row?.breakfast?.trim() || "—"}
                    </td>
                    <td className="px-3 py-3 align-top break-words text-slate-700">
                      {row?.mid_meal?.trim() || "—"}
                    </td>
                    <td className="px-3 py-3 align-top break-words text-slate-700">
                      {row?.lunch?.trim() || "—"}
                    </td>
                    <td className="px-3 py-3 align-top break-words text-slate-700">
                      {row?.dinner?.trim() || "—"}
                    </td>
                    <td className="px-3 py-3 align-top break-words font-medium text-sky-950">
                      {row?.drink_tip?.trim() || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
