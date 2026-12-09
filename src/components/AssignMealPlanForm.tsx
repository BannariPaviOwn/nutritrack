"use client";

import { useActionState } from "react";
import {
  assignMealTipChartAction,
  type MealPlanActionState,
} from "@/lib/data/meal-plan";
import type { MealTipChart } from "@/lib/types";
import { Alert, Button, Label, Select } from "@/components/ui";

const initial: MealPlanActionState = {};

export function AssignMealPlanForm({
  userId,
  charts,
  currentChartId,
}: {
  userId: string;
  charts: MealTipChart[];
  currentChartId: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    assignMealTipChartAction,
    initial,
  );

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="user_id" value={userId} />
      {state.error ? <Alert>{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <div>
        <Label htmlFor="chart_id">Assigned meal tip chart</Label>
        <Select
          id="chart_id"
          name="chart_id"
          defaultValue={currentChartId ?? ""}
          key={currentChartId ?? "default"}
        >
          <option value="">Use clinic default</option>
          {charts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
              {c.is_default ? " (clinic default)" : ""}
            </option>
          ))}
        </Select>
      </div>
      <Button
        type="submit"
        variant="secondary"
        className="w-full sm:w-auto"
        disabled={pending}
      >
        {pending ? "Saving…" : "Save assignment"}
      </Button>
    </form>
  );
}
