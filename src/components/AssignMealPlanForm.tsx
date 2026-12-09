"use client";

import { useActionState } from "react";
import {
  assignMealTipChartAction,
  type MealPlanActionState,
} from "@/lib/data/meal-plan";
import { formatDisplayDate, todayISO } from "@/lib/dates";
import {
  daysRemainingInclusive,
  DURATION_UNITS,
  formatDurationLabel,
  isAssignmentWindowActive,
} from "@/lib/meal-plan/duration";
import type { MealPlanAssignment, MealTipChart } from "@/lib/types";
import { Alert, Button, Input, Label, Select } from "@/components/ui";

const initial: MealPlanActionState = {};

export function AssignMealPlanForm({
  userId,
  charts,
  currentChartId,
  activeAssignment,
}: {
  userId: string;
  charts: MealTipChart[];
  currentChartId: string | null;
  activeAssignment: MealPlanAssignment | null;
}) {
  const [state, formAction, pending] = useActionState(
    assignMealTipChartAction,
    initial,
  );

  const defaultStart = activeAssignment?.start_date ?? todayISO();
  const defaultDurationValue = activeAssignment?.duration_value ?? 1;
  const defaultDurationUnit = activeAssignment?.duration_unit ?? "month";
  const chartTitle =
    charts.find((c) => c.id === activeAssignment?.chart_id)?.title ?? null;

  return (
    <div className="space-y-4">
      {activeAssignment ? (
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-sm text-teal-950">
          <p className="font-semibold">
            Active plan{chartTitle ? `: ${chartTitle}` : ""}
          </p>
          <p className="mt-1 text-teal-900/90">
            {formatDisplayDate(activeAssignment.start_date)} –{" "}
            {formatDisplayDate(activeAssignment.end_date)} ·{" "}
            {formatDurationLabel(
              activeAssignment.duration_value,
              activeAssignment.duration_unit,
            )}
          </p>
          <p className="mt-1 text-teal-900/80">
            {isAssignmentWindowActive(
              activeAssignment.start_date,
              activeAssignment.end_date,
            )
              ? `${daysRemainingInclusive(activeAssignment.end_date)} day${
                  daysRemainingInclusive(activeAssignment.end_date) === 1
                    ? ""
                    : "s"
                } remaining (incl. today)`
              : todayISO() < activeAssignment.start_date
                ? "Starts later"
                : "Follow window ended"}
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          No dated assignment yet. Patient sees the default chart until you
          assign one with a start date and duration.
        </p>
      )}

      <form action={formAction} className="space-y-3">
        <input type="hidden" name="user_id" value={userId} />
        {state.error ? <Alert>{state.error}</Alert> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}
        <div>
          <Label htmlFor="chart_id">Meal tip chart</Label>
          <Select
            id="chart_id"
            name="chart_id"
            defaultValue={currentChartId ?? activeAssignment?.chart_id ?? ""}
          >
            <option value="">Default chart (clear assignment)</option>
            {charts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
                {c.is_default ? " (default)" : ""}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <Label htmlFor="start_date">Start date</Label>
            <Input
              id="start_date"
              name="start_date"
              type="date"
              required
              defaultValue={defaultStart}
            />
          </div>
          <div>
            <Label htmlFor="duration_value">Duration</Label>
            <Input
              id="duration_value"
              name="duration_value"
              type="number"
              min={1}
              max={999}
              required
              defaultValue={defaultDurationValue}
            />
          </div>
          <div>
            <Label htmlFor="duration_unit">Unit</Label>
            <Select
              id="duration_unit"
              name="duration_unit"
              defaultValue={defaultDurationUnit}
            >
              {DURATION_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit === "day"
                    ? "Days"
                    : unit === "month"
                      ? "Months"
                      : "Years"}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          End date is computed from start + duration (inclusive). Saving a new
          chart ends the previous active assignment.
        </p>
        <Button
          type="submit"
          variant="secondary"
          className="w-full sm:w-auto"
          disabled={pending}
        >
          {pending ? "Saving…" : "Save assignment"}
        </Button>
      </form>
    </div>
  );
}
