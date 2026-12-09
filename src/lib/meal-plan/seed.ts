import {
  DEFAULT_MEAL_TIP_CHART_ID,
  WEEKDAY_KEYS,
  type WeekdayKey,
} from "@/lib/meal-plan/constants";
import type { MealTipChart, MealTipDay } from "@/lib/types";

/** Handwritten weekly plan used as the default seed template. */
const SEED_DAYS: Record<
  WeekdayKey,
  {
    breakfast: string;
    mid_meal: string | null;
    lunch: string;
    dinner: string;
    drink_tip: string;
  }
> = {
  mon: {
    breakfast: "Greengram dosa + Groundnut Chutney",
    mid_meal: "Soup: Beans, Corn, Broccoli",
    lunch: "Ragi Kali + Keerai Curry / Chicken Curry",
    dinner: "Barley Kanji & Veggies",
    drink_tip: "Amla + mint",
  },
  tue: {
    breakfast: "Channa salad",
    mid_meal: "Soup: Horsegram, Yellow Pumpkin",
    lunch: "Karuppukavuni rice Kanji + Curry leaf Thuvayal",
    dinner: "Millet dosa + chow chow chutney",
    drink_tip: "Cinnamon",
  },
  wed: {
    breakfast: "Wheat upma with veggies",
    mid_meal: "Soup: Tomato, Moringa & pulses",
    lunch: "Millet rice + Bottle gourd kootu / poriyal",
    dinner: "Chapathi + Capsicum curry / Rajma curry",
    drink_tip: "Fennel",
  },
  thu: {
    breakfast: "Millet semiya with Paneer / veggies",
    mid_meal: null,
    lunch: "Sambar rice & veggies",
    dinner: "Ragi roti + coconut chutney",
    drink_tip: "Orange Peel",
  },
  fri: {
    breakfast: "Green peas salad",
    mid_meal: null,
    lunch: "Kambu Kali + fish curry",
    dinner: "Red rice Puttu + Veg stew / coconut milk",
    drink_tip: "Bay leaf clove",
  },
  sat: {
    breakfast: "Millet Idly + veg chutney / sambar",
    mid_meal: null,
    lunch: "Millet rice + Horsegram chutney",
    dinner: "Adai dosa + Onion chutney",
    drink_tip: "Cumin",
  },
  sun: {
    breakfast: "Millet Paniyaram + Guava leaf chutney",
    mid_meal: null,
    lunch: "Millet rice + Non veg curry",
    dinner: "Millet dosa + non veg curry",
    drink_tip: "Guava leaf",
  },
};

const SEED_DAY_IDS: Record<WeekdayKey, string> = {
  mon: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  tue: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  wed: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  thu: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
  fri: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
  sat: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6",
  sun: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7",
};

export function buildDefaultMealTipChart(
  now = "2026-11-01T10:00:00.000Z",
): MealTipChart {
  return {
    id: DEFAULT_MEAL_TIP_CHART_ID,
    title: "Weekly meal tip chart",
    early_morning_note:
      "Early morning drink — Fenugreek, lady's finger, chia seeds",
    breakfast_note: "+ 1 boiled egg",
    lunch_note: "+ 1 boiled egg + BTM",
    dinner_note: "+ 2 Nos",
    legend_note: "BTM — Buttermilk",
    is_default: true,
    created_by: null,
    created_at: now,
    updated_at: now,
  };
}

export function buildDefaultMealTipDays(
  chartId = DEFAULT_MEAL_TIP_CHART_ID,
  now = "2026-11-01T10:00:00.000Z",
): MealTipDay[] {
  return WEEKDAY_KEYS.map((day) => {
    const row = SEED_DAYS[day];
    return {
      id: SEED_DAY_IDS[day],
      chart_id: chartId,
      day_of_week: day,
      breakfast: row.breakfast,
      mid_meal: row.mid_meal,
      lunch: row.lunch,
      dinner: row.dinner,
      drink_tip: row.drink_tip,
      created_at: now,
      updated_at: now,
    };
  });
}

