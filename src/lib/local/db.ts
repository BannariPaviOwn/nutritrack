import { promises as fs } from "fs";
import path from "path";
import type {
  DailyMetric,
  FoodLog,
  Gender,
  LocalStore,
  MealMenuCategory,
  MealMenuItem,
  MealPlanAssignment,
  MealPlanDurationUnit,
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
import { buildDefaultMealMenuItems } from "@/lib/meal-plan/menu-seed";
import { MEAL_MENU_CATEGORIES } from "@/lib/meal-plan/menu-constants";
import { WEEKDAY_KEYS } from "@/lib/meal-plan/constants";
import { normalizeHealthConcerns } from "@/lib/health-concerns";
import { normalizeHeightUnit, normalizeWeightUnit } from "@/lib/units";

const mealTypes = new Set<MealType>(["breakfast", "lunch", "dinner", "snack"]);
const menuCategories = new Set<string>(MEAL_MENU_CATEGORIES);
const durationUnits = new Set<string>(["day", "month", "year"]);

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
  patients: [],
  weight_logs: [],
  food_logs: [],
  body_logs: [],
  step_logs: [],
  daily_metrics: [],
  meal_tip_charts: [buildDefaultMealTipChart()],
  meal_tip_days: buildDefaultMealTipDays(),
  meal_menu_items: buildDefaultMealMenuItems(),
  meal_plan_assignments: [],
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

function normalizeMealMenuItem(
  raw: Partial<MealMenuItem> & { id: string },
): MealMenuItem {
  const category = raw.category;
  const prep =
    typeof raw.prep_minutes === "number" && Number.isFinite(raw.prep_minutes)
      ? Math.max(0, Math.floor(raw.prep_minutes))
      : null;
  return {
    id: raw.id,
    label: raw.label?.trim() || "Untitled item",
    category:
      category && menuCategories.has(category)
        ? (category as MealMenuCategory)
        : "any",
    sort_order:
      typeof raw.sort_order === "number" && Number.isFinite(raw.sort_order)
        ? raw.sort_order
        : 0,
    description: raw.description?.trim() ? raw.description.trim() : null,
    ingredients: raw.ingredients?.trim() ? raw.ingredients.trim() : null,
    instructions: raw.instructions?.trim() ? raw.instructions.trim() : null,
    prep_minutes: prep,
    created_at: raw.created_at ?? new Date().toISOString(),
    updated_at: raw.updated_at ?? new Date().toISOString(),
  };
}

function normalizeMealPlanAssignment(
  raw: Partial<MealPlanAssignment> & { id: string },
): MealPlanAssignment {
  const unit = raw.duration_unit;
  return {
    id: raw.id,
    user_id: raw.user_id ?? "",
    chart_id: raw.chart_id ?? "",
    start_date: raw.start_date ?? "",
    duration_value:
      typeof raw.duration_value === "number" &&
      Number.isFinite(raw.duration_value) &&
      raw.duration_value > 0
        ? Math.floor(raw.duration_value)
        : 1,
    duration_unit:
      unit && durationUnits.has(unit) ? (unit as MealPlanDurationUnit) : "day",
    end_date: raw.end_date ?? raw.start_date ?? "",
    assigned_by: raw.assigned_by ?? null,
    assigned_at: raw.assigned_at ?? new Date().toISOString(),
    is_active: Boolean(raw.is_active),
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
    phone: raw.phone?.trim() ? raw.phone.trim() : null,
    height_cm: raw.height_cm ?? null,
    height_unit: normalizeHeightUnit(raw.height_unit),
    starting_weight_kg: raw.starting_weight_kg ?? null,
    target_weight_kg: raw.target_weight_kg ?? null,
    weight_unit: normalizeWeightUnit(raw.weight_unit),
    daily_calorie_goal: raw.daily_calorie_goal ?? null,
    food_likes: raw.food_likes?.trim() ? raw.food_likes.trim() : null,
    food_dislikes: raw.food_dislikes?.trim() ? raw.food_dislikes.trim() : null,
    health_concerns: normalizeHealthConcerns(raw.health_concerns),
    prior_fracture_or_surgery:
      typeof raw.prior_fracture_or_surgery === "boolean"
        ? raw.prior_fracture_or_surgery
        : null,
    prior_surgery_notes: raw.prior_surgery_notes?.trim()
      ? raw.prior_surgery_notes.trim()
      : null,
    intake_comments: raw.intake_comments?.trim()
      ? raw.intake_comments.trim()
      : null,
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
  let next = store;
  if (next.meal_tip_charts.length === 0) {
    next = {
      ...next,
      meal_tip_charts: [buildDefaultMealTipChart()],
      meal_tip_days: buildDefaultMealTipDays(),
    };
  }
  if (next.meal_menu_items.length === 0) {
    next = {
      ...next,
      meal_menu_items: buildDefaultMealMenuItems(),
    };
  } else {
    // Backfill recipe stubs onto seeded catalog rows that lack them.
    const seeded = buildDefaultMealMenuItems();
    let changed = false;
    const meal_menu_items = next.meal_menu_items.map((item) => {
      const seed = seeded.find((s) => s.id === item.id);
      if (!seed) return item;
      const needsRecipe =
        !item.description?.trim() &&
        !item.ingredients?.trim() &&
        !item.instructions?.trim();
      if (!needsRecipe) return item;
      changed = true;
      return {
        ...item,
        description: seed.description,
        ingredients: seed.ingredients,
        instructions: seed.instructions,
        prep_minutes: item.prep_minutes ?? seed.prep_minutes,
      };
    });
    if (changed) next = { ...next, meal_menu_items };
  }
  return next;
}

function normalizeStore(
  parsed: Partial<LocalStore> & { profiles?: Profile[] },
): LocalStore {
  // Prefer patients; fall back to legacy profiles key from older store.json.
  const rawPatients = parsed.patients ?? parsed.profiles ?? [];
  const store: LocalStore = {
    users: parsed.users ?? [],
    patients: rawPatients.map((p) => normalizeProfile(p)),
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
    meal_menu_items: (parsed.meal_menu_items ?? []).map((m) =>
      normalizeMealMenuItem(m),
    ),
    meal_plan_assignments: (parsed.meal_plan_assignments ?? []).map((a) =>
      normalizeMealPlanAssignment(a),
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
    patients: [...store.patients],
    weight_logs: [...store.weight_logs],
    food_logs: [...store.food_logs],
    body_logs: [...store.body_logs],
    step_logs: [...store.step_logs],
    daily_metrics: [...store.daily_metrics],
    meal_tip_charts: [...store.meal_tip_charts],
    meal_tip_days: [...store.meal_tip_days],
    meal_menu_items: [...store.meal_menu_items],
    meal_plan_assignments: [...store.meal_plan_assignments],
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
  for (const item of template.meal_menu_items) {
    if (!next.meal_menu_items.some((m) => m.id === item.id)) {
      next.meal_menu_items.push(item);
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

    // Only seed patient rows for demo@ — coach is Auth/admin, not a patient.
    if (demoUser.email === "demo@nutritrack.local") {
      const demoPatient = template.patients.find((p) => p.id === demoUser.id);
      if (demoPatient) {
        const patientIdx = next.patients.findIndex(
          (p) => p.id === demoUser.id || p.email === demoUser.email,
        );
        if (patientIdx === -1) {
          next.patients.push(demoPatient);
          changed = true;
        } else if (next.patients[patientIdx].id !== demoPatient.id) {
          next.patients[patientIdx] = { ...demoPatient };
          changed = true;
        }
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
