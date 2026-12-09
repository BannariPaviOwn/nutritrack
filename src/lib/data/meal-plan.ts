"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUserIsAdmin, requireAdmin } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/current-user";
import { todayISO } from "@/lib/dates";
import { readStore, StoreWriteError, updateStore } from "@/lib/local/db";
import { WEEKDAY_KEYS, type WeekdayKey } from "@/lib/meal-plan/constants";
import { computeAssignmentEndDate } from "@/lib/meal-plan/duration";
import {
  buildDefaultMealTipChart,
  buildDefaultMealTipDays,
} from "@/lib/meal-plan/seed";
import { isSupabaseConfigured } from "@/lib/mode";
import { throwIfMissingRelation } from "@/lib/supabase/schema-error";
import { createClient } from "@/lib/supabase/server";
import type {
  MealPlanAssignment,
  MealTipChart,
  MealTipChartWithDays,
  MealTipDay,
} from "@/lib/types";

const weekdaySchema = z.enum(WEEKDAY_KEYS);

const dayInputSchema = z.object({
  day_of_week: weekdaySchema,
  breakfast: z.string().max(400),
  mid_meal: z.string().max(400).nullable(),
  lunch: z.string().max(400),
  dinner: z.string().max(400),
  drink_tip: z.string().max(200),
});

const chartInputSchema = z.object({
  title: z.string().min(1).max(120),
  early_morning_note: z.string().max(400).nullable(),
  breakfast_note: z.string().max(200).nullable(),
  lunch_note: z.string().max(200).nullable(),
  dinner_note: z.string().max(200).nullable(),
  legend_note: z.string().max(200).nullable(),
  is_default: z.boolean(),
  days: z.array(dayInputSchema).length(7),
});

export type MealPlanActionState = { error?: string; success?: string };

function emptyToNull(value: FormDataEntryValue | null): string | null {
  const s = String(value ?? "").trim();
  return s === "" ? null : s;
}

function sortDays(days: MealTipDay[]): MealTipDay[] {
  const order = new Map(WEEKDAY_KEYS.map((d, i) => [d, i]));
  return [...days].sort(
    (a, b) => (order.get(a.day_of_week) ?? 0) - (order.get(b.day_of_week) ?? 0),
  );
}

function withDays(
  chart: MealTipChart,
  days: MealTipDay[],
): MealTipChartWithDays {
  return {
    ...chart,
    days: sortDays(days.filter((d) => d.chart_id === chart.id)),
  };
}

function parseChartForm(formData: FormData) {
  const days = WEEKDAY_KEYS.map((day) => ({
    day_of_week: day,
    breakfast: String(formData.get(`day_${day}_breakfast`) ?? "").trim(),
    mid_meal: emptyToNull(formData.get(`day_${day}_mid_meal`)),
    lunch: String(formData.get(`day_${day}_lunch`) ?? "").trim(),
    dinner: String(formData.get(`day_${day}_dinner`) ?? "").trim(),
    drink_tip: String(formData.get(`day_${day}_drink_tip`) ?? "").trim(),
  }));

  return chartInputSchema.safeParse({
    title: String(formData.get("title") ?? "").trim() || "Weekly meal tip chart",
    early_morning_note: emptyToNull(formData.get("early_morning_note")),
    breakfast_note: emptyToNull(formData.get("breakfast_note")),
    lunch_note: emptyToNull(formData.get("lunch_note")),
    dinner_note: emptyToNull(formData.get("dinner_note")),
    legend_note: emptyToNull(formData.get("legend_note")),
    is_default: String(formData.get("is_default") ?? "") === "1",
    days,
  });
}

async function listChartsLocal(): Promise<MealTipChart[]> {
  const store = await readStore();
  return [...store.meal_tip_charts].sort((a, b) =>
    a.title.localeCompare(b.title),
  );
}

async function getChartLocal(chartId: string): Promise<MealTipChartWithDays | null> {
  const store = await readStore();
  const chart = store.meal_tip_charts.find((c) => c.id === chartId);
  if (!chart) return null;
  return withDays(chart, store.meal_tip_days);
}

async function getActiveAssignmentLocal(
  userId: string,
): Promise<MealPlanAssignment | null> {
  const store = await readStore();
  return (
    store.meal_plan_assignments.find(
      (a) => a.user_id === userId && a.is_active,
    ) ?? null
  );
}

async function resolvePatientChartIdLocal(userId: string): Promise<string | null> {
  const store = await readStore();
  const active = store.meal_plan_assignments.find(
    (a) => a.user_id === userId && a.is_active,
  );
  if (active) {
    const fromAssignment = store.meal_tip_charts.find(
      (c) => c.id === active.chart_id,
    );
    if (fromAssignment) return fromAssignment.id;
  }
  const profile = store.profiles.find((p) => p.id === userId);
  if (profile?.meal_tip_chart_id) {
    const assigned = store.meal_tip_charts.find(
      (c) => c.id === profile.meal_tip_chart_id,
    );
    if (assigned) return assigned.id;
  }
  const fallback = store.meal_tip_charts.find((c) => c.is_default);
  return fallback?.id ?? store.meal_tip_charts[0]?.id ?? null;
}

function adminRlsHint(message: string, code?: string): string {
  if (message.includes("is_app_admin") || code === "42501") {
    return "Admin write blocked by Supabase RLS. Insert your email into public.app_admins (see migrations 002–005).";
  }
  return message;
}

export async function listMealTipCharts(): Promise<MealTipChart[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("meal_tip_charts")
      .select("*")
      .order("title", { ascending: true });
    throwIfMissingRelation(error, "meal_tip_charts");
    if (error) throw new Error(error.message);
    return (data ?? []) as MealTipChart[];
  }

  return listChartsLocal();
}

export async function getMealTipChart(
  chartId: string,
): Promise<MealTipChartWithDays | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data: chart, error } = await supabase
      .from("meal_tip_charts")
      .select("*")
      .eq("id", chartId)
      .maybeSingle();
    throwIfMissingRelation(error, "meal_tip_charts");
    if (error) throw new Error(error.message);
    if (!chart) return null;

    const { data: days, error: daysError } = await supabase
      .from("meal_tip_days")
      .select("*")
      .eq("chart_id", chartId);
    throwIfMissingRelation(daysError, "meal_tip_days");
    if (daysError) throw new Error(daysError.message);

    return withDays(chart as MealTipChart, (days ?? []) as MealTipDay[]);
  }

  return getChartLocal(chartId);
}

/** Active assignment for a patient (own row or admin viewing). */
export async function getActiveMealPlanAssignment(
  userId: string,
): Promise<MealPlanAssignment | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("meal_plan_assignments")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .maybeSingle();
    throwIfMissingRelation(error, "meal_plan_assignments");
    if (error) throw new Error(error.message);
    return (data as MealPlanAssignment | null) ?? null;
  }

  return getActiveAssignmentLocal(userId);
}

async function resolvePatientChartIdSupabase(
  userId: string,
): Promise<string | null> {
  const supabase = await createClient();

  const { data: assignment } = await supabase
    .from("meal_plan_assignments")
    .select("chart_id")
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  let chartId =
    (assignment as { chart_id?: string } | null)?.chart_id ?? null;

  if (chartId) {
    const { data: assigned } = await supabase
      .from("meal_tip_charts")
      .select("id")
      .eq("id", chartId)
      .maybeSingle();
    if (assigned?.id) return assigned.id;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("meal_tip_chart_id")
    .eq("id", userId)
    .maybeSingle();

  chartId = (profile as { meal_tip_chart_id?: string | null } | null)
    ?.meal_tip_chart_id ?? null;

  if (chartId) {
    const { data: assigned } = await supabase
      .from("meal_tip_charts")
      .select("id")
      .eq("id", chartId)
      .maybeSingle();
    if (assigned?.id) return assigned.id;
  }

  const { data: defaultChart, error } = await supabase
    .from("meal_tip_charts")
    .select("id")
    .eq("is_default", true)
    .maybeSingle();
  throwIfMissingRelation(error, "meal_tip_charts");
  if (error) throw new Error(error.message);

  chartId = defaultChart?.id ?? null;
  if (!chartId) {
    const { data: anyChart } = await supabase
      .from("meal_tip_charts")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    chartId = anyChart?.id ?? null;
  }
  return chartId;
}

/** Chart for a patient (self or admin). Honors active assignment → profile → default. */
export async function getMealTipChartForUser(
  userId: string,
): Promise<MealTipChartWithDays | null> {
  const viewer = await getCurrentUser();
  if (!viewer) return null;
  if (viewer.id !== userId && !(await currentUserIsAdmin())) {
    return null;
  }

  if (isSupabaseConfigured()) {
    const chartId = await resolvePatientChartIdSupabase(userId);
    if (!chartId) return null;
    return getMealTipChart(chartId);
  }

  const chartId = await resolvePatientChartIdLocal(userId);
  if (!chartId) return null;
  return getChartLocal(chartId);
}

/** Chart assigned to the signed-in patient, or the default template. */
export async function getPatientMealTipChart(): Promise<MealTipChartWithDays | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  return getMealTipChartForUser(user.id);
}

export async function createMealTipChartAction(
  _prev: MealPlanActionState,
  formData: FormData,
): Promise<MealPlanActionState> {
  await requireAdmin();
  const parsed = parseChartForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid chart" };
  }

  const now = new Date().toISOString();
  const user = await getCurrentUser();
  const chartId = randomUUID();
  const input = parsed.data;

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      if (input.is_default) {
        await supabase
          .from("meal_tip_charts")
          .update({ is_default: false })
          .eq("is_default", true);
      }

      const { error } = await supabase.from("meal_tip_charts").insert({
        id: chartId,
        title: input.title,
        early_morning_note: input.early_morning_note,
        breakfast_note: input.breakfast_note,
        lunch_note: input.lunch_note,
        dinner_note: input.dinner_note,
        legend_note: input.legend_note,
        is_default: input.is_default,
        created_by: user?.id ?? null,
        created_at: now,
        updated_at: now,
      });
      if (error) {
        return {
          error:
            error.message.includes("is_app_admin") || error.code === "42501"
              ? "Admin write blocked by Supabase RLS. Insert your email into public.app_admins (see migration 002)."
              : error.message,
        };
      }

      const dayRows = input.days.map((d) => ({
        id: randomUUID(),
        chart_id: chartId,
        day_of_week: d.day_of_week,
        breakfast: d.breakfast,
        mid_meal: d.mid_meal,
        lunch: d.lunch,
        dinner: d.dinner,
        drink_tip: d.drink_tip,
        created_at: now,
        updated_at: now,
      }));
      const { error: daysError } = await supabase
        .from("meal_tip_days")
        .insert(dayRows);
      if (daysError) return { error: daysError.message };
    } else {
      await updateStore((store) => {
        if (input.is_default) {
          for (const c of store.meal_tip_charts) c.is_default = false;
        }
        store.meal_tip_charts.push({
          id: chartId,
          title: input.title,
          early_morning_note: input.early_morning_note,
          breakfast_note: input.breakfast_note,
          lunch_note: input.lunch_note,
          dinner_note: input.dinner_note,
          legend_note: input.legend_note,
          is_default: input.is_default,
          created_by: user?.id ?? null,
          created_at: now,
          updated_at: now,
        });
        for (const d of input.days) {
          store.meal_tip_days.push({
            id: randomUUID(),
            chart_id: chartId,
            day_of_week: d.day_of_week,
            breakfast: d.breakfast,
            mid_meal: d.mid_meal,
            lunch: d.lunch,
            dinner: d.dinner,
            drink_tip: d.drink_tip,
            created_at: now,
            updated_at: now,
          });
        }
      });
    }
  } catch (error) {
    if (error instanceof StoreWriteError) return { error: error.message };
    return {
      error: error instanceof Error ? error.message : "Could not create chart",
    };
  }

  revalidatePath("/meal-plan");
  revalidatePath("/admin/meal-plan");
  redirect(`/admin/meal-plan/${chartId}`);
}

export async function updateMealTipChartAction(
  _prev: MealPlanActionState,
  formData: FormData,
): Promise<MealPlanActionState> {
  await requireAdmin();
  const chartId = String(formData.get("chart_id") ?? "").trim();
  if (!chartId) return { error: "Missing chart id" };

  const parsed = parseChartForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid chart" };
  }

  const now = new Date().toISOString();
  const input = parsed.data;

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      if (input.is_default) {
        await supabase
          .from("meal_tip_charts")
          .update({ is_default: false })
          .neq("id", chartId)
          .eq("is_default", true);
      }

      const { error } = await supabase
        .from("meal_tip_charts")
        .update({
          title: input.title,
          early_morning_note: input.early_morning_note,
          breakfast_note: input.breakfast_note,
          lunch_note: input.lunch_note,
          dinner_note: input.dinner_note,
          legend_note: input.legend_note,
          is_default: input.is_default,
          updated_at: now,
        })
        .eq("id", chartId);
      if (error) {
        return {
          error:
            error.code === "42501"
              ? "Admin write blocked by Supabase RLS. Insert your email into public.app_admins (see migration 002)."
              : error.message,
        };
      }

      for (const d of input.days) {
        const { error: dayError } = await supabase
          .from("meal_tip_days")
          .update({
            breakfast: d.breakfast,
            mid_meal: d.mid_meal,
            lunch: d.lunch,
            dinner: d.dinner,
            drink_tip: d.drink_tip,
            updated_at: now,
          })
          .eq("chart_id", chartId)
          .eq("day_of_week", d.day_of_week);
        if (dayError) return { error: dayError.message };
      }
    } else {
      await updateStore((store) => {
        const chart = store.meal_tip_charts.find((c) => c.id === chartId);
        if (!chart) throw new Error("Chart not found");
        if (input.is_default) {
          for (const c of store.meal_tip_charts) {
            if (c.id !== chartId) c.is_default = false;
          }
        }
        chart.title = input.title;
        chart.early_morning_note = input.early_morning_note;
        chart.breakfast_note = input.breakfast_note;
        chart.lunch_note = input.lunch_note;
        chart.dinner_note = input.dinner_note;
        chart.legend_note = input.legend_note;
        chart.is_default = input.is_default;
        chart.updated_at = now;

        for (const d of input.days) {
          const row = store.meal_tip_days.find(
            (x) => x.chart_id === chartId && x.day_of_week === d.day_of_week,
          );
          if (row) {
            row.breakfast = d.breakfast;
            row.mid_meal = d.mid_meal;
            row.lunch = d.lunch;
            row.dinner = d.dinner;
            row.drink_tip = d.drink_tip;
            row.updated_at = now;
          } else {
            store.meal_tip_days.push({
              id: randomUUID(),
              chart_id: chartId,
              day_of_week: d.day_of_week,
              breakfast: d.breakfast,
              mid_meal: d.mid_meal,
              lunch: d.lunch,
              dinner: d.dinner,
              drink_tip: d.drink_tip,
              created_at: now,
              updated_at: now,
            });
          }
        }
      });
    }
  } catch (error) {
    if (error instanceof StoreWriteError) return { error: error.message };
    return {
      error: error instanceof Error ? error.message : "Could not save chart",
    };
  }

  revalidatePath("/meal-plan");
  revalidatePath("/admin/meal-plan");
  revalidatePath(`/admin/meal-plan/${chartId}`);
  return { success: "Chart saved" };
}

export async function deleteMealTipChartAction(
  _prev: MealPlanActionState,
  formData: FormData,
): Promise<MealPlanActionState> {
  await requireAdmin();
  const chartId = String(formData.get("chart_id") ?? "").trim();
  if (!chartId) return { error: "Missing chart id" };

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: chart } = await supabase
        .from("meal_tip_charts")
        .select("is_default")
        .eq("id", chartId)
        .maybeSingle();
      if (chart?.is_default) {
        return { error: "Set another chart as default before deleting this one." };
      }
      const { error } = await supabase
        .from("meal_tip_charts")
        .delete()
        .eq("id", chartId);
      if (error) {
        return {
          error:
            error.code === "42501"
              ? "Admin write blocked by Supabase RLS. Insert your email into public.app_admins."
              : error.message,
        };
      }
    } else {
      await updateStore((store) => {
        const chart = store.meal_tip_charts.find((c) => c.id === chartId);
        if (!chart) throw new Error("Chart not found");
        if (chart.is_default) {
          throw new Error(
            "Set another chart as default before deleting this one.",
          );
        }
        store.meal_tip_charts = store.meal_tip_charts.filter(
          (c) => c.id !== chartId,
        );
        store.meal_tip_days = store.meal_tip_days.filter(
          (d) => d.chart_id !== chartId,
        );
        for (const p of store.profiles) {
          if (p.meal_tip_chart_id === chartId) p.meal_tip_chart_id = null;
        }
        store.meal_plan_assignments = store.meal_plan_assignments.filter(
          (a) => a.chart_id !== chartId,
        );
      });
    }
  } catch (error) {
    if (error instanceof StoreWriteError) return { error: error.message };
    return {
      error: error instanceof Error ? error.message : "Could not delete chart",
    };
  }

  revalidatePath("/meal-plan");
  revalidatePath("/admin/meal-plan");
  return { success: "Chart deleted" };
}

const assignSchema = z.object({
  user_id: z.string().uuid(),
  chart_id: z.string().uuid().nullable(),
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD"),
  duration_value: z.coerce.number().int().positive().max(999),
  duration_unit: z.enum(["day", "month", "year"]),
});

/**
 * Assign a chart to a patient with a follow window (start + duration → end_date).
 * Ends any previous active assignment. Empty chart_id clears the assignment
 * (patient falls back to the default chart).
 */
export async function assignMealTipChartAction(
  _prev: MealPlanActionState,
  formData: FormData,
): Promise<MealPlanActionState> {
  await requireAdmin();
  const chartIdRaw = String(formData.get("chart_id") ?? "").trim();
  const clearAssignment = chartIdRaw === "";

  const parsed = assignSchema.safeParse({
    user_id: String(formData.get("user_id") ?? "").trim(),
    chart_id: clearAssignment ? null : chartIdRaw,
    start_date:
      String(formData.get("start_date") ?? "").trim() || todayISO(),
    duration_value: String(formData.get("duration_value") ?? "1").trim() || "1",
    duration_unit:
      String(formData.get("duration_unit") ?? "month").trim() || "month",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid assignment" };
  }

  const { user_id: userId, chart_id: chartId } = parsed.data;
  const admin = await getCurrentUser();
  const now = new Date().toISOString();

  try {
    if (clearAssignment) {
      if (isSupabaseConfigured()) {
        const supabase = await createClient();
        const { error } = await supabase
          .from("meal_plan_assignments")
          .update({ is_active: false })
          .eq("user_id", userId)
          .eq("is_active", true);
        if (error) return { error: adminRlsHint(error.message, error.code) };
      } else {
        await updateStore((store) => {
          const profile = store.profiles.find((p) => p.id === userId);
          if (!profile) throw new Error("Patient not found");
          for (const a of store.meal_plan_assignments) {
            if (a.user_id === userId && a.is_active) a.is_active = false;
          }
          profile.meal_tip_chart_id = null;
          profile.updated_at = now;
        });
      }

      revalidatePath("/meal-plan");
      revalidatePath(`/admin/${userId}`);
      revalidatePath("/admin/meal-plan");
      return { success: "Assignment cleared — patient will see the default chart" };
    }

    const startDate = parsed.data.start_date;
    const durationValue = parsed.data.duration_value;
    const durationUnit = parsed.data.duration_unit;
    const endDate = computeAssignmentEndDate(
      startDate,
      durationValue,
      durationUnit,
    );
    const assignmentId = randomUUID();

    if (isSupabaseConfigured()) {
      const supabase = await createClient();

      const { error: deactivateError } = await supabase
        .from("meal_plan_assignments")
        .update({ is_active: false })
        .eq("user_id", userId)
        .eq("is_active", true);
      if (deactivateError) {
        return {
          error: adminRlsHint(deactivateError.message, deactivateError.code),
        };
      }

      const { error } = await supabase.from("meal_plan_assignments").insert({
        id: assignmentId,
        user_id: userId,
        chart_id: chartId,
        start_date: startDate,
        duration_value: durationValue,
        duration_unit: durationUnit,
        end_date: endDate,
        assigned_by: admin?.id ?? null,
        assigned_at: now,
        is_active: true,
      });
      if (error) return { error: adminRlsHint(error.message, error.code) };
    } else {
      await updateStore((store) => {
        const profile = store.profiles.find((p) => p.id === userId);
        if (!profile) throw new Error("Patient not found");
        if (!store.meal_tip_charts.some((c) => c.id === chartId)) {
          throw new Error("Chart not found");
        }
        for (const a of store.meal_plan_assignments) {
          if (a.user_id === userId && a.is_active) a.is_active = false;
        }
        store.meal_plan_assignments.push({
          id: assignmentId,
          user_id: userId,
          chart_id: chartId!,
          start_date: startDate,
          duration_value: durationValue,
          duration_unit: durationUnit,
          end_date: endDate,
          assigned_by: admin?.id ?? null,
          assigned_at: now,
          is_active: true,
        });
        profile.meal_tip_chart_id = chartId;
        profile.updated_at = now;
      });
    }
  } catch (error) {
    if (error instanceof StoreWriteError) return { error: error.message };
    return {
      error: error instanceof Error ? error.message : "Could not assign chart",
    };
  }

  revalidatePath("/meal-plan");
  revalidatePath(`/admin/${userId}`);
  revalidatePath("/admin/meal-plan");
  return { success: "Meal plan assigned with follow period" };
}

/** Blank chart draft for the admin "new" form (seed notes prefilled). */
export async function getNewChartDraft(): Promise<MealTipChartWithDays> {
  await requireAdmin();
  const seed = buildDefaultMealTipChart();
  const days = buildDefaultMealTipDays("draft").map((d) => ({
    ...d,
    id: `draft-${d.day_of_week}`,
  }));
  return {
    ...seed,
    id: "new",
    is_default: false,
    title: "New weekly meal tip chart",
    days,
  };
}

export type { WeekdayKey };
