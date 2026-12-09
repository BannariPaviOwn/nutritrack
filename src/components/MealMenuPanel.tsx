"use client";

import { useActionState, useState } from "react";
import {
  RecipeDetailModal,
  type RecipeSelection,
} from "@/components/RecipeDetailModal";
import {
  createMealMenuItemAction,
  deleteMealMenuItemAction,
  updateMealMenuItemAction,
  type MealMenuActionState,
} from "@/lib/data/meal-menu";
import {
  MEAL_MENU_CATEGORIES,
  MEAL_MENU_CATEGORY_LABELS,
  MENU_DND_MIME,
  type MealMenuCategory,
} from "@/lib/meal-plan/menu-constants";
import type { MealMenuItem } from "@/lib/types";
import {
  Alert,
  Button,
  EmptyState,
  Input,
  Label,
  Select,
  Textarea,
} from "@/components/ui";

const initial: MealMenuActionState = {};

type Props = {
  items: MealMenuItem[];
  selectedId: string | null;
  onSelect: (item: MealMenuItem | null) => void;
};

function RecipeFields({
  item,
  idPrefix,
}: {
  item?: MealMenuItem;
  idPrefix: string;
}) {
  return (
    <div className="space-y-2">
      <div>
        <Label htmlFor={`${idPrefix}_description`}>Description</Label>
        <Textarea
          id={`${idPrefix}_description`}
          name="description"
          rows={2}
          defaultValue={item?.description ?? ""}
          placeholder="Short summary of the dish"
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}_ingredients`}>Ingredients</Label>
        <Textarea
          id={`${idPrefix}_ingredients`}
          name="ingredients"
          rows={3}
          defaultValue={item?.ingredients ?? ""}
          placeholder="One ingredient per line"
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}_instructions`}>How to cook</Label>
        <Textarea
          id={`${idPrefix}_instructions`}
          name="instructions"
          rows={4}
          defaultValue={item?.instructions ?? ""}
          placeholder="Step-by-step cooking instructions"
        />
      </div>
      <div>
        <Label htmlFor={`${idPrefix}_prep`}>Prep minutes (optional)</Label>
        <Input
          id={`${idPrefix}_prep`}
          name="prep_minutes"
          type="number"
          min={0}
          max={1440}
          defaultValue={item?.prep_minutes ?? ""}
          placeholder="e.g. 25"
        />
      </div>
    </div>
  );
}

export function MealMenuPanel({ items, selectedId, onSelect }: Props) {
  const [filter, setFilter] = useState<"all" | MealMenuCategory>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [recipeSelection, setRecipeSelection] =
    useState<RecipeSelection | null>(null);
  const [createState, createAction, creating] = useActionState(
    createMealMenuItemAction,
    initial,
  );
  const [updateState, updateAction, updating] = useActionState(
    updateMealMenuItemAction,
    initial,
  );
  const [deleteState, deleteAction, deleting] = useActionState(
    deleteMealMenuItemAction,
    initial,
  );

  const submitUpdate = (formData: FormData) => {
    setEditingId(null);
    updateAction(formData);
  };

  const filtered =
    filter === "all" ? items : items.filter((i) => i.category === filter);

  const flash = createState.error
    ? { tone: "error" as const, text: createState.error }
    : updateState.error
      ? { tone: "error" as const, text: updateState.error }
      : deleteState.error
        ? { tone: "error" as const, text: deleteState.error }
        : createState.success
          ? { tone: "success" as const, text: createState.success }
          : updateState.success
            ? { tone: "success" as const, text: updateState.success }
            : deleteState.success
              ? { tone: "success" as const, text: deleteState.success }
              : null;

  return (
    <aside className="space-y-3 rounded-2xl border border-teal-900/8 bg-white/90 p-3 shadow-sm lg:sticky lg:top-4 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
      <div>
        <p className="text-sm font-semibold text-slate-900">Menu list</p>
        <p className="mt-0.5 text-xs text-slate-500">
          Drag onto a day slot, or tap an item then tap a slot (touch). Open
          recipe to view or edit how to cook.
        </p>
      </div>

      {flash ? <Alert tone={flash.tone}>{flash.text}</Alert> : null}

      <div>
        <Label htmlFor="menu_filter">Filter</Label>
        <Select
          id="menu_filter"
          value={filter}
          onChange={(e) =>
            setFilter(e.target.value as "all" | MealMenuCategory)
          }
        >
          <option value="all">All categories</option>
          {MEAL_MENU_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {MEAL_MENU_CATEGORY_LABELS[c]}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState>No menu items yet. Add one below.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {filtered.map((item) => {
            const selected = selectedId === item.id;
            const editing = editingId === item.id;
            return (
              <li key={item.id}>
                {editing ? (
                  <form
                    action={submitUpdate}
                    className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/50 p-2"
                  >
                    <input type="hidden" name="item_id" value={item.id} />
                    <Input
                      name="label"
                      defaultValue={item.label}
                      required
                      maxLength={200}
                      aria-label="Item label"
                    />
                    <Select
                      name="category"
                      defaultValue={item.category}
                      aria-label="Category"
                    >
                      {MEAL_MENU_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {MEAL_MENU_CATEGORY_LABELS[c]}
                        </option>
                      ))}
                    </Select>
                    <Input
                      name="sort_order"
                      type="number"
                      min={0}
                      defaultValue={item.sort_order}
                      aria-label="Sort order"
                    />
                    <RecipeFields item={item} idPrefix={`edit_${item.id}`} />
                    <div className="flex gap-2">
                      <Button
                        type="submit"
                        className="min-h-10 flex-1 text-sm"
                        disabled={updating}
                      >
                        {updating ? "Saving…" : "Save"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-10 text-sm"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(MENU_DND_MIME, item.label);
                      e.dataTransfer.setData("text/plain", item.label);
                      e.dataTransfer.effectAllowed = "copy";
                      onSelect(item);
                    }}
                    className={`rounded-xl border px-3 py-2.5 transition ${
                      selected
                        ? "border-teal-500 bg-teal-50 ring-2 ring-teal-500/30"
                        : "border-slate-200 bg-white hover:border-teal-300"
                    }`}
                  >
                    <button
                      type="button"
                      className="w-full touch-manipulation text-left"
                      onClick={() => onSelect(selected ? null : item)}
                      aria-pressed={selected}
                    >
                      <span className="block text-sm font-medium text-slate-900">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        {MEAL_MENU_CATEGORY_LABELS[item.category]} · drag or tap
                      </span>
                    </button>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-h-9 flex-1 px-2 text-xs"
                        onClick={() =>
                          setRecipeSelection({ title: item.label, item })
                        }
                      >
                        Recipe
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-h-9 flex-1 px-2 text-xs"
                        onClick={() => {
                          setEditingId(item.id);
                          onSelect(null);
                        }}
                      >
                        Edit
                      </Button>
                      <form action={deleteAction}>
                        <input type="hidden" name="item_id" value={item.id} />
                        <Button
                          type="submit"
                          variant="danger"
                          className="min-h-9 px-2 text-xs"
                          disabled={deleting}
                          onClick={(e) => {
                            if (
                              !window.confirm(
                                `Delete “${item.label}” from the menu?`,
                              )
                            ) {
                              e.preventDefault();
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </form>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form
        action={createAction}
        className="space-y-2 border-t border-slate-100 pt-3"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Add menu item
        </p>
        <div>
          <Label htmlFor="new_menu_label">Label</Label>
          <Input
            id="new_menu_label"
            name="label"
            required
            maxLength={200}
            placeholder="e.g. Millet dosa + chutney"
          />
        </div>
        <div>
          <Label htmlFor="new_menu_category">Category</Label>
          <Select id="new_menu_category" name="category" defaultValue="any">
            {MEAL_MENU_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {MEAL_MENU_CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
        </div>
        <RecipeFields idPrefix="new_menu" />
        <input type="hidden" name="sort_order" value={0} />
        <Button type="submit" className="w-full min-h-11" disabled={creating}>
          {creating ? "Adding…" : "Add to menu"}
        </Button>
      </form>

      <RecipeDetailModal
        selection={recipeSelection}
        onClose={() => setRecipeSelection(null)}
      />
    </aside>
  );
}
