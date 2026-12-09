"use client";

import { useActionState, useMemo, useState } from "react";
import {
  upsertDailyMetricsAction,
  type MetricsActionState,
} from "@/lib/data/metrics";
import { bmiCategory, calcBmi } from "@/lib/bmi";
import type { DailyMetric, HeightUnit, WeightUnit } from "@/lib/types";
import { HeightFields } from "@/components/HeightFields";
import { UnitToggle } from "@/components/UnitToggle";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";
import { FUTURE_LOG_DATE_MESSAGE } from "@/lib/dates";
import {
  fromDisplayWeight,
  normalizeHeightUnit,
  normalizeWeightUnit,
  toDisplayWeight,
} from "@/lib/units";

const initial: MetricsActionState = {};

const WEIGHT_OPTIONS = [
  { value: "kg" as const, label: "Kg" },
  { value: "lb" as const, label: "Lb" },
];

export function MetricsDayForm({
  date,
  metric,
  profileHeightCm,
  heightUnit: initialHeightUnit,
  weightUnit: initialWeightUnit,
  readOnly = false,
}: {
  date: string;
  metric: DailyMetric | null;
  profileHeightCm: number | null;
  heightUnit: HeightUnit;
  weightUnit: WeightUnit;
  /** When true (future day), show a message and block submit. */
  readOnly?: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    upsertDailyMetricsAction,
    initial,
  );
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(
    normalizeWeightUnit(initialWeightUnit),
  );
  const [weightValue, setWeightValue] = useState(() => {
    if (metric?.weight_kg == null) return "";
    return String(toDisplayWeight(metric.weight_kg, initialWeightUnit));
  });

  const heightForBmi = metric?.height_cm ?? profileHeightCm;

  const previewBmi = useMemo(() => {
    const weightNum = Number(weightValue);
    if (!Number.isFinite(weightNum) || weightNum <= 0) {
      return metric?.bmi ?? null;
    }
    if (heightForBmi == null || heightForBmi <= 0) return null;
    const kg = fromDisplayWeight(weightNum, weightUnit);
    return calcBmi(kg, heightForBmi);
  }, [weightValue, weightUnit, heightForBmi, metric?.bmi]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="logged_on" value={date} />

      <UnitToggle
        name="weight_unit"
        legend="Weight unit"
        value={weightUnit}
        options={WEIGHT_OPTIONS}
        onChange={(next) => {
          const n = Number(weightValue);
          if (Number.isFinite(n) && n > 0) {
            const kg = fromDisplayWeight(n, weightUnit);
            setWeightValue(String(toDisplayWeight(kg, next)));
          } else if (metric?.weight_kg != null) {
            setWeightValue(String(toDisplayWeight(metric.weight_kg, next)));
          }
          setWeightUnit(next);
        }}
      />

      <div>
        <Label htmlFor="weight_value">Weight ({weightUnit})</Label>
        <Input
          id="weight_value"
          name="weight_value"
          type="number"
          inputMode="decimal"
          step="0.1"
          min="1"
          max={weightUnit === "lb" ? 1100 : 500}
          value={weightValue}
          onChange={(e) => setWeightValue(e.target.value)}
          placeholder={weightUnit === "lb" ? "154" : "70"}
        />
      </div>

      <div>
        <HeightFields
          heightCm={metric?.height_cm ?? profileHeightCm}
          heightUnit={normalizeHeightUnit(initialHeightUnit)}
        />
        <p className="mt-1 text-xs text-slate-500">
          Editing height updates your profile and this day&apos;s snapshot.
        </p>
      </div>

      <div>
        <Label htmlFor="sugar_mg_dl">Sugar test (mg/dL)</Label>
        <Input
          id="sugar_mg_dl"
          name="sugar_mg_dl"
          type="number"
          inputMode="decimal"
          step="0.1"
          min="1"
          max="1000"
          defaultValue={metric?.sugar_mg_dl ?? ""}
          placeholder="e.g. 95 fasting"
        />
      </div>

      <div>
        <Label htmlFor="notes">Notes (optional)</Label>
        <Textarea
          id="notes"
          name="notes"
          rows={2}
          defaultValue={metric?.notes ?? ""}
          placeholder="Fasting / post-meal, how you feel…"
        />
      </div>

      <div className="rounded-xl border border-teal-900/10 bg-teal-50/60 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
          BMI
        </p>
        {previewBmi != null ? (
          <p className="mt-1 text-lg font-semibold text-slate-900">
            {previewBmi}{" "}
            <span className="text-sm font-medium text-slate-600">
              ({bmiCategory(previewBmi)})
            </span>
          </p>
        ) : (
          <p className="mt-1 text-sm text-slate-600">
            Enter weight and height to see BMI.
          </p>
        )}
      </div>

      {readOnly ? <Alert>{FUTURE_LOG_DATE_MESSAGE}</Alert> : null}
      {state.error ? <Alert>{state.error}</Alert> : null}
      {state.success ? (
        <Alert tone="success">
          {state.success}. You can pick another day on the calendar above.
        </Alert>
      ) : null}
      <Button type="submit" disabled={pending || readOnly} className="w-full">
        {pending ? "Saving…" : metric ? "Update day" : "Save day"}
      </Button>
    </form>
  );
}
