"use client";

import { useState } from "react";
import {
  RecipeDetailModal,
  type RecipeSelection,
} from "@/components/RecipeDetailModal";
import { Card } from "@/components/ui";
import {
  WEEKDAY_KEYS,
  WEEKDAY_LABELS,
  type WeekdayKey,
} from "@/lib/meal-plan/constants";
import { matchMenuItem } from "@/lib/meal-plan/match-menu";
import {
  MEAL_SLOT_KEYS,
  MEAL_SLOT_LABELS,
  type MealSlotKey,
} from "@/lib/meal-plan/menu-constants";
import type { MealMenuItem, MealTipChartWithDays } from "@/lib/types";

function dayRow(chart: MealTipChartWithDays, day: WeekdayKey) {
  return chart.days.find((d) => d.day_of_week === day) ?? null;
}

function slotValue(
  chart: MealTipChartWithDays,
  day: WeekdayKey,
  slot: MealSlotKey,
): string {
  const row = dayRow(chart, day);
  if (!row) return "";
  const value = row[slot];
  return typeof value === "string" ? value : "";
}

function slotNote(
  chart: MealTipChartWithDays,
  slot: MealSlotKey,
): string | null {
  if (slot === "breakfast") return chart.breakfast_note;
  if (slot === "lunch") return chart.lunch_note;
  if (slot === "dinner") return chart.dinner_note;
  return null;
}

function MealCellButton({
  value,
  tone = "default",
  onOpen,
}: {
  value: string;
  tone?: "default" | "drink";
  onOpen: (text: string) => void;
}) {
  const text = value.trim();
  if (!text) {
    return <span className="text-slate-400">—</span>;
  }
  const drink = tone === "drink";
  return (
    <button
      type="button"
      onClick={() => onOpen(text)}
      className={`w-full touch-manipulation rounded-lg px-1.5 py-1 text-left text-sm transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
        drink
          ? "font-medium text-sky-950 hover:bg-sky-50"
          : "text-slate-800"
      }`}
      title="View recipe"
    >
      <span className="break-words underline decoration-teal-700/30 decoration-dotted underline-offset-2">
        {text}
      </span>
    </button>
  );
}

export function MealPlanView({
  chart,
  menuItems = [],
  mode = "week",
}: {
  chart: MealTipChartWithDays;
  /** Catalog used to resolve recipes when a cell is clicked. */
  menuItems?: MealMenuItem[];
  /** `today` shows only the current weekday (admin patient preview). */
  mode?: "week" | "today";
}) {
  const todayKey = WEEKDAY_KEYS[(new Date().getDay() + 6) % 7];
  const daysToShow =
    mode === "today" ? ([todayKey] as WeekdayKey[]) : WEEKDAY_KEYS;

  const [selection, setSelection] = useState<RecipeSelection | null>(null);

  function openRecipe(text: string) {
    setSelection({
      title: text,
      item: matchMenuItem(text, menuItems),
    });
  }

  return (
    <div className="space-y-4">
      {(chart.early_morning_note || chart.legend_note) && (
        <Card className="space-y-2 bg-teal-50/60">
          {chart.early_morning_note ? (
            <p className="text-sm text-slate-800">
              <span className="font-semibold text-teal-900">Morning drink: </span>
              <button
                type="button"
                className="touch-manipulation text-left underline decoration-teal-700/40 decoration-dotted underline-offset-2"
                onClick={() => openRecipe(chart.early_morning_note!)}
              >
                {chart.early_morning_note}
              </button>
            </p>
          ) : null}
          {chart.legend_note ? (
            <p className="text-xs text-slate-600">{chart.legend_note}</p>
          ) : null}
        </Card>
      )}

      <p className="text-xs text-slate-500">
        Tap a food or drink tip to see description and how to cook it.
      </p>

      {/* Phone / tablet: stacked day cards */}
      <ul className={`space-y-3 ${mode === "week" ? "lg:hidden" : ""}`}>
        {daysToShow.map((day) => {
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
                  {MEAL_SLOT_KEYS.map((slot) => {
                    const note = slotNote(chart, slot);
                    const value = slotValue(chart, day, slot);
                    const isDrink = slot === "drink_tip";
                    if (!value.trim() && !note?.trim() && !isDrink) return null;
                    return (
                      <div
                        key={slot}
                        className={
                          isDrink
                            ? "rounded-xl bg-sky-50/80 px-3 py-2 sm:col-span-2"
                            : undefined
                        }
                      >
                        <p
                          className={`text-[11px] font-semibold uppercase tracking-wide ${
                            isDrink ? "text-sky-900/80" : "text-teal-800/80"
                          }`}
                        >
                          {MEAL_SLOT_LABELS[slot]}
                          {note?.trim() ? (
                            <span className="ml-1 font-medium normal-case tracking-normal text-slate-500">
                              ({note.trim()})
                            </span>
                          ) : null}
                        </p>
                        <div className="mt-0.5">
                          <MealCellButton
                            value={value}
                            tone={isDrink ? "drink" : "default"}
                            onOpen={openRecipe}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      {/* Desktop: Mon–Sun columns × meal rows */}
      {mode === "week" ? (
        <div className="hidden overflow-x-auto rounded-2xl border border-teal-900/8 bg-white shadow-sm lg:block">
          <table className="w-full min-w-[58rem] table-fixed text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-[7.5rem] px-3 py-3 font-semibold">Meal</th>
                {WEEKDAY_KEYS.map((day) => {
                  const isToday = day === todayKey;
                  return (
                    <th
                      key={day}
                      className={`px-2 py-3 font-semibold ${
                        isToday ? "bg-teal-50/80 text-teal-900" : ""
                      }`}
                    >
                      <span className="block">
                        {WEEKDAY_LABELS[day].slice(0, 3)}
                      </span>
                      {isToday ? (
                        <span className="mt-0.5 block text-[10px] font-semibold normal-case tracking-normal text-teal-700">
                          Today
                        </span>
                      ) : null}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {MEAL_SLOT_KEYS.map((slot) => {
                const note = slotNote(chart, slot);
                const isDrink = slot === "drink_tip";
                return (
                  <tr
                    key={slot}
                    className={`border-b border-slate-50 last:border-0 ${
                      isDrink ? "bg-sky-50/40" : ""
                    }`}
                  >
                    <td className="px-3 py-3 align-top font-semibold text-slate-900">
                      {MEAL_SLOT_LABELS[slot]}
                      {note?.trim() ? (
                        <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
                          {note.trim()}
                        </span>
                      ) : null}
                    </td>
                    {WEEKDAY_KEYS.map((day) => {
                      const isToday = day === todayKey;
                      return (
                        <td
                          key={day}
                          className={`px-1.5 py-2 align-top ${
                            isToday ? "bg-teal-50/40" : ""
                          }`}
                        >
                          <MealCellButton
                            value={slotValue(chart, day, slot)}
                            tone={isDrink ? "drink" : "default"}
                            onOpen={openRecipe}
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <RecipeDetailModal
        selection={selection}
        onClose={() => setSelection(null)}
      />
    </div>
  );
}
