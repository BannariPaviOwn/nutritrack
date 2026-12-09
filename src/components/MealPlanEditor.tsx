"use client";

import { useActionState } from "react";
import {
  createMealTipChartAction,
  updateMealTipChartAction,
  deleteMealTipChartAction,
  type MealPlanActionState,
} from "@/lib/data/meal-plan";
import {
  WEEKDAY_KEYS,
  WEEKDAY_LABELS,
} from "@/lib/meal-plan/constants";
import type { MealTipChartWithDays } from "@/lib/types";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";

const initial: MealPlanActionState = {};

export function MealPlanEditor({
  chart,
  mode,
}: {
  chart: MealTipChartWithDays;
  mode: "create" | "edit";
}) {
  const action =
    mode === "create" ? createMealTipChartAction : updateMealTipChartAction;
  const [state, formAction, pending] = useActionState(action, initial);
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteMealTipChartAction,
    initial,
  );

  return (
    <div className="space-y-4">
      <form action={formAction} className="space-y-4">
        {mode === "edit" ? (
          <input type="hidden" name="chart_id" value={chart.id} />
        ) : null}

        {(state.error || deleteState.error) && (
          <Alert>{state.error ?? deleteState.error}</Alert>
        )}
        {(state.success || deleteState.success) && (
          <Alert tone="success">{state.success ?? deleteState.success}</Alert>
        )}

        <div className="space-y-3 rounded-2xl border border-teal-900/8 bg-white/80 p-4 shadow-sm">
          <div>
            <Label htmlFor="title">Chart title</Label>
            <Input
              id="title"
              name="title"
              defaultValue={chart.title}
              required
              maxLength={120}
            />
          </div>
          <div>
            <Label htmlFor="early_morning_note">Early morning drink tip</Label>
            <Textarea
              id="early_morning_note"
              name="early_morning_note"
              rows={2}
              defaultValue={chart.early_morning_note ?? ""}
              placeholder="e.g. Fenugreek, lady's finger, chia seeds"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="breakfast_note">Breakfast add-on note</Label>
              <Input
                id="breakfast_note"
                name="breakfast_note"
                defaultValue={chart.breakfast_note ?? ""}
                placeholder="+ 1 boiled egg"
              />
            </div>
            <div>
              <Label htmlFor="lunch_note">Lunch add-on note</Label>
              <Input
                id="lunch_note"
                name="lunch_note"
                defaultValue={chart.lunch_note ?? ""}
                placeholder="+ 1 boiled egg + BTM"
              />
            </div>
            <div>
              <Label htmlFor="dinner_note">Dinner add-on note</Label>
              <Input
                id="dinner_note"
                name="dinner_note"
                defaultValue={chart.dinner_note ?? ""}
                placeholder="+ 2 Nos"
              />
            </div>
            <div>
              <Label htmlFor="legend_note">Legend / abbreviations</Label>
              <Input
                id="legend_note"
                name="legend_note"
                defaultValue={chart.legend_note ?? ""}
                placeholder="BTM — Buttermilk"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="is_default"
              value="1"
              defaultChecked={chart.is_default}
              className="size-4 rounded border-slate-300 text-teal-700 focus:ring-teal-500"
            />
            Show this chart to patients by default
          </label>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-slate-900">
            Monday → Sunday tips
          </p>
          {WEEKDAY_KEYS.map((day) => {
            const row = chart.days.find((d) => d.day_of_week === day);
            return (
              <fieldset
                key={day}
                className="space-y-3 rounded-2xl border border-teal-900/8 bg-white/80 p-4 shadow-sm"
              >
                <legend className="px-1 text-sm font-semibold text-teal-900">
                  {WEEKDAY_LABELS[day]}
                </legend>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <Label htmlFor={`day_${day}_breakfast`}>Breakfast</Label>
                    <Textarea
                      id={`day_${day}_breakfast`}
                      name={`day_${day}_breakfast`}
                      rows={2}
                      defaultValue={row?.breakfast ?? ""}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`day_${day}_mid_meal`}>
                      Mid-meal / soup (optional)
                    </Label>
                    <Textarea
                      id={`day_${day}_mid_meal`}
                      name={`day_${day}_mid_meal`}
                      rows={2}
                      defaultValue={row?.mid_meal ?? ""}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`day_${day}_lunch`}>Lunch</Label>
                    <Textarea
                      id={`day_${day}_lunch`}
                      name={`day_${day}_lunch`}
                      rows={2}
                      defaultValue={row?.lunch ?? ""}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`day_${day}_dinner`}>Dinner</Label>
                    <Textarea
                      id={`day_${day}_dinner`}
                      name={`day_${day}_dinner`}
                      rows={2}
                      defaultValue={row?.dinner ?? ""}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor={`day_${day}_drink_tip`}>
                      Infused water / juice tip
                    </Label>
                    <Input
                      id={`day_${day}_drink_tip`}
                      name={`day_${day}_drink_tip`}
                      defaultValue={row?.drink_tip ?? ""}
                      placeholder="e.g. Amla + mint"
                    />
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>

        <Button type="submit" className="w-full" disabled={pending}>
          {pending
            ? "Saving…"
            : mode === "create"
              ? "Create chart"
              : "Save changes"}
        </Button>
      </form>

      {mode === "edit" && !chart.is_default ? (
        <form action={deleteAction}>
          <input type="hidden" name="chart_id" value={chart.id} />
          <Button
            type="submit"
            variant="danger"
            className="w-full"
            disabled={deleting}
          >
            {deleting ? "Deleting…" : "Delete chart"}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
