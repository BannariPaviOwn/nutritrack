"use client";

import {
  useActionState,
  useCallback,
  useState,
  type DragEvent,
} from "react";
import { MealMenuPanel } from "@/components/MealMenuPanel";
import {
  createMealTipChartAction,
  updateMealTipChartAction,
  deleteMealTipChartAction,
  type MealPlanActionState,
} from "@/lib/data/meal-plan";
import {
  WEEKDAY_KEYS,
  WEEKDAY_LABELS,
  type WeekdayKey,
} from "@/lib/meal-plan/constants";
import {
  MEAL_SLOT_KEYS,
  MEAL_SLOT_LABELS,
  MENU_DND_MIME,
  type MealSlotKey,
} from "@/lib/meal-plan/menu-constants";
import type { MealMenuItem, MealTipChartWithDays } from "@/lib/types";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";

const initial: MealPlanActionState = {};

type DaySlots = Record<MealSlotKey, string>;
type DaysState = Record<WeekdayKey, DaySlots>;

function buildDaysState(chart: MealTipChartWithDays): DaysState {
  const state = {} as DaysState;
  for (const day of WEEKDAY_KEYS) {
    const row = chart.days.find((d) => d.day_of_week === day);
    state[day] = {
      breakfast: row?.breakfast ?? "",
      mid_meal: row?.mid_meal ?? "",
      lunch: row?.lunch ?? "",
      dinner: row?.dinner ?? "",
      drink_tip: row?.drink_tip ?? "",
    };
  }
  return state;
}

function DroppableField({
  id,
  name,
  label,
  value,
  rows,
  placeholder,
  selectedLabel,
  onChange,
  onPlace,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  rows?: number;
  placeholder?: string;
  selectedLabel: string | null;
  onChange: (next: string) => void;
  onPlace: (label: string) => void;
}) {
  const [over, setOver] = useState(false);

  const acceptDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const label =
      e.dataTransfer.getData(MENU_DND_MIME) ||
      e.dataTransfer.getData("text/plain");
    if (label.trim()) onPlace(label.trim());
  };

  const fieldClass = over
    ? "ring-2 ring-teal-500 border-teal-400 bg-teal-50/40"
    : selectedLabel
      ? "border-teal-300"
      : "";

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={acceptDrop}
      onClick={(e) => {
        if (!selectedLabel) return;
        const tag = (e.target as HTMLElement).tagName;
        // Let the field stay editable; place via label / empty chrome tap.
        if (tag === "TEXTAREA" || tag === "INPUT") return;
        onPlace(selectedLabel);
      }}
      className={`rounded-xl transition ${over ? "bg-teal-50/30" : ""}`}
    >
      <Label htmlFor={id}>{label}</Label>
      {rows ? (
        <Textarea
          id={id}
          name={name}
          rows={rows}
          value={value}
          placeholder={
            selectedLabel
              ? `Tap to place “${selectedLabel}”`
              : placeholder
          }
          onChange={(e) => onChange(e.target.value)}
          className={fieldClass}
        />
      ) : (
        <Input
          id={id}
          name={name}
          value={value}
          placeholder={
            selectedLabel
              ? `Tap to place “${selectedLabel}”`
              : placeholder
          }
          onChange={(e) => onChange(e.target.value)}
          className={fieldClass}
        />
      )}
    </div>
  );
}

export function MealPlanEditor({
  chart,
  mode,
  menuItems,
}: {
  chart: MealTipChartWithDays;
  mode: "create" | "edit";
  menuItems: MealMenuItem[];
}) {
  const action =
    mode === "create" ? createMealTipChartAction : updateMealTipChartAction;
  const [state, formAction, pending] = useActionState(action, initial);
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteMealTipChartAction,
    initial,
  );

  const [days, setDays] = useState(() => buildDaysState(chart));
  const [selected, setSelected] = useState<MealMenuItem | null>(null);

  const setSlot = useCallback(
    (day: WeekdayKey, slot: MealSlotKey, value: string) => {
      setDays((prev) => ({
        ...prev,
        [day]: { ...prev[day], [slot]: value },
      }));
    },
    [],
  );

  const placeOnSlot = useCallback(
    (day: WeekdayKey, slot: MealSlotKey, label: string) => {
      setSlot(day, slot, label);
      setSelected(null);
    },
    [setSlot],
  );

  const selectedLabel = selected?.label ?? null;

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
      <div className="order-2 space-y-4 lg:order-1">
        <form action={formAction} className="space-y-4">
          {mode === "edit" ? (
            <input type="hidden" name="chart_id" value={chart.id} />
          ) : null}

          {(state.error || deleteState.error) && (
            <Alert>{state.error ?? deleteState.error}</Alert>
          )}
          {(state.success || deleteState.success) && (
            <Alert tone="success">
              {state.success ?? deleteState.success}
            </Alert>
          )}

          {selectedLabel ? (
            <Alert tone="success">
              Selected “{selectedLabel}” — tap any meal slot to place it, or
              drag from the menu.
            </Alert>
          ) : null}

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
            <p className="text-xs text-slate-500">
              Drop menu items onto slots, then edit the text inline before
              saving.
            </p>
            {WEEKDAY_KEYS.map((day) => {
              const row = days[day];
              return (
                <fieldset
                  key={day}
                  className="space-y-3 rounded-2xl border border-teal-900/8 bg-white/80 p-4 shadow-sm"
                >
                  <legend className="px-1 text-sm font-semibold text-teal-900">
                    {WEEKDAY_LABELS[day]}
                  </legend>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {MEAL_SLOT_KEYS.map((slot) => {
                      const isDrink = slot === "drink_tip";
                      const isMid = slot === "mid_meal";
                      return (
                        <div
                          key={slot}
                          className={
                            isDrink
                              ? "md:col-span-2 xl:col-span-3"
                              : undefined
                          }
                        >
                          <DroppableField
                            id={`day_${day}_${slot}`}
                            name={`day_${day}_${slot}`}
                            label={
                              isMid
                                ? `${MEAL_SLOT_LABELS[slot]} (optional)`
                                : MEAL_SLOT_LABELS[slot]
                            }
                            value={row[slot]}
                            rows={isDrink ? undefined : 2}
                            placeholder={
                              isDrink ? "e.g. Amla + mint" : undefined
                            }
                            selectedLabel={selectedLabel}
                            onChange={(next) => setSlot(day, slot, next)}
                            onPlace={(label) => placeOnSlot(day, slot, label)}
                          />
                        </div>
                      );
                    })}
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

      <div className="order-1 lg:order-2">
        <MealMenuPanel
          items={menuItems}
          selectedId={selected?.id ?? null}
          onSelect={setSelected}
        />
      </div>
    </div>
  );
}
