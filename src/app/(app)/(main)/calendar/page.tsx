import Link from "next/link";
import { MetricsDayForm } from "@/components/MetricsDayForm";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/current-user";
import { bmiCategory } from "@/lib/bmi";
import {
  getDailyMetricForDate,
  listDailyMetricsInRange,
} from "@/lib/data/metrics";
import { getProfile } from "@/lib/data/profiles";
import {
  clampToLoggableDate,
  endOfMonth,
  formatDisplayDate,
  formatMonthLabel,
  isFutureDate,
  listMonthGrid,
  shiftMonth,
  startOfMonth,
  todayISO,
} from "@/lib/dates";
import {
  formatHeight,
  formatWeight,
  normalizeHeightUnit,
  normalizeWeightUnit,
} from "@/lib/units";
import { redirect } from "next/navigation";

function parseMonthParam(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    return `${value}-01`;
  }
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return startOfMonth(value);
  }
  return startOfMonth(todayISO());
}

function parseDayParam(
  raw: string | string[] | undefined,
  monthAnchor: string,
): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return clampToLoggableDate(value);
  }
  const today = todayISO();
  const monthStart = startOfMonth(monthAnchor);
  const monthEnd = endOfMonth(monthAnchor);
  if (today >= monthStart && today <= monthEnd) return today;
  // Entirely future month: stay on today (future days aren't loggable).
  if (monthStart > today) return today;
  return monthStart;
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string | string[]; day?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const monthAnchor = parseMonthParam(params.month);
  const selectedDay = parseDayParam(params.day, monthAnchor);
  const today = todayISO();

  const [profile, monthMetrics, selectedMetric] = await Promise.all([
    getProfile(),
    listDailyMetricsInRange(startOfMonth(monthAnchor), endOfMonth(monthAnchor)),
    getDailyMetricForDate(selectedDay),
  ]);

  const byDate = new Map(monthMetrics.map((m) => [m.logged_on, m]));
  const weightUnit = normalizeWeightUnit(profile?.weight_unit);
  const heightUnit = normalizeHeightUnit(profile?.height_unit);
  const prevMonth = shiftMonth(monthAnchor, -1);
  const nextMonth = shiftMonth(monthAnchor, 1);
  const monthKey = monthAnchor.slice(0, 7);
  const todayMonthKey = today.slice(0, 7);

  return (
    <div>
      <PageHeader
        title="Calendar"
        subtitle="Tap a day to log weight, height, or sugar. Saved entries show a teal dot."
      />

      <Card className="!p-3 sm:!p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link
            href={`/calendar?month=${prevMonth.slice(0, 7)}&day=${selectedDay}`}
            className="inline-flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-xl bg-teal-50 px-3 text-sm font-semibold text-teal-900"
            aria-label="Previous month"
          >
            ←
          </Link>
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-sm font-semibold text-slate-900 sm:text-base">
              {formatMonthLabel(monthAnchor)}
            </p>
            {monthKey !== todayMonthKey ? (
              <Link
                href={`/calendar?month=${todayMonthKey}&day=${today}`}
                className="mt-0.5 inline-block text-xs font-semibold text-teal-800"
              >
                Jump to today
              </Link>
            ) : null}
          </div>
          <Link
            href={`/calendar?month=${nextMonth.slice(0, 7)}&day=${selectedDay}`}
            className="inline-flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-xl bg-teal-50 px-3 text-sm font-semibold text-teal-900"
            aria-label="Next month"
          >
            →
          </Link>
        </div>

        <div className="mb-2 grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:gap-1">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <span key={d} className="truncate">
              <span className="sm:hidden">{d.slice(0, 1)}</span>
              <span className="hidden sm:inline">{d}</span>
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5">
          {listMonthGrid(monthAnchor).map(({ date, inMonth }) => {
            const entry = byDate.get(date);
            const selected = date === selectedDay;
            const isToday = date === today;
            const future = isFutureDate(date);
            const dayNum = parseInt(date.slice(8), 10);
            const hasData = Boolean(
              entry &&
                (entry.weight_kg != null ||
                  entry.sugar_mg_dl != null ||
                  entry.height_cm != null),
            );

            const cellClass = `relative flex aspect-square min-h-10 touch-manipulation flex-col items-center justify-center rounded-xl text-sm transition sm:min-h-14 sm:rounded-2xl ${
              future
                ? "cursor-not-allowed bg-slate-50 text-slate-300"
                : selected
                  ? "bg-teal-700 text-white shadow-sm shadow-teal-900/20"
                  : inMonth
                    ? hasData
                      ? "bg-teal-50 text-slate-900 ring-1 ring-teal-600/15 hover:bg-teal-100"
                      : "bg-white text-slate-900 hover:bg-teal-50"
                    : "bg-transparent text-slate-300"
            } ${isToday && !selected && !future ? "ring-2 ring-teal-600/50" : ""}`;

            if (future) {
              return (
                <span
                  key={date}
                  className={cellClass}
                  aria-disabled="true"
                  title="Future dates can't be logged"
                >
                  <span className="font-semibold">{dayNum}</span>
                  <span className="mt-0.5 h-1.5 w-1.5 sm:mt-1" aria-hidden />
                </span>
              );
            }

            return (
              <Link
                key={date}
                href={`/calendar?month=${monthKey}&day=${date}#day-log`}
                className={cellClass}
              >
                <span className="font-semibold">{dayNum}</span>
                {hasData ? (
                  <span
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full sm:mt-1 ${
                      selected ? "bg-white" : "bg-teal-700"
                    }`}
                    aria-hidden
                  />
                ) : (
                  <span className="mt-0.5 h-1.5 w-1.5 sm:mt-1" aria-hidden />
                )}
              </Link>
            );
          })}
        </div>

        <p className="mt-3 text-center text-[11px] text-slate-500">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-teal-700 align-middle" />{" "}
          Logged day · ring = today · future days unavailable
        </p>
      </Card>

      <section id="day-log" className="mt-6 scroll-mt-24">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            {formatDisplayDate(selectedDay)}
            {selectedDay === today ? (
              <span className="ml-2 text-sm font-medium text-teal-700">Today</span>
            ) : null}
          </h2>
          {selectedDay !== today ? (
            <Link
              href={`/calendar?month=${todayMonthKey}&day=${today}#day-log`}
              className="text-sm font-semibold text-teal-800"
            >
              Select today
            </Link>
          ) : null}
        </div>

        {selectedMetric ? (
          <Card className="mb-4 !py-3">
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  Weight
                </dt>
                <dd className="mt-1 break-words font-semibold text-slate-900">
                  {selectedMetric.weight_kg != null
                    ? formatWeight(selectedMetric.weight_kg, weightUnit)
                    : "—"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  Height
                </dt>
                <dd className="mt-1 break-words font-semibold text-slate-900">
                  {formatHeight(
                    selectedMetric.height_cm ?? profile?.height_cm ?? null,
                    heightUnit,
                  )}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  Sugar
                </dt>
                <dd className="mt-1 break-words font-semibold text-slate-900">
                  {selectedMetric.sugar_mg_dl != null
                    ? `${selectedMetric.sugar_mg_dl} mg/dL`
                    : "—"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  BMI
                </dt>
                <dd className="mt-1 break-words font-semibold text-slate-900">
                  {selectedMetric.bmi != null
                    ? `${selectedMetric.bmi} (${bmiCategory(selectedMetric.bmi)})`
                    : "—"}
                </dd>
              </div>
            </dl>
          </Card>
        ) : (
          <EmptyState className="mb-4">
            Nothing logged for this day yet. Add weight, height, or sugar below —
            one field is enough to save.
          </EmptyState>
        )}

        <Card>
          <h3 className="mb-1 text-base font-semibold text-slate-900">
            {selectedMetric ? "Update this day" : "Log this day"}
          </h3>
          <p className="mb-3 text-sm text-slate-600">
            Save syncs weight into your Weight history and updates BMI when
            height is known.
          </p>
          <MetricsDayForm
            date={selectedDay}
            metric={selectedMetric}
            profileHeightCm={profile?.height_cm ?? null}
            heightUnit={heightUnit}
            weightUnit={weightUnit}
            readOnly={isFutureDate(selectedDay)}
          />
        </Card>
      </section>
    </div>
  );
}
