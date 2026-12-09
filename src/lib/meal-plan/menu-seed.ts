import type { MealMenuCategory } from "@/lib/meal-plan/menu-constants";
import { RECIPE_SEEDS } from "@/lib/meal-plan/recipe-seed";
import type { MealMenuItem } from "@/lib/types";

type SeedRow = {
  id: string;
  label: string;
  category: MealMenuCategory;
  sort_order: number;
};

/**
 * Unique dishes / tips from the handwritten weekly chart,
 * plus shared early-morning drink ingredients.
 */
const SEED_ROWS: SeedRow[] = [
  // Breakfast
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01",
    label: "Greengram dosa + Groundnut Chutney",
    category: "breakfast",
    sort_order: 10,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02",
    label: "Channa salad",
    category: "breakfast",
    sort_order: 20,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03",
    label: "Wheat upma with veggies",
    category: "breakfast",
    sort_order: 30,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04",
    label: "Millet semiya with Paneer / veggies",
    category: "breakfast",
    sort_order: 40,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb05",
    label: "Green peas salad",
    category: "breakfast",
    sort_order: 50,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb06",
    label: "Millet Idly + veg chutney / sambar",
    category: "breakfast",
    sort_order: 60,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb07",
    label: "Millet Paniyaram + Guava leaf chutney",
    category: "breakfast",
    sort_order: 70,
  },
  // Mid-meal / soup
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb11",
    label: "Soup: Beans, Corn, Broccoli",
    category: "mid_meal",
    sort_order: 110,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb12",
    label: "Soup: Horsegram, Yellow Pumpkin",
    category: "mid_meal",
    sort_order: 120,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb13",
    label: "Soup: Tomato, Moringa & pulses",
    category: "mid_meal",
    sort_order: 130,
  },
  // Lunch
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb21",
    label: "Ragi Kali + Keerai Curry / Chicken Curry",
    category: "lunch",
    sort_order: 210,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb22",
    label: "Karuppukavuni rice Kanji + Curry leaf Thuvayal",
    category: "lunch",
    sort_order: 220,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb23",
    label: "Millet rice + Bottle gourd kootu / poriyal",
    category: "lunch",
    sort_order: 230,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb24",
    label: "Sambar rice & veggies",
    category: "lunch",
    sort_order: 240,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb25",
    label: "Kambu Kali + fish curry",
    category: "lunch",
    sort_order: 250,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb26",
    label: "Millet rice + Horsegram chutney",
    category: "lunch",
    sort_order: 260,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb27",
    label: "Millet rice + Non veg curry",
    category: "lunch",
    sort_order: 270,
  },
  // Dinner
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb31",
    label: "Barley Kanji & Veggies",
    category: "dinner",
    sort_order: 310,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb32",
    label: "Millet dosa + chow chow chutney",
    category: "dinner",
    sort_order: 320,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb33",
    label: "Chapathi + Capsicum curry / Rajma curry",
    category: "dinner",
    sort_order: 330,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb34",
    label: "Ragi roti + coconut chutney",
    category: "dinner",
    sort_order: 340,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb35",
    label: "Red rice Puttu + Veg stew / coconut milk",
    category: "dinner",
    sort_order: 350,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb36",
    label: "Adai dosa + Onion chutney",
    category: "dinner",
    sort_order: 360,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb37",
    label: "Millet dosa + non veg curry",
    category: "dinner",
    sort_order: 370,
  },
  // Drink tips
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb41",
    label: "Amla + mint",
    category: "drink",
    sort_order: 410,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb42",
    label: "Cinnamon",
    category: "drink",
    sort_order: 420,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb43",
    label: "Fennel",
    category: "drink",
    sort_order: 430,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb44",
    label: "Orange Peel",
    category: "drink",
    sort_order: 440,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb45",
    label: "Bay leaf clove",
    category: "drink",
    sort_order: 450,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb46",
    label: "Cumin",
    category: "drink",
    sort_order: 460,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb47",
    label: "Guava leaf",
    category: "drink",
    sort_order: 470,
  },
  // Notes / add-ons
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb51",
    label: "Fenugreek, lady's finger, chia seeds",
    category: "note",
    sort_order: 510,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb52",
    label: "+ 1 boiled egg",
    category: "note",
    sort_order: 520,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb53",
    label: "+ 1 boiled egg + BTM",
    category: "note",
    sort_order: 530,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb54",
    label: "+ 2 Nos",
    category: "note",
    sort_order: 540,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb55",
    label: "BTM — Buttermilk",
    category: "note",
    sort_order: 550,
  },
];

export function buildDefaultMealMenuItems(
  now = "2026-11-01T10:00:00.000Z",
): MealMenuItem[] {
  return SEED_ROWS.map((row) => {
    const recipe = RECIPE_SEEDS[row.id];
    return {
      id: row.id,
      label: row.label,
      category: row.category,
      sort_order: row.sort_order,
      description: recipe?.description ?? null,
      ingredients: recipe?.ingredients ?? null,
      instructions: recipe?.instructions ?? null,
      prep_minutes: recipe?.prep_minutes ?? null,
      created_at: now,
      updated_at: now,
    };
  });
}
