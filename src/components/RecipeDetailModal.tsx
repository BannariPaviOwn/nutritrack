"use client";

import { useEffect, useId } from "react";
import { menuItemHasRecipe } from "@/lib/meal-plan/match-menu";
import { MEAL_MENU_CATEGORY_LABELS } from "@/lib/meal-plan/menu-constants";
import type { MealMenuItem } from "@/lib/types";
import { Button } from "@/components/ui";

export type RecipeSelection = {
  /** Chart cell / chip text the user clicked. */
  title: string;
  item: MealMenuItem | null;
};

function Block({
  heading,
  body,
}: {
  heading: string;
  body: string | null | undefined;
}) {
  const text = body?.trim();
  if (!text) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-teal-800/80">
        {heading}
      </h3>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
        {text}
      </p>
    </div>
  );
}

export function RecipeDetailModal({
  selection,
  onClose,
}: {
  selection: RecipeSelection | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const open = selection != null;

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!selection) return null;

  const item = selection.item;
  const hasRecipe = item ? menuItemHasRecipe(item) : false;
  const title = item?.label?.trim() || selection.title;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[min(92dvh,40rem)] w-full overflow-y-auto rounded-t-2xl border border-teal-900/10 bg-white shadow-xl sm:max-w-lg sm:rounded-2xl"
      >
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-100 bg-white/95 px-4 py-3 backdrop-blur">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
              {item
                ? MEAL_MENU_CATEGORY_LABELS[item.category]
                : "Meal tip"}
              {item?.prep_minutes != null ? ` · ~${item.prep_minutes} min` : ""}
            </p>
            <h2
              id={titleId}
              className="mt-0.5 text-lg font-semibold text-slate-900"
            >
              {title}
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="min-h-10 shrink-0 px-3 text-sm"
            onClick={onClose}
          >
            Close
          </Button>
        </div>

        <div className="space-y-4 px-4 py-4">
          {hasRecipe && item ? (
            <>
              <Block heading="About" body={item.description} />
              <Block heading="Ingredients" body={item.ingredients} />
              <Block heading="How to cook" body={item.instructions} />
            </>
          ) : (
            <p className="text-sm text-slate-600">
              {item
                ? "No recipe notes yet for this menu item. Your coach can add ingredients and steps under Meal tip charts → menu list."
                : `“${selection.title}” is not linked to a menu recipe yet. Ask your coach to add it to the food menu with cooking steps.`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
