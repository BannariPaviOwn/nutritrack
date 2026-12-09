/** Catalog categories for reusable meal/drink menu items. */
export const MEAL_MENU_CATEGORIES = [
  "breakfast",
  "lunch",
  "dinner",
  "mid_meal",
  "drink",
  "note",
  "any",
] as const;

export type MealMenuCategory = (typeof MEAL_MENU_CATEGORIES)[number];

export const MEAL_MENU_CATEGORY_LABELS: Record<MealMenuCategory, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  mid_meal: "Mid-meal / soup",
  drink: "Drink tip",
  note: "Note",
  any: "Any slot",
};

/** Slot fields on a weekday row that accept dropped menu text. */
export const MEAL_SLOT_KEYS = [
  "breakfast",
  "mid_meal",
  "lunch",
  "dinner",
  "drink_tip",
] as const;

export type MealSlotKey = (typeof MEAL_SLOT_KEYS)[number];

export const MEAL_SLOT_LABELS: Record<MealSlotKey, string> = {
  breakfast: "Breakfast",
  mid_meal: "Mid-meal / soup",
  lunch: "Lunch",
  dinner: "Dinner",
  drink_tip: "Infused water / juice tip",
};

export const MENU_DND_MIME = "application/x-nutritrack-menu-item";
