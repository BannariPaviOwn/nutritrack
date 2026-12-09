"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/current-user";
import { readStore, StoreWriteError, updateStore } from "@/lib/local/db";
import {
  MEAL_MENU_CATEGORIES,
  type MealMenuCategory,
} from "@/lib/meal-plan/menu-constants";
import { buildDefaultMealMenuItems } from "@/lib/meal-plan/menu-seed";
import { isSupabaseConfigured } from "@/lib/mode";
import { throwIfMissingRelation } from "@/lib/supabase/schema-error";
import { createClient } from "@/lib/supabase/server";
import type { MealMenuItem } from "@/lib/types";

const categorySchema = z.enum(MEAL_MENU_CATEGORIES);

const optionalText = z
  .string()
  .max(8000)
  .transform((v) => {
    const t = v.trim();
    return t.length ? t : null;
  });

const itemInputSchema = z.object({
  label: z.string().min(1).max(200),
  category: categorySchema,
  sort_order: z.number().int().min(0).max(99999),
  description: optionalText,
  ingredients: optionalText,
  instructions: optionalText,
  prep_minutes: z
    .union([z.number().int().min(0).max(24 * 60), z.null()])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
});

function parsePrepMinutes(raw: FormDataEntryValue | null): number | null {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const n = Number(text);
  if (!Number.isFinite(n)) return null;
  return Math.floor(n);
}

function parseItemForm(formData: FormData) {
  return itemInputSchema.safeParse({
    label: String(formData.get("label") ?? "").trim(),
    category: String(formData.get("category") ?? "any").trim() || "any",
    sort_order: Number(formData.get("sort_order") ?? 0) || 0,
    description: String(formData.get("description") ?? ""),
    ingredients: String(formData.get("ingredients") ?? ""),
    instructions: String(formData.get("instructions") ?? ""),
    prep_minutes: parsePrepMinutes(formData.get("prep_minutes")),
  });
}

export type MealMenuActionState = { error?: string; success?: string };

function sortMenuItems(items: MealMenuItem[]): MealMenuItem[] {
  return [...items].sort((a, b) => {
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    return a.label.localeCompare(b.label);
  });
}

function asMenuItem(row: MealMenuItem): MealMenuItem {
  return {
    id: row.id,
    label: row.label,
    category: row.category,
    sort_order: row.sort_order,
    description: row.description ?? null,
    ingredients: row.ingredients ?? null,
    instructions: row.instructions ?? null,
    prep_minutes:
      typeof row.prep_minutes === "number" && Number.isFinite(row.prep_minutes)
        ? row.prep_minutes
        : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function adminRlsHint(message: string, code?: string): string {
  if (message.includes("is_app_admin") || code === "42501") {
    return "Admin write blocked by Supabase RLS. Insert your email into public.app_admins (see migration 002).";
  }
  return message;
}

export async function listMealMenuItems(): Promise<MealMenuItem[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("meal_menu_items")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("label", { ascending: true });
    throwIfMissingRelation(error, "meal_menu_items");
    if (error) throw new Error(error.message);
    const rows = ((data ?? []) as MealMenuItem[]).map(asMenuItem);
    if (rows.length === 0) {
      // Table empty — return seed for editor UX; persist happens via migration.
      return buildDefaultMealMenuItems();
    }
    return sortMenuItems(rows);
  }

  const store = await readStore();
  return sortMenuItems(store.meal_menu_items.map(asMenuItem));
}

export async function createMealMenuItemAction(
  _prev: MealMenuActionState,
  formData: FormData,
): Promise<MealMenuActionState> {
  await requireAdmin();

  const parsed = parseItemForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid item" };
  }

  const now = new Date().toISOString();
  const id = randomUUID();
  const input = parsed.data;

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { error } = await supabase.from("meal_menu_items").insert({
        id,
        label: input.label,
        category: input.category,
        sort_order: input.sort_order,
        description: input.description,
        ingredients: input.ingredients,
        instructions: input.instructions,
        prep_minutes: input.prep_minutes,
        created_at: now,
        updated_at: now,
      });
      if (error) return { error: adminRlsHint(error.message, error.code) };
    } else {
      await updateStore((store) => {
        store.meal_menu_items.push({
          id,
          label: input.label,
          category: input.category,
          sort_order: input.sort_order,
          description: input.description,
          ingredients: input.ingredients,
          instructions: input.instructions,
          prep_minutes: input.prep_minutes,
          created_at: now,
          updated_at: now,
        });
      });
    }
  } catch (error) {
    if (error instanceof StoreWriteError) return { error: error.message };
    return {
      error: error instanceof Error ? error.message : "Could not add item",
    };
  }

  revalidatePath("/admin/meal-plan", "layout");
  revalidatePath("/meal-plan");
  return { success: "Menu item added" };
}

export async function updateMealMenuItemAction(
  _prev: MealMenuActionState,
  formData: FormData,
): Promise<MealMenuActionState> {
  await requireAdmin();
  const id = String(formData.get("item_id") ?? "").trim();
  if (!id) return { error: "Missing item id" };

  const parsed = parseItemForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid item" };
  }

  const now = new Date().toISOString();
  const input = parsed.data;

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { error } = await supabase
        .from("meal_menu_items")
        .update({
          label: input.label,
          category: input.category,
          sort_order: input.sort_order,
          description: input.description,
          ingredients: input.ingredients,
          instructions: input.instructions,
          prep_minutes: input.prep_minutes,
          updated_at: now,
        })
        .eq("id", id);
      if (error) return { error: adminRlsHint(error.message, error.code) };
    } else {
      await updateStore((store) => {
        const row = store.meal_menu_items.find((m) => m.id === id);
        if (!row) throw new Error("Menu item not found");
        row.label = input.label;
        row.category = input.category;
        row.sort_order = input.sort_order;
        row.description = input.description;
        row.ingredients = input.ingredients;
        row.instructions = input.instructions;
        row.prep_minutes = input.prep_minutes;
        row.updated_at = now;
      });
    }
  } catch (error) {
    if (error instanceof StoreWriteError) return { error: error.message };
    return {
      error: error instanceof Error ? error.message : "Could not update item",
    };
  }

  revalidatePath("/admin/meal-plan", "layout");
  revalidatePath("/meal-plan");
  return { success: "Menu item updated" };
}

export async function deleteMealMenuItemAction(
  _prev: MealMenuActionState,
  formData: FormData,
): Promise<MealMenuActionState> {
  await requireAdmin();
  const id = String(formData.get("item_id") ?? "").trim();
  if (!id) return { error: "Missing item id" };

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { error } = await supabase
        .from("meal_menu_items")
        .delete()
        .eq("id", id);
      if (error) return { error: adminRlsHint(error.message, error.code) };
    } else {
      await updateStore((store) => {
        const before = store.meal_menu_items.length;
        store.meal_menu_items = store.meal_menu_items.filter((m) => m.id !== id);
        if (store.meal_menu_items.length === before) {
          throw new Error("Menu item not found");
        }
      });
    }
  } catch (error) {
    if (error instanceof StoreWriteError) return { error: error.message };
    return {
      error: error instanceof Error ? error.message : "Could not delete item",
    };
  }

  revalidatePath("/admin/meal-plan", "layout");
  revalidatePath("/meal-plan");
  return { success: "Menu item deleted" };
}

export type { MealMenuCategory };
