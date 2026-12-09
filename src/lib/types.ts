export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type Gender = "male" | "female";

export type HeightUnit = "cm" | "ft";
export type WeightUnit = "kg" | "lb";

export type WeekdayKey =
  | "mon"
  | "tue"
  | "wed"
  | "thu"
  | "fri"
  | "sat"
  | "sun";

/** Coach/admin weekly meal tip chart (shared template). */
export type MealTipChart = {
  id: string;
  title: string;
  early_morning_note: string | null;
  breakfast_note: string | null;
  lunch_note: string | null;
  dinner_note: string | null;
  legend_note: string | null;
  is_default: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

/** One weekday row inside a meal tip chart. */
export type MealTipDay = {
  id: string;
  chart_id: string;
  day_of_week: WeekdayKey;
  breakfast: string;
  mid_meal: string | null;
  lunch: string;
  dinner: string;
  drink_tip: string;
  created_at: string;
  updated_at: string;
};

export type MealTipChartWithDays = MealTipChart & {
  days: MealTipDay[];
};

/** How long a patient should follow an assigned meal tip chart. */
export type MealPlanDurationUnit = "day" | "month" | "year";

/** One assignment of a meal tip chart to a patient (history + active window). */
export type MealPlanAssignment = {
  id: string;
  user_id: string;
  chart_id: string;
  start_date: string;
  duration_value: number;
  duration_unit: MealPlanDurationUnit;
  end_date: string;
  assigned_by: string | null;
  assigned_at: string;
  is_active: boolean;
};

/** Reusable dish/tip in the admin menu catalog (drag onto chart slots). */
export type MealMenuCategory =
  | "breakfast"
  | "lunch"
  | "dinner"
  | "mid_meal"
  | "drink"
  | "note"
  | "any";

export type MealMenuItem = {
  id: string;
  label: string;
  category: MealMenuCategory;
  sort_order: number;
  /** Short dish summary shown in the recipe panel. */
  description: string | null;
  /** Ingredient list (plain text / line-separated). */
  ingredients: string | null;
  /** How to cook — step-by-step plain text. */
  instructions: string | null;
  /** Optional prep/cook time estimate in minutes. */
  prep_minutes: number | null;
  created_at: string;
  updated_at: string;
};

/**
 * Clinic patient profile (maps to public.patients / local store.patients).
 * Auth.users holds login credentials; doctors live in Auth + app_admins only.
 */
export type Profile = {
  id: string;
  email: string;
  name: string;
  gender: Gender | null;
  /** Patient phone (India-friendly; optional country code). */
  phone: string | null;
  /** Canonical height in centimeters (always stored as cm). */
  height_cm: number | null;
  /** Display preference for height forms and labels. */
  height_unit: HeightUnit;
  /** Canonical starting weight in kilograms. */
  starting_weight_kg: number | null;
  /** Canonical target weight in kilograms. */
  target_weight_kg: number | null;
  /** Display preference for weight forms and labels. */
  weight_unit: WeightUnit;
  daily_calorie_goal: number | null;
  /** Preferred foods / likes collected at onboarding (free text). */
  food_likes: string | null;
  /** Foods to avoid / dislikes (optional free text). */
  food_dislikes: string | null;
  /** Naturopathy / clinic concern keys (e.g. sugar, bp). */
  health_concerns: string[];
  /** Whether patient had a fracture or operation before. */
  prior_fracture_or_surgery: boolean | null;
  /** Details when prior_fracture_or_surgery is true. */
  prior_surgery_notes: string | null;
  /** Extra intake notes for the clinic. */
  intake_comments: string | null;
  /** Assigned meal tip chart; null → use the default chart. */
  meal_tip_chart_id: string | null;
  created_at: string;
  updated_at: string;
};

/** Alias for Profile — patient roster / intake source of truth. */
export type Patient = Profile;

/** Daily body metrics: weight, height snapshot, sugar, stored BMI. */
export type DailyMetric = {
  id: string;
  user_id: string;
  logged_on: string;
  weight_kg: number | null;
  height_cm: number | null;
  /** Blood sugar in mg/dL. */
  sugar_mg_dl: number | null;
  /** BMI computed from that day's weight + height (or profile height). */
  bmi: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type WeightLog = {
  id: string;
  user_id: string;
  logged_on: string;
  weight_kg: number;
  created_at: string;
};

/** Body circumference measurements in inches (one set per user per day). */
export type BodyLog = {
  id: string;
  user_id: string;
  logged_on: string;
  waist_in: number;
  hip_in: number;
  /** Required on new logs; may be null for older rows. */
  thigh_in: number | null;
  created_at: string;
};

/** Daily walking/running step count (one per user per day). */
export type StepLog = {
  id: string;
  user_id: string;
  logged_on: string;
  steps: number;
  created_at: string;
};

export type FoodLog = {
  id: string;
  user_id: string;
  logged_on: string;
  meal_type: MealType;
  food_name: string;
  calories: number | null;
  notes: string | null;
  /** Relative app URL or absolute Supabase storage URL; optional. */
  photo_url: string | null;
  created_at: string;
};

export type LocalUser = {
  id: string;
  email: string;
  name: string;
  /** Null for passwordless local patients (email-only sign-in). */
  password_hash: string | null;
  created_at: string;
};

export type LocalStore = {
  users: LocalUser[];
  /** Patient clinic profiles (not admins/doctors). Legacy JSON used `profiles`. */
  patients: Profile[];
  weight_logs: WeightLog[];
  food_logs: FoodLog[];
  body_logs: BodyLog[];
  step_logs: StepLog[];
  daily_metrics: DailyMetric[];
  meal_tip_charts: MealTipChart[];
  meal_tip_days: MealTipDay[];
  meal_menu_items: MealMenuItem[];
  meal_plan_assignments: MealPlanAssignment[];
};

export type SessionUser = {
  id: string;
  email: string;
  name: string;
};

