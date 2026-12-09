"use server";

import { isAdminEmail, requireAdmin } from "@/lib/auth/admin";
import { calcBmi } from "@/lib/bmi";
import { readStore } from "@/lib/local/db";
import { isSupabaseConfigured } from "@/lib/mode";
import { throwIfMissingRelation } from "@/lib/supabase/schema-error";
import { createClient } from "@/lib/supabase/server";
import type {
  BodyLog,
  FoodLog,
  Gender,
  Profile,
  StepLog,
  WeightLog,
} from "@/lib/types";
import { normalizeHealthConcerns } from "@/lib/health-concerns";
import {
  DEFAULT_HEIGHT_UNIT,
  DEFAULT_WEIGHT_UNIT,
  normalizeHeightUnit,
  normalizeWeightUnit,
} from "@/lib/units";

/** Doctors listed in ADMIN_EMAILS are not patients on the roster. */
function isPatientProfile(profile: Pick<Profile, "email">): boolean {
  return !isAdminEmail(profile.email);
}

export type PatientSummary = {
  id: string;
  name: string;
  email: string;
  gender: Gender | null;
  height_cm: number | null;
  height_unit: Profile["height_unit"];
  weight_unit: Profile["weight_unit"];
  created_at: string;
  latest_weight_kg: number | null;
  latest_weight_on: string | null;
  latest_bmi: number | null;
  latest_waist_in: number | null;
  latest_hip_in: number | null;
  latest_thigh_in: number | null;
  latest_body_on: string | null;
  latest_steps: number | null;
  latest_steps_on: string | null;
  last_activity_on: string | null;
  meal_tip_chart_id: string | null;
  meal_tip_chart_title: string | null;
};

export type PatientDetail = {
  profile: Profile;
  weights: WeightLog[];
  bodies: BodyLog[];
  steps: StepLog[];
  foods: FoodLog[];
  foodCalorieTotal: number;
  foodDaysWithCalories: number;
  meal_tip_chart_title: string | null;
  latest_bmi: number | null;
};

export type AdminReportsAvailability = {
  mode: "local" | "supabase";
  supported: boolean;
  message?: string;
};

function normalizeGender(value: unknown): Gender | null {
  if (value === "male" || value === "female") return value;
  return null;
}

function normalizeProfile(raw: Profile): Profile {
  return {
    ...raw,
    gender: normalizeGender(raw.gender),
    phone: raw.phone?.trim() ? raw.phone.trim() : null,
    height_unit: normalizeHeightUnit(raw.height_unit ?? DEFAULT_HEIGHT_UNIT),
    weight_unit: normalizeWeightUnit(raw.weight_unit ?? DEFAULT_WEIGHT_UNIT),
    meal_tip_chart_id: raw.meal_tip_chart_id ?? null,
    food_likes: raw.food_likes ?? null,
    food_dislikes: raw.food_dislikes ?? null,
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
  };
}

function latestByDate<T extends { logged_on: string }>(items: T[]): T | null {
  if (items.length === 0) return null;
  return [...items].sort((a, b) => b.logged_on.localeCompare(a.logged_on))[0] ?? null;
}

function maxDate(dates: Array<string | null | undefined>): string | null {
  const valid = dates.filter((d): d is string => Boolean(d));
  if (valid.length === 0) return null;
  return valid.sort((a, b) => b.localeCompare(a))[0] ?? null;
}

function summarizePatient(
  profile: Profile,
  weights: WeightLog[],
  bodies: BodyLog[],
  steps: StepLog[],
  foods: FoodLog[],
  chartTitleById: Map<string, string>,
): PatientSummary {
  const latestWeight = latestByDate(weights);
  const latestBody = latestByDate(bodies);
  const latestSteps = latestByDate(steps);
  const latestFood = latestByDate(foods);
  const heightCm = profile.height_cm;
  const latestBmi =
    latestWeight && heightCm != null
      ? calcBmi(latestWeight.weight_kg, heightCm)
      : null;
  const chartId = profile.meal_tip_chart_id;

  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    gender: profile.gender,
    height_cm: profile.height_cm,
    height_unit: profile.height_unit,
    weight_unit: profile.weight_unit,
    created_at: profile.created_at,
    latest_weight_kg: latestWeight?.weight_kg ?? null,
    latest_weight_on: latestWeight?.logged_on ?? null,
    latest_bmi: latestBmi,
    latest_waist_in: latestBody?.waist_in ?? null,
    latest_hip_in: latestBody?.hip_in ?? null,
    latest_thigh_in: latestBody?.thigh_in ?? null,
    latest_body_on: latestBody?.logged_on ?? null,
    latest_steps: latestSteps?.steps ?? null,
    latest_steps_on: latestSteps?.logged_on ?? null,
    last_activity_on: maxDate([
      latestWeight?.logged_on,
      latestBody?.logged_on,
      latestSteps?.logged_on,
      latestFood?.logged_on,
      profile.updated_at,
    ]),
    meal_tip_chart_id: chartId,
    meal_tip_chart_title: chartId
      ? (chartTitleById.get(chartId) ?? "Assigned chart")
      : null,
  };
}

function foodStats(foods: FoodLog[]) {
  const foodsWithCals = foods.filter((f) => f.calories != null);
  const foodCalorieTotal = foodsWithCals.reduce(
    (sum, f) => sum + (f.calories ?? 0),
    0,
  );
  const foodDaysWithCalories = new Set(foodsWithCals.map((f) => f.logged_on))
    .size;
  return { foodCalorieTotal, foodDaysWithCalories };
}

export async function getAdminReportsAvailability(): Promise<AdminReportsAvailability> {
  await requireAdmin();
  if (isSupabaseConfigured()) {
    return {
      mode: "supabase",
      supported: true,
      message:
        "Requires your email in public.app_admins (aligned with ADMIN_EMAILS) so RLS is_app_admin() can read patients and assign meal tips.",
    };
  }
  return { mode: "local", supported: true };
}

async function listPatientSummariesLocal(): Promise<PatientSummary[]> {
  const store = await readStore();
  const chartTitleById = new Map(
    store.meal_tip_charts.map((c) => [c.id, c.title]),
  );

  return store.patients
    .map((raw) => normalizeProfile(raw))
    .filter(isPatientProfile)
    .map((profile) =>
      summarizePatient(
        profile,
        store.weight_logs.filter((w) => w.user_id === profile.id),
        store.body_logs.filter((b) => b.user_id === profile.id),
        store.step_logs.filter((s) => s.user_id === profile.id),
        store.food_logs.filter((f) => f.user_id === profile.id),
        chartTitleById,
      ),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function listPatientSummariesSupabase(): Promise<PatientSummary[]> {
  const supabase = await createClient();

  const [
    { data: patients, error: patientsError },
    { data: weights, error: weightsError },
    { data: bodies, error: bodiesError },
    { data: steps, error: stepsError },
    { data: foods, error: foodsError },
    { data: charts, error: chartsError },
  ] = await Promise.all([
    supabase.from("patients").select("*").order("name", { ascending: true }),
    supabase.from("weight_logs").select("*"),
    supabase.from("body_logs").select("*"),
    supabase.from("step_logs").select("*"),
    supabase.from("food_logs").select("id, user_id, logged_on, created_at"),
    supabase.from("meal_tip_charts").select("id, title"),
  ]);

  const firstError =
    patientsError ??
    weightsError ??
    bodiesError ??
    stepsError ??
    foodsError ??
    chartsError;
  if (firstError) {
    if (firstError.code === "42501") {
      throw new Error(
        "Admin patient read blocked by RLS. Insert your email into public.app_admins (see migration 003).",
      );
    }
    throwIfMissingRelation(firstError, "patients");
    throwIfMissingRelation(firstError, "meal_tip_charts");
    throw new Error(firstError.message);
  }

  const chartTitleById = new Map(
    ((charts ?? []) as { id: string; title: string }[]).map((c) => [
      c.id,
      c.title,
    ]),
  );
  const weightRows = (weights ?? []) as WeightLog[];
  const bodyRows = (bodies ?? []) as BodyLog[];
  const stepRows = (steps ?? []) as StepLog[];
  const foodRows = (foods ?? []) as FoodLog[];

  return ((patients ?? []) as Profile[])
    .map((raw) => normalizeProfile(raw))
    .filter(isPatientProfile)
    .map((profile) =>
      summarizePatient(
        profile,
        weightRows.filter((w) => w.user_id === profile.id),
        bodyRows.filter((b) => b.user_id === profile.id),
        stepRows.filter((s) => s.user_id === profile.id),
        foodRows.filter((f) => f.user_id === profile.id),
        chartTitleById,
      ),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function listPatientSummaries(): Promise<PatientSummary[]> {
  await requireAdmin();
  if (isSupabaseConfigured()) {
    return listPatientSummariesSupabase();
  }
  return listPatientSummariesLocal();
}

async function getPatientDetailLocal(
  userId: string,
): Promise<PatientDetail | null> {
  const store = await readStore();
  const raw = store.patients.find((p) => p.id === userId);
  if (!raw) return null;

  const profile = normalizeProfile(raw);
  const weights = store.weight_logs
    .filter((w) => w.user_id === userId)
    .sort((a, b) => b.logged_on.localeCompare(a.logged_on))
    .slice(0, 30);
  const bodies = store.body_logs
    .filter((b) => b.user_id === userId)
    .sort((a, b) => b.logged_on.localeCompare(a.logged_on))
    .slice(0, 30);
  const steps = store.step_logs
    .filter((s) => s.user_id === userId)
    .sort((a, b) => b.logged_on.localeCompare(a.logged_on))
    .slice(0, 30);
  const foods = store.food_logs
    .filter((f) => f.user_id === userId)
    .sort((a, b) => {
      const byDate = b.logged_on.localeCompare(a.logged_on);
      if (byDate !== 0) return byDate;
      return b.created_at.localeCompare(a.created_at);
    })
    .slice(0, 40);

  const { foodCalorieTotal, foodDaysWithCalories } = foodStats(foods);
  const latestWeight = weights[0] ?? null;
  const latestBmi =
    latestWeight && profile.height_cm != null
      ? calcBmi(latestWeight.weight_kg, profile.height_cm)
      : null;
  const chartTitle = profile.meal_tip_chart_id
    ? (store.meal_tip_charts.find((c) => c.id === profile.meal_tip_chart_id)
        ?.title ?? "Assigned chart")
    : null;

  return {
    profile,
    weights,
    bodies,
    steps,
    foods,
    foodCalorieTotal,
    foodDaysWithCalories,
    meal_tip_chart_title: chartTitle,
    latest_bmi: latestBmi,
  };
}

async function getPatientDetailSupabase(
  userId: string,
): Promise<PatientDetail | null> {
  const supabase = await createClient();

  const { data: raw, error: patientError } = await supabase
    .from("patients")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (patientError) {
    if (patientError.code === "42501") {
      throw new Error(
        "Admin patient read blocked by RLS. Insert your email into public.app_admins (see migration 003).",
      );
    }
    throwIfMissingRelation(patientError, "patients");
    throw new Error(patientError.message);
  }
  if (!raw) return null;

  const profile = normalizeProfile(raw as Profile);

  const [
    { data: weights, error: weightsError },
    { data: bodies, error: bodiesError },
    { data: steps, error: stepsError },
    { data: foods, error: foodsError },
  ] = await Promise.all([
    supabase
      .from("weight_logs")
      .select("*")
      .eq("user_id", userId)
      .order("logged_on", { ascending: false })
      .limit(30),
    supabase
      .from("body_logs")
      .select("*")
      .eq("user_id", userId)
      .order("logged_on", { ascending: false })
      .limit(30),
    supabase
      .from("step_logs")
      .select("*")
      .eq("user_id", userId)
      .order("logged_on", { ascending: false })
      .limit(30),
    supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", userId)
      .order("logged_on", { ascending: false })
      .limit(40),
  ]);

  const logError = weightsError ?? bodiesError ?? stepsError ?? foodsError;
  if (logError) throw new Error(logError.message);

  const weightRows = (weights ?? []) as WeightLog[];
  const bodyRows = (bodies ?? []) as BodyLog[];
  const stepRows = (steps ?? []) as StepLog[];
  const foodRows = ((foods ?? []) as FoodLog[]).sort((a, b) => {
    const byDate = b.logged_on.localeCompare(a.logged_on);
    if (byDate !== 0) return byDate;
    return b.created_at.localeCompare(a.created_at);
  });

  const { foodCalorieTotal, foodDaysWithCalories } = foodStats(foodRows);
  const latestWeight = weightRows[0] ?? null;
  const latestBmi =
    latestWeight && profile.height_cm != null
      ? calcBmi(latestWeight.weight_kg, profile.height_cm)
      : null;

  let chartTitle: string | null = null;
  if (profile.meal_tip_chart_id) {
    const { data: chart } = await supabase
      .from("meal_tip_charts")
      .select("title")
      .eq("id", profile.meal_tip_chart_id)
      .maybeSingle();
    chartTitle = chart?.title ?? "Assigned chart";
  }

  return {
    profile,
    weights: weightRows,
    bodies: bodyRows,
    steps: stepRows,
    foods: foodRows,
    foodCalorieTotal,
    foodDaysWithCalories,
    meal_tip_chart_title: chartTitle,
    latest_bmi: latestBmi,
  };
}

export async function getPatientDetail(
  userId: string,
): Promise<PatientDetail | null> {
  await requireAdmin();
  const detail = isSupabaseConfigured()
    ? await getPatientDetailSupabase(userId)
    : await getPatientDetailLocal(userId);
  if (!detail || !isPatientProfile(detail.profile)) return null;
  return detail;
}
