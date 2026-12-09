export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** True when `isoDate` is after the app's local "today" (YYYY-MM-DD compare). */
export function isFutureDate(isoDate: string): boolean {
  return isoDate > todayISO();
}

export const FUTURE_LOG_DATE_MESSAGE =
  "You can only log today or past dates — future dates aren't allowed.";

/** Clamp a selected calendar day so logging never targets a future date. */
export function clampToLoggableDate(isoDate: string): string {
  const today = todayISO();
  return isoDate > today ? today : isoDate;
}

export function formatDisplayDate(isoDate: string): string {
  const date = parseISODate(isoDate);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatShortWeekday(isoDate: string): string {
  return parseISODate(isoDate).toLocaleDateString(undefined, { weekday: "short" });
}

/** Monday–Sunday week containing `isoDate` (ISO calendar week style, good for India). */
export function startOfWeek(isoDate: string): string {
  const date = parseISODate(isoDate);
  const day = date.getDay(); // 0=Sun … 6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toISODate(date);
}

export function endOfWeek(isoDate: string): string {
  const start = parseISODate(startOfWeek(isoDate));
  start.setDate(start.getDate() + 6);
  return toISODate(start);
}

export function listWeekDates(isoDate: string): string[] {
  const start = parseISODate(startOfWeek(isoDate));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return toISODate(d);
  });
}

export function formatWeekRangeLabel(isoDate: string): string {
  const start = startOfWeek(isoDate);
  const end = endOfWeek(isoDate);
  return `${formatDisplayDate(start)} – ${formatDisplayDate(end)} · Mon–Sun`;
}

export function startOfMonth(isoDate: string): string {
  const [y, m] = isoDate.split("-").map(Number);
  return `${y}-${String(m).padStart(2, "0")}-01`;
}

export function endOfMonth(isoDate: string): string {
  const [y, m] = isoDate.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

export function listMonthDates(isoDate: string): string[] {
  const start = parseISODate(startOfMonth(isoDate));
  const end = parseISODate(endOfMonth(isoDate));
  const dates: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    dates.push(toISODate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function formatMonthLabel(isoDate: string): string {
  const [y, m] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

/** Shift a YYYY-MM-DD (or YYYY-MM) anchor by `delta` calendar months. */
export function shiftMonth(isoDate: string, delta: number): string {
  const [y, m] = isoDate.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return toISODate(d);
}

/**
 * Month grid cells Mon–Sun, including leading/trailing days from adjacent months.
 * `inMonth` is false for padding cells.
 */
export function listMonthGrid(isoDate: string): { date: string; inMonth: boolean }[] {
  const monthStart = startOfMonth(isoDate);
  const monthEnd = endOfMonth(isoDate);
  const gridStart = startOfWeek(monthStart);
  const start = parseISODate(gridStart);
  const end = parseISODate(endOfWeek(monthEnd));
  const cells: { date: string; inMonth: boolean }[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    const date = toISODate(cursor);
    cells.push({
      date,
      inMonth: date >= monthStart && date <= monthEnd,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return cells;
}

export function isDateInRange(isoDate: string, start: string, end: string): boolean {
  return isoDate >= start && isoDate <= end;
}

export type DashboardRange = "day" | "week" | "month";

export function parseDashboardRange(value: string | string[] | undefined): DashboardRange {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "week" || raw === "month") return raw;
  return "day";
}
