"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { calcBmi } from "@/lib/bmi";
import {
  FUTURE_LOG_DATE_MESSAGE,
  isFutureDate,
  todayISO,
} from "@/lib/dates";
import { readStore, StoreWriteError, updateStore } from "@/lib/local/db";
import { isSupabaseConfigured } from "@/lib/mode";
import { createClient } from "@/lib/supabase/server";
import type { DailyMetric, HeightUnit, WeightUnit } from "@/lib/types";
import {
  DEFAULT_HEIGHT_UNIT,
  DEFAULT_WEIGHT_UNIT,
  fromDisplayWeight,
  ftInToCm,
  normalizeHeightUnit,
  normalizeWeightUnit,
} from "@/lib/units";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function emptyToNull(value: FormDataEntryValue | null): string | null {
  const s = String(value ?? "").trim();
  return s === "" ? null : s;
}

function parseOptionalPositive(raw: string | null): number | null {
  if (raw == null) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

function resolveHeightCm(
  heightUnit: HeightUnit,
  formData: FormData,
): { height_cm: number | null; error?: string } {
  if (heightUnit === "ft") {
    const feetRaw = emptyToNull(formData.get("height_ft"));
    const inchesRaw = emptyToNull(formData.get("height_in"));
    if (feetRaw == null && inchesRaw == null) {
      return { height_cm: parseOptionalPositive(emptyToNull(formData.get("height_cm"))) };
    }
    const feet = Number(feetRaw ?? 0);
    const inches = Number(inchesRaw ?? 0);
    if (!Number.isFinite(feet) || !Number.isFinite(inches) || feet < 0 || inches < 0) {
      return { height_cm: null, error: "Enter a valid height in feet and inches" };
    }
    if (feet === 0 && inches === 0) return { height_cm: null };
    if (inches >= 12) {
      return { height_cm: null, error: "Inches must be less than 12" };
    }
    const cm = ftInToCm(feet, inches);
    if (cm <= 0 || cm > 300) {
      return { height_cm: null, error: "Height out of range" };
    }
    return { height_cm: cm };
  }

  const cm = parseOptionalPositive(emptyToNull(formData.get("height_cm")));
  if (cm != null && cm > 300) {
    return { height_cm: null, error: "Height out of range" };
  }
  return { height_cm: cm };
}

function normalizeMetric(raw: DailyMetric): DailyMetric {
  return {
    id: raw.id,
    user_id: raw.user_id,
    logged_on: raw.logged_on,
    weight_kg: raw.weight_kg ?? null,
    height_cm: raw.height_cm ?? null,
    sugar_mg_dl: raw.sugar_mg_dl ?? null,
    bmi: raw.bmi ?? null,
    notes: raw.notes ?? null,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export async function listDailyMetrics(limit = 90): Promise<DailyMetric[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("daily_metrics")
      .select("*")
      .eq("user_id", user.id)
      .order("logged_on", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return ((data ?? []) as DailyMetric[]).map(normalizeMetric);
  }

  const store = await readStore();
  return (store.daily_metrics ?? [])
    .filter((m) => m.user_id === user.id)
    .map(normalizeMetric)
    .sort((a, b) => b.logged_on.localeCompare(a.logged_on))
    .slice(0, limit);
}

export async function getDailyMetricForDate(date: string): Promise<DailyMetric | null> {
  const logs = await listDailyMetrics(400);
  return logs.find((l) => l.logged_on === date) ?? null;
}

export async function listDailyMetricsInRange(
  start: string,
  end: string,
): Promise<DailyMetric[]> {
  const logs = await listDailyMetrics(400);
  return logs
    .filter((l) => l.logged_on >= start && l.logged_on <= end)
    .sort((a, b) => a.logged_on.localeCompare(b.logged_on));
}

export type MetricsActionState = { error?: string; success?: string };

/**
 * Upsert daily weight / height / sugar for a date.
 * Also syncs weight into weight_logs and height into patients when provided.
 */
export async function upsertDailyMetricsAction(
  _prev: MetricsActionState,
  formData: FormData,
): Promise<MetricsActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Not signed in" };

  const loggedOnParsed = dateSchema.safeParse(
    String(formData.get("logged_on") ?? todayISO()),
  );
  if (!loggedOnParsed.success) return { error: "Invalid date" };
  const logged_on = loggedOnParsed.data;
  if (isFutureDate(logged_on)) return { error: FUTURE_LOG_DATE_MESSAGE };

  const weightUnit: WeightUnit = normalizeWeightUnit(
    String(formData.get("weight_unit") ?? DEFAULT_WEIGHT_UNIT),
  );
  const heightUnit: HeightUnit = normalizeHeightUnit(
    String(formData.get("height_unit") ?? DEFAULT_HEIGHT_UNIT),
  );

  const weightRaw = emptyToNull(
    formData.get("weight_value") ?? formData.get("weight_kg"),
  );
  let weight_kg: number | null = null;
  if (weightRaw != null) {
    const n = Number(weightRaw);
    if (!Number.isFinite(n) || n <= 0) return { error: "Enter a valid weight" };
    weight_kg = fromDisplayWeight(n, weightUnit);
    if (weight_kg > 500) return { error: "Weight out of range" };
  }

  const heightResolved = resolveHeightCm(heightUnit, formData);
  if (heightResolved.error) return { error: heightResolved.error };
  const height_cm = heightResolved.height_cm;

  const sugarRaw = emptyToNull(formData.get("sugar_mg_dl"));
  let sugar_mg_dl: number | null = null;
  if (sugarRaw != null) {
    const n = Number(sugarRaw);
    if (!Number.isFinite(n) || n <= 0) {
      return { error: "Enter a valid sugar reading (mg/dL)" };
    }
    if (n > 1000) return { error: "Sugar reading out of range" };
    sugar_mg_dl = Math.round(n * 10) / 10;
  }

  const notes = emptyToNull(formData.get("notes"));

  if (weight_kg == null && height_cm == null && sugar_mg_dl == null) {
    return { error: "Enter at least weight, height, or a sugar reading" };
  }

  // Prefer day height, else keep existing day height, else profile — for BMI.
  let profileHeight: number | null = null;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("patients")
      .select("height_cm")
      .eq("id", user.id)
      .maybeSingle();
    profileHeight = data?.height_cm != null ? Number(data.height_cm) : null;
  } else {
    const store = await readStore();
    profileHeight =
      store.patients.find((p) => p.id === user.id)?.height_cm ?? null;
  }

  const existing = await getDailyMetricForDate(logged_on);
  const effectiveWeight = weight_kg ?? existing?.weight_kg ?? null;
  const effectiveHeight =
    height_cm ?? existing?.height_cm ?? profileHeight ?? null;
  const bmi =
    effectiveWeight != null && effectiveHeight != null
      ? calcBmi(effectiveWeight, effectiveHeight)
      : null;

  const now = new Date().toISOString();
  const row: DailyMetric = {
    id: existing?.id ?? randomUUID(),
    user_id: user.id,
    logged_on,
    weight_kg: weight_kg ?? existing?.weight_kg ?? null,
    height_cm: height_cm ?? existing?.height_cm ?? null,
    sugar_mg_dl: sugar_mg_dl ?? existing?.sugar_mg_dl ?? null,
    // Allow clearing sugar if explicitly empty? For now merge: if sugarRaw was provided use it
    bmi,
    notes: notes ?? existing?.notes ?? null,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };

  // If sugar field was present in the form (even empty), respect clear.
  if (formData.has("sugar_mg_dl")) {
    row.sugar_mg_dl = sugar_mg_dl;
  }
  if (formData.has("notes")) {
    row.notes = notes;
  }
  // Recompute BMI after possible sugar-only updates still using effective weight/height
  row.bmi =
    row.weight_kg != null && (row.height_cm ?? profileHeight) != null
      ? calcBmi(row.weight_kg, (row.height_cm ?? profileHeight) as number)
      : null;

  if (
    row.weight_kg == null &&
    row.height_cm == null &&
    row.sugar_mg_dl == null
  ) {
    return { error: "Enter at least weight, height, or a sugar reading" };
  }

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { error } = await supabase.from("daily_metrics").upsert(
      {
        user_id: row.user_id,
        logged_on: row.logged_on,
        weight_kg: row.weight_kg,
        height_cm: row.height_cm,
        sugar_mg_dl: row.sugar_mg_dl,
        bmi: row.bmi,
        notes: row.notes,
        updated_at: row.updated_at,
      },
      { onConflict: "user_id,logged_on" },
    );
    if (error) return { error: error.message };

    if (row.weight_kg != null) {
      const { error: weightError } = await supabase.from("weight_logs").upsert(
        {
          user_id: user.id,
          logged_on,
          weight_kg: row.weight_kg,
        },
        { onConflict: "user_id,logged_on" },
      );
      if (weightError) return { error: weightError.message };
    }

    const profilePatch: Record<string, unknown> = {
      updated_at: now,
      weight_unit: weightUnit,
      height_unit: heightUnit,
    };
    if (height_cm != null) profilePatch.height_cm = height_cm;
    await supabase.from("patients").update(profilePatch).eq("id", user.id);
  } else {
    try {
      await updateStore((store) => {
        if (!store.daily_metrics) store.daily_metrics = [];
        const idx = store.daily_metrics.findIndex(
          (m) => m.user_id === user.id && m.logged_on === logged_on,
        );
        if (idx >= 0) {
          store.daily_metrics[idx] = { ...row, id: store.daily_metrics[idx].id };
        } else {
          store.daily_metrics.push(row);
        }

        if (row.weight_kg != null) {
          const w = store.weight_logs.find(
            (log) => log.user_id === user.id && log.logged_on === logged_on,
          );
          if (w) {
            w.weight_kg = row.weight_kg;
          } else {
            store.weight_logs.push({
              id: randomUUID(),
              user_id: user.id,
              logged_on,
              weight_kg: row.weight_kg,
              created_at: now,
            });
          }
        }

        const profile = store.patients.find((p) => p.id === user.id);
        if (profile) {
          profile.weight_unit = weightUnit;
          profile.height_unit = heightUnit;
          if (height_cm != null) profile.height_cm = height_cm;
          profile.updated_at = now;
        }
      });
    } catch (error) {
      if (error instanceof StoreWriteError) return { error: error.message };
      throw error;
    }
  }

  revalidatePath("/calendar");
  revalidatePath("/today");
  revalidatePath("/weight");
  revalidatePath("/history");
  revalidatePath("/profile");
  revalidatePath("/onboarding");
  return { success: "Metrics saved" };
}

export async function deleteDailyMetricAction(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase
      .from("daily_metrics")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
  } else {
    await updateStore((store) => {
      store.daily_metrics = (store.daily_metrics ?? []).filter(
        (m) => !(m.id === id && m.user_id === user.id),
      );
    });
  }

  revalidatePath("/calendar");
  revalidatePath("/today");
  revalidatePath("/history");
}
