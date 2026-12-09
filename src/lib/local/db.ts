import { promises as fs } from "fs";
import path from "path";
import type {
  DailyMetric,
  FoodLog,
  Gender,
  LocalStore,
  MealTipChart,
  MealTipDay,
  MealType,
  Profile,
  WeekdayKey,
} from "@/lib/types";
import { isVercelRuntime } from "@/lib/mode";
import {
  buildDefaultMealTipChart,
  buildDefaultMealTipDays,
} from "@/lib/meal-plan/seed";
import { WEEKDAY_KEYS } from "@/lib/meal-plan/constants";
import { normalizeHeightUnit, normalizeWeightUnit } from "@/lib/units";

const mealTypes = new Set<MealType>(["breakfast", "lunch", "dinner", "snack"]);

const PROJECT_STORE_PATH = path.join(process.cwd(), "data", "store.json");
const TEMPLATE_PATH = path.join(
  process.cwd(),
  "data",
  "templates",
  "demo-store.json",
);
const VERCEL_STORE_PATH = path.join("/tmp", "nutritrack-store.json");

export class StoreWriteError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "StoreWriteError";
  }
}

function activeStorePath(): string {
  return isVercelRuntime() ? VERCEL_STORE_PATH : PROJECT_STORE_PATH;
}

const emptyStore = (): LocalStore => ({
  users: [],
  profiles: [],
  weight_logs: [],
  food_logs: [],
  body_logs: [],
  step_logs: [],
  daily_metrics: [],
  meal_tip_charts: [buildDefaultMealTipChart()],
  meal_tip_days: buildDefaultMealTipDays(),
});

const weekdaySet = new Set<string>(WEEKDAY_KEYS);

function normalizeMealTipChart(
  raw: Partial<MealTipChart> & { id: string },
): MealTipChart {
  return {
    id: raw.id,
    title: raw.title?.trim() || "Weekly meal tip chart",
    early_morning_note: raw.early_morning_note?.trim()
      ? raw.early_morning_note.trim()
      : null,
    breakfast_note: raw.breakfast_note?.trim()
      ? raw.breakfast_note.trim()
      : null,
    lunch_note: raw.lunch_note?.trim() ? raw.lunch_note.trim() : null,
    dinner_note: raw.dinner_note?.trim() ? raw.dinner_note.trim() : null,
    legend_note: raw.legend_note?.trim() ? raw.legend_note.trim() : null,
    is_default: Boolean(raw.is_default),
    created_by: raw.created_by ?? null,
    created_at: raw.created_at ?? new Date().toISOString(),
    updated_at: raw.updated_at ?? new Date().toISOString(),
  };
}

function normalizeMealTipDay(
  raw: Partial<MealTipDay> & { id: string },
): MealTipDay {
  const day = raw.day_of_week;
  return {
    id: raw.id,
    chart_id: raw.chart_id ?? "",
    day_of_week: day && weekdaySet.has(day) ? (day as WeekdayKey) : "mon",
    breakfast: raw.breakfast ?? "",
    mid_meal: raw.mid_meal?.trim() ? raw.mid_meal.trim() : null,
    lunch: raw.lunch ?? "",
    dinner: raw.dinner ?? "",
    drink_tip: raw.drink_tip ?? "",
    created_at: raw.created_at ?? new Date().toISOString(),
    updated_at: raw.updated_at ?? new Date().toISOString(),
  };
}

function normalizeFoodLog(raw: Partial<FoodLog> & { id: string }): FoodLog {
  const mealType = raw.meal_type;
  return {
    id: raw.id,
    user_id: raw.user_id ?? "",
    logged_on: raw.logged_on ?? "",
    meal_type: mealType && mealTypes.has(mealType) ? mealType : "snack",
    food_name: raw.food_name ?? "",
    calories: raw.calories ?? null,
    notes: raw.notes ?? null,
    photo_url: raw.photo_url ?? null,
    created_at: raw.created_at ?? new Date().toISOString(),
  };
}

function normalizeGender(value: unknown): Gender | null {
  if (value === "male" || value === "female") return value;
  return null;
}

function normalizeProfile(raw: Partial<Profile> & { id: string }): Profile {
  return {
    id: raw.id,
    email: raw.email ?? "",
    name: raw.name ?? "",
    gender: normalizeGender(raw.gender),
    height_cm: raw.height_cm ?? null,
    height_unit: normalizeHeightUnit(raw.height_unit),
    starting_weight_kg: raw.starting_weight_kg ?? null,
    target_weight_kg: raw.target_weight_kg ?? null,
    weight_unit: normalizeWeightUnit(raw.weight_unit),
    daily_calorie_goal: raw.daily_calorie_goal ?? null,
    food_likes: raw.food_likes?.trim() ? raw.food_likes.trim() : null,
    food_dislikes: raw.food_dislikes?.trim() ? raw.food_dislikes.trim() : null,
    meal_tip_chart_id: raw.meal_tip_chart_id ?? null,
    created_at: raw.created_at ?? new Date().toISOString(),
    updated_at: raw.updated_at ?? new Date().toISOString(),
  };
}

function normalizeDailyMetric(
  raw: Partial<DailyMetric> & { id: string },
): DailyMetric {
  return {
    id: raw.id,
    user_id: raw.user_id ?? "",
    logged_on: raw.logged_on ?? "",
    weight_kg: raw.weight_kg ?? null,
    height_cm: raw.height_cm ?? null,
    sugar_mg_dl: raw.sugar_mg_dl ?? null,
    bmi: raw.bmi ?? null,
    notes: raw.notes ?? null,
    created_at: raw.created_at ?? new Date().toISOString(),
    updated_at: raw.updated_at ?? raw.created_at ?? new Date().toISOString(),
  };
}

function ensureDefaultMealTips(store: LocalStore): LocalStore {
  if (store.meal_tip_charts.length > 0) return store;
  return {
    ...store,
    meal_tip_charts: [buildDefaultMealTipChart()],
    meal_tip_days: buildDefaultMealTipDays(),
  };
}

function normalizeStore(parsed: Partial<LocalStore>): LocalStore {
  const store: LocalStore = {
    users: parsed.users ?? [],
    profiles: (parsed.profiles ?? []).map((p) => normalizeProfile(p)),
    weight_logs: parsed.weight_logs ?? [],
    food_logs: (parsed.food_logs ?? []).map((f) => normalizeFoodLog(f)),
    body_logs: parsed.body_logs ?? [],
    step_logs: parsed.step_logs ?? [],
    daily_metrics: (parsed.daily_metrics ?? []).map((m) =>
      normalizeDailyMetric(m),
    ),
    meal_tip_charts: (parsed.meal_tip_charts ?? []).map((c) =>
      normalizeMealTipChart(c),
    ),
    meal_tip_days: (parsed.meal_tip_days ?? []).map((d) =>
      normalizeMealTipDay(d),
    ),
  };
  return ensureDefaultMealTips(store);
}

async function readJsonFile(filePath: string): Promise<LocalStore | null> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return normalizeStore(JSON.parse(raw) as Partial<LocalStore>);
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code === "ENOENT") return null;
    throw error;
  }
}

async function loadTemplateStore(): Promise<LocalStore> {
  const fromTemplate = await readJsonFile(TEMPLATE_PATH);
  if (fromTemplate) return fromTemplate;
  return emptyStore();
}

const DEMO_EMAILS = new Set([
  "demo@nutritrack.local",
  "coach@nutritrack.local",
]);

function appendMissingDemoRows<
  T extends { id: string; user_id: string; logged_on: string },
>(target: T[], source: T[], demoUserIds: Set<string>): boolean {
  let changed = false;
  for (const row of source) {
    if (!demoUserIds.has(row.user_id)) continue;
    if (target.some((r) => r.id === row.id)) continue;
    if (
      target.some(
        (r) => r.user_id === row.user_id && r.logged_on === row.logged_on,
      )
    ) {
      continue;
    }
    target.push(row);
    changed = true;
  }
  return changed;
}

/**
 * Keep bundled demo accounts usable even when data/store.json was created by
 * a real signup (which previously replaced the template and dropped demos),
 * or when an older template had incorrect password hashes.
 */
function mergeBundledDemoAccounts(
  store: LocalStore,
  template: LocalStore,
): { store: LocalStore; changed: boolean } {
  let changed = false;
  const next: LocalStore = {
    ...store,
    users: [...store.users],
    profiles: [...store.profiles],
    weight_logs: [...store.weight_logs],
    food_logs: [...store.food_logs],
    body_logs: [...store.body_logs],
    step_logs: [...store.step_logs],
    daily_metrics: [...store.daily_metrics],
    meal_tip_charts: [...store.meal_tip_charts],
    meal_tip_days: [...store.meal_tip_days],
  };

  // Seed default meal tip chart if the live store is missing it.
  for (const chart of template.meal_tip_charts) {
    if (!next.meal_tip_charts.some((c) => c.id === chart.id)) {
      next.meal_tip_charts.push(chart);
      changed = true;
    }
  }
  for (const day of template.meal_tip_days) {
    if (!next.meal_tip_days.some((d) => d.id === day.id)) {
      next.meal_tip_days.push(day);
      changed = true;
    }
  }

  const demoUsers = template.users.filter((u) => DEMO_EMAILS.has(u.email));
  const demoUserIds = new Set(demoUsers.map((u) => u.id));

  for (const demoUser of demoUsers) {
    const existingIdx = next.users.findIndex((u) => u.email === demoUser.email);
    if (existingIdx === -1) {
      next.users.push(demoUser);
      changed = true;
    } else if (
      next.users[existingIdx].password_hash !== demoUser.password_hash ||
      next.users[existingIdx].id !== demoUser.id
    ) {
      // Refresh hash / stable id so documented demo passwords keep working.
      next.users[existingIdx] = { ...demoUser };
      changed = true;
    }

    const demoProfile = template.profiles.find((p) => p.id === demoUser.id);
    if (demoProfile) {
      const profileIdx = next.profiles.findIndex(
        (p) => p.id === demoUser.id || p.email === demoUser.email,
      );
      if (profileIdx === -1) {
        next.profiles.push(demoProfile);
        changed = true;
      } else if (next.profiles[profileIdx].id !== demoProfile.id) {
        next.profiles[profileIdx] = { ...demoProfile };
        changed = true;
      }
    }
  }

  changed =
    appendMissingDemoRows(next.weight_logs, template.weight_logs, demoUserIds) ||
    changed;
  changed =
    appendMissingDemoRows(next.food_logs, template.food_logs, demoUserIds) ||
    changed;
  changed =
    appendMissingDemoRows(next.body_logs, template.body_logs, demoUserIds) ||
    changed;
  changed =
    appendMissingDemoRows(next.step_logs, template.step_logs, demoUserIds) ||
    changed;
  changed =
    appendMissingDemoRows(
      next.daily_metrics,
      template.daily_metrics,
      demoUserIds,
    ) || changed;

  return { store: next, changed };
}

/**
 * Resolve the store for reads:
 * 1) Active writable path (/tmp on Vercel, data/store.json locally)
 * 2) Bundled project data/store.json (if present in deploy)
 * 3) Bundled demo template (read-only fallback — never crash)
 *
 * Always merge bundled demo accounts into whatever store is active so
 * demo@ / coach@ login stays reliable in local mode.
 */
async function resolveStoreForRead(): Promise<{
  store: LocalStore;
  writablePath: string;
}> {
  const writablePath = activeStorePath();
  const template = await loadTemplateStore();

  let base: LocalStore | null = await readJsonFile(writablePath);

  // On Vercel, also try the bundled project path (usually absent / gitignored).
  if (!base && isVercelRuntime()) {
    const bundled = await readJsonFile(PROJECT_STORE_PATH);
    if (bundled) base = bundled;
  }

  if (!base) {
    base = template;
  }

  const { store, changed } = mergeBundledDemoAccounts(base, template);
  if (changed || !(await readJsonFile(writablePath))) {
    try {
      await writeStoreToPath(writablePath, store);
    } catch {
      // Template / merged store remains available in-memory for demo reads.
    }
  }

  return { store, writablePath };
}

async function writeStoreToPath(
  filePath: string,
  store: LocalStore,
): Promise<void> {
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(store, null, 2), "utf8");
  } catch (error) {
    throw new StoreWriteError(
      isVercelRuntime()
        ? "Could not save data on this server (ephemeral storage). Try again, or run locally for persistent JSON."
        : "Could not write local data store. Check that the data/ folder is writable.",
      { cause: error },
    );
  }
}

export async function readStore(): Promise<LocalStore> {
  const { store } = await resolveStoreForRead();
  return store;
}

export async function writeStore(store: LocalStore): Promise<void> {
  await writeStoreToPath(activeStorePath(), store);
}

export async function updateStore(
  mutator: (store: LocalStore) => void | Promise<void>,
): Promise<LocalStore> {
  const { store, writablePath } = await resolveStoreForRead();
  await mutator(store);
  await writeStoreToPath(writablePath, store);
  return store;
}
