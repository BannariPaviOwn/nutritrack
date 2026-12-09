-- Milestone 1 additions: food preferences on profiles + daily_metrics (weight/height/sugar/BMI)
-- Safe to run after the base supabase/schema.sql (idempotent where practical).

-- ---------------------------------------------------------------------------
-- Profiles: food preferences for nutrition onboarding
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists food_likes text;

alter table public.profiles
  add column if not exists food_dislikes text;

-- ---------------------------------------------------------------------------
-- Daily metrics: one row per user per day for weight, height, sugar, BMI
-- BMI is stored at write time (weight_kg / (height_m^2)); clients may also recompute.
-- ---------------------------------------------------------------------------
create table if not exists public.daily_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  weight_kg numeric(5, 1),
  height_cm numeric(5, 1),
  sugar_mg_dl numeric(6, 1),
  bmi numeric(4, 1),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, logged_on),
  constraint daily_metrics_weight_positive
    check (weight_kg is null or weight_kg > 0),
  constraint daily_metrics_height_range
    check (height_cm is null or (height_cm > 0 and height_cm <= 300)),
  constraint daily_metrics_sugar_positive
    check (sugar_mg_dl is null or sugar_mg_dl > 0),
  constraint daily_metrics_has_value
    check (
      weight_kg is not null
      or height_cm is not null
      or sugar_mg_dl is not null
    )
);

create index if not exists daily_metrics_user_logged_on_idx
  on public.daily_metrics (user_id, logged_on desc);

alter table public.daily_metrics enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'daily_metrics'
      and policyname = 'daily_metrics_select_own'
  ) then
    create policy "daily_metrics_select_own"
      on public.daily_metrics for select
      using (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'daily_metrics'
      and policyname = 'daily_metrics_insert_own'
  ) then
    create policy "daily_metrics_insert_own"
      on public.daily_metrics for insert
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'daily_metrics'
      and policyname = 'daily_metrics_update_own'
  ) then
    create policy "daily_metrics_update_own"
      on public.daily_metrics for update
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'daily_metrics'
      and policyname = 'daily_metrics_delete_own'
  ) then
    create policy "daily_metrics_delete_own"
      on public.daily_metrics for delete
      using (auth.uid() = user_id);
  end if;
end $$;
