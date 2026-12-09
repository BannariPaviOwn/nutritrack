import { parseISODate, toISODate, todayISO } from "@/lib/dates";
import type { MealPlanDurationUnit } from "@/lib/types";

export const DURATION_UNITS: MealPlanDurationUnit[] = ["day", "month", "year"];

export const DURATION_UNIT_LABELS: Record<MealPlanDurationUnit, string> = {
  day: "day",
  month: "month",
  year: "year",
};

/** Inclusive end date for start + duration (1 day → same calendar day). */
export function computeAssignmentEndDate(
  startDate: string,
  durationValue: number,
  durationUnit: MealPlanDurationUnit,
): string {
  const start = parseISODate(startDate);
  const end = new Date(start);

  if (durationUnit === "day") {
    end.setDate(end.getDate() + durationValue - 1);
  } else if (durationUnit === "month") {
    end.setMonth(end.getMonth() + durationValue);
    end.setDate(end.getDate() - 1);
  } else {
    end.setFullYear(end.getFullYear() + durationValue);
    end.setDate(end.getDate() - 1);
  }

  return toISODate(end);
}

export function formatDurationLabel(
  value: number,
  unit: MealPlanDurationUnit,
): string {
  const base = DURATION_UNIT_LABELS[unit];
  const plural = value === 1 ? base : `${base}s`;
  return `${value} ${plural}`;
}

/** Calendar days remaining inclusive of today; 0 if the window has ended. */
export function daysRemainingInclusive(
  endDate: string,
  asOf: string = todayISO(),
): number {
  const end = parseISODate(endDate);
  const today = parseISODate(asOf);
  const ms = end.getTime() - today.getTime();
  const days = Math.floor(ms / (24 * 60 * 60 * 1000));
  return Math.max(0, days);
}

export function isAssignmentWindowActive(
  startDate: string,
  endDate: string,
  asOf: string = todayISO(),
): boolean {
  return asOf >= startDate && asOf <= endDate;
}
