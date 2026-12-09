-- NutriTrack schema for Supabase (Postgres + Auth + RLS)
-- Run in the Supabase SQL editor after creating a project.

-- Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null,
  gender text check (gender is null or gender in ('male', 'female')),
  height_cm numeric(5, 1),
  height_unit text not null default 'cm' check (height_unit in ('cm', 'ft')),
  starting_weight_kg numeric(5, 1),
  target_weight_kg numeric(5, 1),
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  daily_calorie_goal integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Existing projects: add gender / unit prefs if missing
alter table public.profiles
  add column if not exists gender text;

alter table public.profiles
  add column if not exists height_unit text;

alter table public.profiles
  add column if not exists weight_unit text;

update public.profiles set height_unit = 'cm' where height_unit is null;
update public.profiles set weight_unit = 'kg' where weight_unit is null;

alter table public.profiles
  alter column height_unit set default 'cm';

alter table public.profiles
  alter column weight_unit set default 'kg';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_gender_check'
  ) then
    alter table public.profiles
      add constraint profiles_gender_check
      check (gender is null or gender in ('male', 'female'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_height_unit_check'
  ) then
    alter table public.profiles
      add constraint profiles_height_unit_check
      check (height_unit in ('cm', 'ft'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_weight_unit_check'
  ) then
    alter table public.profiles
      add constraint profiles_weight_unit_check
      check (weight_unit in ('kg', 'lb'));
  end if;
end $$;

create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  weight_kg numeric(5, 1) not null,
  created_at timestamptz not null default now(),
  unique (user_id, logged_on)
);

create table if not exists public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  food_name text not null,
  calories integer,
  notes text,
  photo_url text,
  created_at timestamptz not null default now()
);

-- Existing projects: add meal photo column if missing
alter table public.food_logs
  add column if not exists photo_url text;

-- Body circumference measurements (inches); one set per user per day
-- thigh_in is required for new installs. Existing DBs: backfill then
--   alter table public.body_logs alter column thigh_in set not null;
create table if not exists public.body_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  waist_in numeric(5, 1) not null,
  hip_in numeric(5, 1) not null,
  thigh_in numeric(5, 1) not null,
  created_at timestamptz not null default now(),
  unique (user_id, logged_on)
);

create table if not exists public.step_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_on date not null,
  steps integer not null check (steps >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, logged_on)
);

create index if not exists weight_logs_user_logged_on_idx
  on public.weight_logs (user_id, logged_on desc);

create index if not exists food_logs_user_logged_on_idx
  on public.food_logs (user_id, logged_on desc);

create index if not exists body_logs_user_logged_on_idx
  on public.body_logs (user_id, logged_on desc);

create index if not exists step_logs_user_logged_on_idx
  on public.step_logs (user_id, logged_on desc);

alter table public.profiles enable row level security;
alter table public.weight_logs enable row level security;
alter table public.food_logs enable row level security;
alter table public.body_logs enable row level security;
alter table public.step_logs enable row level security;

-- Profiles policies
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Weight logs policies
create policy "weight_logs_select_own"
  on public.weight_logs for select
  using (auth.uid() = user_id);

create policy "weight_logs_insert_own"
  on public.weight_logs for insert
  with check (auth.uid() = user_id);

create policy "weight_logs_update_own"
  on public.weight_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "weight_logs_delete_own"
  on public.weight_logs for delete
  using (auth.uid() = user_id);

-- Food logs policies
create policy "food_logs_select_own"
  on public.food_logs for select
  using (auth.uid() = user_id);

create policy "food_logs_insert_own"
  on public.food_logs for insert
  with check (auth.uid() = user_id);

create policy "food_logs_update_own"
  on public.food_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "food_logs_delete_own"
  on public.food_logs for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Meal photos (Supabase Storage bucket: meal-photos)
-- Create the bucket in Dashboard → Storage (public read) or run:
--
--   insert into storage.buckets (id, name, public)
--   values ('meal-photos', 'meal-photos', true)
--   on conflict (id) do nothing;
--
-- Object paths: `{user_id}/{uuid}.{ext}`
-- ---------------------------------------------------------------------------
create policy "meal_photos_select_own"
  on storage.objects for select
  using (
    bucket_id = 'meal-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "meal_photos_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'meal-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "meal_photos_update_own"
  on storage.objects for update
  using (
    bucket_id = 'meal-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'meal-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "meal_photos_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'meal-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Body logs policies
create policy "body_logs_select_own"
  on public.body_logs for select
  using (auth.uid() = user_id);

create policy "body_logs_insert_own"
  on public.body_logs for insert
  with check (auth.uid() = user_id);

create policy "body_logs_update_own"
  on public.body_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "body_logs_delete_own"
  on public.body_logs for delete
  using (auth.uid() = user_id);

-- Step logs policies
create policy "step_logs_select_own"
  on public.step_logs for select
  using (auth.uid() = user_id);

create policy "step_logs_insert_own"
  on public.step_logs for insert
  with check (auth.uid() = user_id);

create policy "step_logs_update_own"
  on public.step_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "step_logs_delete_own"
  on public.step_logs for delete
  using (auth.uid() = user_id);

-- Auto-create slim profile (+ patients row for non-admins) on signup.
-- Full definition also refreshed in migrations/008_patients_table.sql once
-- public.patients and public.app_admins exist.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text;
  gender_val text;
begin
  display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(new.email, '@', 1)
  );
  gender_val := case
    when new.raw_user_meta_data->>'gender' in ('male', 'female')
      then new.raw_user_meta_data->>'gender'
    else null
  end;

  insert into public.profiles (id, email, name, gender)
  values (new.id, new.email, display_name, gender_val);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Milestone 1: food preferences + daily metrics (weight / height / sugar / BMI)
-- Also available as supabase/migrations/001_daily_metrics_and_food_prefs.sql
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists food_likes text;

alter table public.profiles
  add column if not exists food_dislikes text;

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

-- ---------------------------------------------------------------------------
-- Milestone 2: weekly meal tip charts (also migrations/002_meal_tip_charts.sql)
-- ---------------------------------------------------------------------------
-- Weekly meal tip charts: coach/admin templates patients can view
-- Safe to run after base schema.sql (idempotent where practical).

-- ---------------------------------------------------------------------------
-- App admins (email list for RLS write access; keep in sync with ADMIN_EMAILS)
-- ---------------------------------------------------------------------------
create table if not exists public.app_admins (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'app_admins'
      and policyname = 'app_admins_select_authenticated'
  ) then
    create policy "app_admins_select_authenticated"
      on public.app_admins for select
      to authenticated
      using (true);
  end if;
end $$;

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Charts + per-day rows
-- ---------------------------------------------------------------------------
create table if not exists public.meal_tip_charts (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Weekly meal tip chart',
  early_morning_note text,
  breakfast_note text,
  lunch_note text,
  dinner_note text,
  legend_note text,
  is_default boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists meal_tip_charts_one_default_idx
  on public.meal_tip_charts (is_default)
  where is_default = true;

create table if not exists public.meal_tip_days (
  id uuid primary key default gen_random_uuid(),
  chart_id uuid not null references public.meal_tip_charts (id) on delete cascade,
  day_of_week text not null
    check (day_of_week in ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')),
  breakfast text not null default '',
  mid_meal text,
  lunch text not null default '',
  dinner text not null default '',
  drink_tip text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (chart_id, day_of_week)
);

create index if not exists meal_tip_days_chart_id_idx
  on public.meal_tip_days (chart_id);

-- Optional assignment: which chart a patient should see (else default)
alter table public.profiles
  add column if not exists meal_tip_chart_id uuid
    references public.meal_tip_charts (id) on delete set null;

alter table public.meal_tip_charts enable row level security;
alter table public.meal_tip_days enable row level security;

do $$
begin
  -- Charts: any signed-in user can read (coach tips for patients)
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_tip_charts'
      and policyname = 'meal_tip_charts_select_authenticated'
  ) then
    create policy "meal_tip_charts_select_authenticated"
      on public.meal_tip_charts for select
      to authenticated
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_tip_charts'
      and policyname = 'meal_tip_charts_insert_admin'
  ) then
    create policy "meal_tip_charts_insert_admin"
      on public.meal_tip_charts for insert
      to authenticated
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_tip_charts'
      and policyname = 'meal_tip_charts_update_admin'
  ) then
    create policy "meal_tip_charts_update_admin"
      on public.meal_tip_charts for update
      to authenticated
      using (public.is_app_admin())
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_tip_charts'
      and policyname = 'meal_tip_charts_delete_admin'
  ) then
    create policy "meal_tip_charts_delete_admin"
      on public.meal_tip_charts for delete
      to authenticated
      using (public.is_app_admin());
  end if;

  -- Days
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_tip_days'
      and policyname = 'meal_tip_days_select_authenticated'
  ) then
    create policy "meal_tip_days_select_authenticated"
      on public.meal_tip_days for select
      to authenticated
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_tip_days'
      and policyname = 'meal_tip_days_insert_admin'
  ) then
    create policy "meal_tip_days_insert_admin"
      on public.meal_tip_days for insert
      to authenticated
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_tip_days'
      and policyname = 'meal_tip_days_update_admin'
  ) then
    create policy "meal_tip_days_update_admin"
      on public.meal_tip_days for update
      to authenticated
      using (public.is_app_admin())
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_tip_days'
      and policyname = 'meal_tip_days_delete_admin'
  ) then
    create policy "meal_tip_days_delete_admin"
      on public.meal_tip_days for delete
      to authenticated
      using (public.is_app_admin());
  end if;
end $$;

-- Admins may assign a chart to any patient profile (still need service role
-- for cross-user profile updates; patients can only update their own row).
-- Assignment from admin UI in Supabase mode is limited unless service role
-- is added later; default chart still works for all patients.

-- ---------------------------------------------------------------------------
-- Seed: handwritten default weekly plan
-- ---------------------------------------------------------------------------
insert into public.meal_tip_charts (
  id,
  title,
  early_morning_note,
  breakfast_note,
  lunch_note,
  dinner_note,
  legend_note,
  is_default
)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Weekly meal tip chart',
  'Early morning drink — Fenugreek, lady''s finger, chia seeds',
  '+ 1 boiled egg',
  '+ 1 boiled egg + BTM',
  '+ 2 Nos',
  'BTM — Buttermilk',
  true
)
on conflict (id) do nothing;

insert into public.meal_tip_days (
  id, chart_id, day_of_week, breakfast, mid_meal, lunch, dinner, drink_tip
)
values
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'mon',
    'Greengram dosa + Groundnut Chutney',
    'Soup: Beans, Corn, Broccoli',
    'Ragi Kali + Keerai Curry / Chicken Curry',
    'Barley Kanji & Veggies',
    'Amla + mint'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'tue',
    'Channa salad',
    'Soup: Horsegram, Yellow Pumpkin',
    'Karuppukavuni rice Kanji + Curry leaf Thuvayal',
    'Millet dosa + chow chow chutney',
    'Cinnamon'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'wed',
    'Wheat upma with veggies',
    'Soup: Tomato, Moringa & pulses',
    'Millet rice + Bottle gourd kootu / poriyal',
    'Chapathi + Capsicum curry / Rajma curry',
    'Fennel'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'thu',
    'Millet semiya with Paneer / veggies',
    null,
    'Sambar rice & veggies',
    'Ragi roti + coconut chutney',
    'Orange Peel'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'fri',
    'Green peas salad',
    null,
    'Kambu Kali + fish curry',
    'Red rice Puttu + Veg stew / coconut milk',
    'Bay leaf clove'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'sat',
    'Millet Idly + veg chutney / sambar',
    null,
    'Millet rice + Horsegram chutney',
    'Adai dosa + Onion chutney',
    'Cumin'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'sun',
    'Millet Paniyaram + Guava leaf chutney',
    null,
    'Millet rice + Non veg curry',
    'Millet dosa + non veg curry',
    'Guava leaf'
  )
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Add a doctor / admin (clinic staff — not patient signup)
-- ---------------------------------------------------------------------------
-- 1. Authentication → Users → Add user (or Invite) with the doctor's email
-- 2. Align .env ADMIN_EMAILS with that email (UI gate + skip onboarding)
-- 3. Insert here so RLS is_app_admin() allows roster / chart writes:
--
--   insert into public.app_admins (email) values ('doctor@clinic.example')
--   on conflict (email) do nothing;
--
-- Doctors do not need a public.patients row (Auth + app_admins only).

-- ---------------------------------------------------------------------------
-- Milestone 3: admin patient roster + per-patient meal tip assignment
-- (also migrations/003_admin_patient_access.sql)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_select_admin'
  ) then
    create policy "profiles_select_admin"
      on public.profiles for select
      to authenticated
      using (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'profiles_update_admin'
  ) then
    create policy "profiles_update_admin"
      on public.profiles for update
      to authenticated
      using (public.is_app_admin())
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'weight_logs'
      and policyname = 'weight_logs_select_admin'
  ) then
    create policy "weight_logs_select_admin"
      on public.weight_logs for select
      to authenticated
      using (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'body_logs'
      and policyname = 'body_logs_select_admin'
  ) then
    create policy "body_logs_select_admin"
      on public.body_logs for select
      to authenticated
      using (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'step_logs'
      and policyname = 'step_logs_select_admin'
  ) then
    create policy "step_logs_select_admin"
      on public.step_logs for select
      to authenticated
      using (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'food_logs'
      and policyname = 'food_logs_select_admin'
  ) then
    create policy "food_logs_select_admin"
      on public.food_logs for select
      to authenticated
      using (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'daily_metrics'
      and policyname = 'daily_metrics_select_admin'
  ) then
    create policy "daily_metrics_select_admin"
      on public.daily_metrics for select
      to authenticated
      using (public.is_app_admin());
  end if;
end $$;

-- Also available as supabase/migrations/002_meal_tip_charts.sql
-- and supabase/migrations/003_admin_patient_access.sql


-- ---------------------------------------------------------------------------
-- Milestone: meal menu catalog for admin drag-and-drop (also migrations/003)
-- ---------------------------------------------------------------------------
create table if not exists public.meal_menu_items (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  category text not null default 'any'
    check (
      category in (
        'breakfast',
        'lunch',
        'dinner',
        'mid_meal',
        'drink',
        'note',
        'any'
      )
    ),
  sort_order integer not null default 0,
  description text,
  ingredients text,
  instructions text,
  prep_minutes integer
    check (prep_minutes is null or prep_minutes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Idempotent adds when an older meal_menu_items table already exists
alter table public.meal_menu_items
  add column if not exists description text;
alter table public.meal_menu_items
  add column if not exists ingredients text;
alter table public.meal_menu_items
  add column if not exists instructions text;
alter table public.meal_menu_items
  add column if not exists prep_minutes integer;

create index if not exists meal_menu_items_category_sort_idx
  on public.meal_menu_items (category, sort_order, label);

alter table public.meal_menu_items enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_menu_items'
      and policyname = 'meal_menu_items_select_authenticated'
  ) then
    create policy "meal_menu_items_select_authenticated"
      on public.meal_menu_items for select
      to authenticated
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_menu_items'
      and policyname = 'meal_menu_items_insert_admin'
  ) then
    create policy "meal_menu_items_insert_admin"
      on public.meal_menu_items for insert
      to authenticated
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_menu_items'
      and policyname = 'meal_menu_items_update_admin'
  ) then
    create policy "meal_menu_items_update_admin"
      on public.meal_menu_items for update
      to authenticated
      using (public.is_app_admin())
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_menu_items'
      and policyname = 'meal_menu_items_delete_admin'
  ) then
    create policy "meal_menu_items_delete_admin"
      on public.meal_menu_items for delete
      to authenticated
      using (public.is_app_admin());
  end if;
end $$;

-- Seed catalog (same rows as migrations/004_meal_menu_items.sql)
insert into public.meal_menu_items (id, label, category, sort_order, created_at, updated_at)
values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01', 'Greengram dosa + Groundnut Chutney', 'breakfast', 10, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02', 'Channa salad', 'breakfast', 20, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03', 'Wheat upma with veggies', 'breakfast', 30, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04', 'Millet semiya with Paneer / veggies', 'breakfast', 40, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb05', 'Green peas salad', 'breakfast', 50, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb06', 'Millet Idly + veg chutney / sambar', 'breakfast', 60, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb07', 'Millet Paniyaram + Guava leaf chutney', 'breakfast', 70, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb11', 'Soup: Beans, Corn, Broccoli', 'mid_meal', 110, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb12', 'Soup: Horsegram, Yellow Pumpkin', 'mid_meal', 120, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb13', 'Soup: Tomato, Moringa & pulses', 'mid_meal', 130, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb21', 'Ragi Kali + Keerai Curry / Chicken Curry', 'lunch', 210, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb22', 'Karuppukavuni rice Kanji + Curry leaf Thuvayal', 'lunch', 220, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb23', 'Millet rice + Bottle gourd kootu / poriyal', 'lunch', 230, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb24', 'Sambar rice & veggies', 'lunch', 240, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb25', 'Kambu Kali + fish curry', 'lunch', 250, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb26', 'Millet rice + Horsegram chutney', 'lunch', 260, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb27', 'Millet rice + Non veg curry', 'lunch', 270, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb31', 'Barley Kanji & Veggies', 'dinner', 310, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb32', 'Millet dosa + chow chow chutney', 'dinner', 320, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb33', 'Chapathi + Capsicum curry / Rajma curry', 'dinner', 330, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb34', 'Ragi roti + coconut chutney', 'dinner', 340, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb35', 'Red rice Puttu + Veg stew / coconut milk', 'dinner', 350, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb36', 'Adai dosa + Onion chutney', 'dinner', 360, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb37', 'Millet dosa + non veg curry', 'dinner', 370, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb41', 'Amla + mint', 'drink', 410, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb42', 'Cinnamon', 'drink', 420, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb43', 'Fennel', 'drink', 430, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb44', 'Orange Peel', 'drink', 440, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb45', 'Bay leaf clove', 'drink', 450, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb46', 'Cumin', 'drink', 460, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb47', 'Guava leaf', 'drink', 470, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb51', 'Fenugreek, lady''s finger, chia seeds', 'note', 510, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb52', '+ 1 boiled egg', 'note', 520, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb53', '+ 1 boiled egg + BTM', 'note', 530, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb54', '+ 2 Nos', 'note', 540, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb55', 'BTM � Buttermilk', 'note', 550, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z')
on conflict (id) do nothing;

-- Also available as supabase/migrations/004_meal_menu_items.sql

-- ---------------------------------------------------------------------------
-- Milestone: meal plan assignments with start date + duration (also migrations/004)
-- ---------------------------------------------------------------------------
create table if not exists public.meal_plan_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  chart_id uuid not null references public.meal_tip_charts (id) on delete restrict,
  start_date date not null,
  duration_value integer not null check (duration_value > 0),
  duration_unit text not null check (duration_unit in ('day', 'month', 'year')),
  end_date date not null,
  assigned_by uuid references auth.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  is_active boolean not null default true,
  constraint meal_plan_assignments_end_after_start check (end_date >= start_date)
);

create unique index if not exists meal_plan_assignments_one_active_per_user_idx
  on public.meal_plan_assignments (user_id)
  where is_active = true;

create index if not exists meal_plan_assignments_user_id_idx
  on public.meal_plan_assignments (user_id);

create index if not exists meal_plan_assignments_chart_id_idx
  on public.meal_plan_assignments (chart_id);

create or replace function public.sync_profile_meal_tip_chart_from_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.is_active then
      update public.profiles
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.is_active and not old.is_active then
      update public.profiles
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
    elsif not new.is_active and old.is_active then
      update public.profiles
      set meal_tip_chart_id = null,
          updated_at = now()
      where id = new.user_id
        and meal_tip_chart_id is not distinct from old.chart_id;
    elsif new.is_active and old.is_active and new.chart_id is distinct from old.chart_id then
      update public.profiles
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists meal_plan_assignments_sync_profile_trg
  on public.meal_plan_assignments;

create trigger meal_plan_assignments_sync_profile_trg
  after insert or update of is_active, chart_id
  on public.meal_plan_assignments
  for each row
  execute function public.sync_profile_meal_tip_chart_from_assignment();

alter table public.meal_plan_assignments enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_plan_assignments'
      and policyname = 'meal_plan_assignments_select_own_or_admin'
  ) then
    create policy "meal_plan_assignments_select_own_or_admin"
      on public.meal_plan_assignments for select
      to authenticated
      using (auth.uid() = user_id or public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_plan_assignments'
      and policyname = 'meal_plan_assignments_insert_admin'
  ) then
    create policy "meal_plan_assignments_insert_admin"
      on public.meal_plan_assignments for insert
      to authenticated
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_plan_assignments'
      and policyname = 'meal_plan_assignments_update_admin'
  ) then
    create policy "meal_plan_assignments_update_admin"
      on public.meal_plan_assignments for update
      to authenticated
      using (public.is_app_admin())
      with check (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'meal_plan_assignments'
      and policyname = 'meal_plan_assignments_delete_admin'
  ) then
    create policy "meal_plan_assignments_delete_admin"
      on public.meal_plan_assignments for delete
      to authenticated
      using (public.is_app_admin());
  end if;
end $$;

-- Also available as supabase/migrations/005_meal_plan_assignments.sql

-- ---------------------------------------------------------------------------
-- Patient health intake: phone + concerns + prior surgery/fracture
-- Also available as supabase/migrations/006_patient_health_intake.sql
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists phone text;

alter table public.profiles
  add column if not exists health_concerns text[] not null default '{}';

alter table public.profiles
  add column if not exists prior_fracture_or_surgery boolean;

alter table public.profiles
  add column if not exists prior_surgery_notes text;

alter table public.profiles
  add column if not exists intake_comments text;

-- Also available as supabase/migrations/007_meal_menu_recipes.sql

-- Recipe details on meal menu items (description + how to cook).
-- Safe to run after 004_meal_menu_items.sql / 006_patient_health_intake.sql.

alter table public.meal_menu_items
  add column if not exists description text;

alter table public.meal_menu_items
  add column if not exists ingredients text;

alter table public.meal_menu_items
  add column if not exists instructions text;

alter table public.meal_menu_items
  add column if not exists prep_minutes integer
    check (prep_minutes is null or prep_minutes >= 0);

-- Seed short recipe stubs for catalog dishes (skip if already filled).
update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Soaked green gram dosa with groundnut chutney — light, protein-rich breakfast.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 cup green gram (soaked overnight)\n2 tbsp rice (optional)\nSalt to taste\nOil for roasting\n\nChutney: ½ cup roasted groundnuts, green chilli, garlic, salt, water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Grind soaked green gram (and rice) to a smooth batter; ferment 4–6 hours if warm.\n2. Season with salt. Pour thin dosa on a hot tawa; cook both sides with a little oil.\n3. Blend chutney ingredients with water. Serve dosa hot with chutney.'),
  prep_minutes = coalesce(prep_minutes, 35)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Simple boiled channa salad with lemon and onion.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 cup boiled chickpeas (channa)\n½ onion, finely chopped\nCucumber / tomato (optional)\nLemon juice, salt, black pepper, coriander'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Soak and boil chickpeas until soft (or use canned, rinsed).\n2. Mix with onion, veggies, lemon, salt, and pepper.\n3. Garnish with coriander and serve cool.'),
  prep_minutes = coalesce(prep_minutes, 15)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Savoury wheat upma with mixed vegetables.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 cup wheat rava (semolina)\n1½ cups water\n½ cup mixed veggies (carrot, peas, beans)\nMustard, curry leaves, green chilli, onion, oil, salt'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Dry-roast rava lightly; set aside.\n2. Temper mustard, curry leaves, chilli; sauté onion and veggies.\n3. Add water + salt; when boiling, stir in rava. Cover on low heat until fluffy.'),
  prep_minutes = coalesce(prep_minutes, 25)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Millet vermicelli (semiya) upma with paneer or veggies.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 cup millet semiya\n1½ cups water\n½ cup paneer cubes or mixed veggies\nMustard, curry leaves, green chilli, oil, salt'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Roast millet semiya briefly.\n2. Temper spices; sauté veggies/paneer.\n3. Add water + salt; stir in semiya; cook covered until soft.'),
  prep_minutes = coalesce(prep_minutes, 20)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Fresh green peas salad with mild seasoning.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 cup boiled green peas\nOnion, cucumber, tomato\nLemon, salt, pepper, coriander'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Boil or steam peas; cool.\n2. Toss with chopped veggies, lemon, salt, and pepper.\n3. Finish with coriander.'),
  prep_minutes = coalesce(prep_minutes, 15)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb05'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Soft millet idly with vegetable chutney or sambar.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Millet idly batter (fermented)\nIdly steamer\nVeg chutney or sambar to serve'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Grease idly moulds; pour batter.\n2. Steam 10–12 minutes until cooked through.\n3. Serve hot with chutney or sambar.'),
  prep_minutes = coalesce(prep_minutes, 20)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb06'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Crisp millet paniyaram with guava-leaf chutney.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Millet paniyaram / kuzhi paniyaram batter\nOil for paniyaram pan\nGuava leaf chutney: guava leaves, coconut, chilli, salt'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Heat paniyaram pan; oil each mould lightly.\n2. Pour batter; cook covered, flip once golden.\n3. Grind chutney; serve with paniyaram.'),
  prep_minutes = coalesce(prep_minutes, 30)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb07'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Light clear soup with beans, corn, and broccoli.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Beans, sweet corn, broccoli florets\nGarlic, pepper, salt\nWater or light stock'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Sauté garlic lightly; add chopped veggies.\n2. Add water/stock; simmer until tender.\n3. Season with salt and pepper; serve warm.'),
  prep_minutes = coalesce(prep_minutes, 20)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb11'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Horsegram and yellow pumpkin soup — grounding mid-meal.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'½ cup horsegram (soaked)\n1 cup yellow pumpkin cubes\nGarlic, cumin, salt, pepper, water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Pressure-cook soaked horsegram with pumpkin and garlic.\n2. Mash or blend partly for body.\n3. Season with cumin, salt, pepper; serve hot.'),
  prep_minutes = coalesce(prep_minutes, 35)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb12'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Tomato–moringa soup with a few pulses for protein.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Tomatoes, moringa leaves\nSmall handful cooked pulses (moong / toor)\nGarlic, pepper, salt'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Cook tomatoes and garlic; blend.\n2. Add moringa leaves and pulses; simmer briefly.\n3. Season and serve.'),
  prep_minutes = coalesce(prep_minutes, 25)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb13'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Ragi kali (finger millet ball) with greens or chicken curry.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 cup ragi flour\nWater, salt\nKeerai curry or chicken curry to serve'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Boil water with salt; whisk in ragi flour without lumps.\n2. Cook on low until thick; shape into kali.\n3. Serve with keerai or chicken curry.'),
  prep_minutes = coalesce(prep_minutes, 30)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb21'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Karuppu kavuni (black rice) kanji with curry-leaf thuvayal.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'½ cup karuppu kavuni rice (soaked)\nWater, salt\nThuvayal: curry leaves, coconut, chilli, tamarind, salt'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Cook soaked black rice with extra water to soft kanji consistency.\n2. Grind thuvayal ingredients.\n3. Serve kanji warm with thuvayal.'),
  prep_minutes = coalesce(prep_minutes, 45)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb22'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Millet rice with bottle-gourd kootu or poriyal.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 cup cooked millet rice\nBottle gourd, moong dal (for kootu) or grated coconut (poriyal)\nMustard, curry leaves, salt'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Cook millet rice as usual.\n2. Make bottle-gourd kootu (dal + gourd) or dry poriyal.\n3. Serve together hot.'),
  prep_minutes = coalesce(prep_minutes, 40)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb23'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Comforting sambar rice with mixed vegetables.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Cooked rice\nSambar (toor dal, tamarind, sambar powder, veggies)\nGhee optional'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Prepare vegetable sambar.\n2. Mix with hot rice (and a drop of ghee if desired).\n3. Serve with extra veggies on the side.'),
  prep_minutes = coalesce(prep_minutes, 40)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb24'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Kambu (pearl millet) kali with fish curry.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 cup kambu / bajra flour\nWater, salt\nFish curry to serve'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Cook kambu flour in boiling salted water until thick.\n2. Shape kali.\n3. Serve with fish curry.'),
  prep_minutes = coalesce(prep_minutes, 35)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb25'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Millet rice with spicy horsegram chutney.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Cooked millet rice\nRoasted horsegram, chilli, garlic, salt, water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Roast and grind horsegram with chilli and garlic.\n2. Adjust salt and water to chutney texture.\n3. Serve over hot millet rice.'),
  prep_minutes = coalesce(prep_minutes, 30)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb26'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Millet rice paired with a non-veg curry of choice.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Cooked millet rice\nChicken / egg / fish curry\nSalt and spices as per curry'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Cook millet rice.\n2. Prepare preferred non-veg curry.\n3. Serve rice with curry on the side.'),
  prep_minutes = coalesce(prep_minutes, 45)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb27'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Light barley kanji with soft-cooked vegetables.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'½ cup barley (soaked)\nMixed veggies\nSalt, pepper, water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Cook soaked barley with extra water to porridge consistency.\n2. Add veggies mid-way until soft.\n3. Season lightly; serve warm.'),
  prep_minutes = coalesce(prep_minutes, 40)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb31'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Millet dosa with chow-chow (chayote) chutney.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Millet dosa batter\nChow chow, coconut, chilli, salt for chutney\nOil for dosa'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Spread batter on hot tawa; cook both sides.\n2. Steam or boil chow chow; grind with coconut and chilli.\n3. Serve dosa with chutney.'),
  prep_minutes = coalesce(prep_minutes, 25)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb32'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Whole-wheat chapathi with capsicum or rajma curry.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Wheat flour dough\nCapsicum curry or cooked rajma gravy\nOil/ghee as needed'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Roll and cook chapathis on a tawa.\n2. Prepare capsicum or rajma curry.\n3. Serve hot together.'),
  prep_minutes = coalesce(prep_minutes, 35)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb33'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Soft ragi roti with coconut chutney.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Ragi flour, hot water, salt\nCoconut chutney'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Knead soft ragi dough with hot water and salt.\n2. Pat or roll rotis; cook on tawa both sides.\n3. Serve with coconut chutney.'),
  prep_minutes = coalesce(prep_minutes, 25)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb34'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Red rice puttu with mild veg stew or coconut milk.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Red rice puttu flour, water, salt\nVeg stew or thin coconut milk'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Moisten flour; steam in puttu maker in layers.\n2. Warm veg stew or coconut milk.\n3. Serve puttu with stew/milk.'),
  prep_minutes = coalesce(prep_minutes, 35)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb35'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Protein-rich adai dosa with onion chutney.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Adai batter (rice + dals)\nOnion chutney\nOil for roasting'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Spread thick adai on tawa; cook both sides.\n2. Blend onion chutney.\n3. Serve hot.'),
  prep_minutes = coalesce(prep_minutes, 25)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb36'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Millet dosa with non-veg curry on the side.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Millet dosa batter\nChicken / fish / egg curry\nOil for dosa'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Cook thin millet dosas.\n2. Warm preferred non-veg curry.\n3. Serve dosa with curry.'),
  prep_minutes = coalesce(prep_minutes, 30)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb37'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Infused water with amla and mint — cooling between meals.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'2–3 amla slices or 1 tsp amla powder\nFresh mint leaves\n1 litre water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Add amla and mint to water.\n2. Steep 20–30 minutes (or overnight in fridge).\n3. Sip through the day.'),
  prep_minutes = coalesce(prep_minutes, 5)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb41'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Warm cinnamon infusion.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 small cinnamon stick\n1 cup hot water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Steep cinnamon in hot water 5–10 minutes.\n2. Strain and sip warm.'),
  prep_minutes = coalesce(prep_minutes, 10)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb42'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Fennel seed digestive drink.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 tsp fennel seeds\n1 cup hot water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Crush fennel lightly; steep in hot water.\n2. Strain after 5 minutes; drink warm.'),
  prep_minutes = coalesce(prep_minutes, 8)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb43'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Orange-peel infused water.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'Clean orange peel strips\n1 litre water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Add peel to water; steep 15–30 minutes.\n2. Optionally chill; sip through the day.'),
  prep_minutes = coalesce(prep_minutes, 5)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb44'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Bay leaf and clove aromatic infusion.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 bay leaf\n2–3 cloves\n1 cup hot water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Steep bay leaf and cloves in hot water.\n2. Strain after 5–8 minutes; sip.'),
  prep_minutes = coalesce(prep_minutes, 8)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb45'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Cumin (jeera) water.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'1 tsp cumin seeds\n1 cup water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Boil cumin in water 3–5 minutes.\n2. Strain; drink warm.'),
  prep_minutes = coalesce(prep_minutes, 8)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb46'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Guava-leaf tea-style infusion.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'4–5 washed guava leaves\n1 cup water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Boil leaves 5 minutes; steep.\n2. Strain and sip warm (not overly strong).'),
  prep_minutes = coalesce(prep_minutes, 10)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb47'
  and (description is null or trim(description) = '');

update public.meal_menu_items set
  description = coalesce(nullif(trim(description), ''), 'Early-morning drink mix: fenugreek, lady''s finger, chia.'),
  ingredients = coalesce(nullif(trim(ingredients), ''), E'½ tsp soaked fenugreek\n2–3 lady''s finger pieces (optional soak water)\n1 tsp chia seeds\n1 glass water'),
  instructions = coalesce(nullif(trim(instructions), ''), E'1. Soak fenugreek / chia overnight; optionally soak lady''s finger.\n2. Stir into a glass of water in the morning.\n3. Drink on an empty stomach if advised by your coach.'),
  prep_minutes = coalesce(prep_minutes, 5)
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb51'
  and (description is null or trim(description) = '');

-- ---------------------------------------------------------------------------
-- Dedicated patients table (signup + intake). Also migrations/008_patients_table.sql
-- Auth.users = login; patients = clinic profile; admins = Auth + app_admins only.
-- ---------------------------------------------------------------------------
create table if not exists public.patients (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null,
  gender text check (gender is null or gender in ('male', 'female')),
  phone text,
  height_cm numeric(5, 1),
  height_unit text not null default 'cm' check (height_unit in ('cm', 'ft')),
  starting_weight_kg numeric(5, 1),
  target_weight_kg numeric(5, 1),
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  daily_calorie_goal integer,
  food_likes text,
  food_dislikes text,
  health_concerns text[] not null default '{}',
  prior_fracture_or_surgery boolean,
  prior_surgery_notes text,
  intake_comments text,
  meal_tip_chart_id uuid references public.meal_tip_charts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists patients_email_idx on public.patients (lower(email));
create index if not exists patients_name_idx on public.patients (name);

insert into public.patients (
  id, email, name, gender, phone, height_cm, height_unit,
  starting_weight_kg, target_weight_kg, weight_unit, daily_calorie_goal,
  food_likes, food_dislikes, health_concerns, prior_fracture_or_surgery,
  prior_surgery_notes, intake_comments, meal_tip_chart_id, created_at, updated_at
)
select
  p.id, p.email, p.name, p.gender, p.phone, p.height_cm, coalesce(p.height_unit, 'cm'),
  p.starting_weight_kg, p.target_weight_kg, coalesce(p.weight_unit, 'kg'), p.daily_calorie_goal,
  p.food_likes, p.food_dislikes, coalesce(p.health_concerns, '{}'), p.prior_fracture_or_surgery,
  p.prior_surgery_notes, p.intake_comments, p.meal_tip_chart_id, p.created_at, p.updated_at
from public.profiles p
where not exists (
  select 1 from public.app_admins a where lower(a.email) = lower(p.email)
)
on conflict (id) do nothing;

alter table public.patients enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'patients' and policyname = 'patients_select_own'
  ) then
    create policy "patients_select_own" on public.patients for select using (auth.uid() = id);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'patients' and policyname = 'patients_insert_own'
  ) then
    create policy "patients_insert_own" on public.patients for insert with check (auth.uid() = id);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'patients' and policyname = 'patients_update_own'
  ) then
    create policy "patients_update_own" on public.patients for update
      using (auth.uid() = id) with check (auth.uid() = id);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'patients' and policyname = 'patients_select_admin'
  ) then
    create policy "patients_select_admin" on public.patients for select
      to authenticated using (public.is_app_admin());
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'patients' and policyname = 'patients_update_admin'
  ) then
    create policy "patients_update_admin" on public.patients for update
      to authenticated using (public.is_app_admin()) with check (public.is_app_admin());
  end if;
end $$;

-- Replace signup trigger body so non-admins also get a patients row (phone from metadata)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text;
  gender_val text;
  phone_val text;
  is_admin boolean;
begin
  display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(new.email, '@', 1)
  );
  gender_val := case
    when new.raw_user_meta_data->>'gender' in ('male', 'female')
      then new.raw_user_meta_data->>'gender'
    else null
  end;
  phone_val := nullif(trim(new.raw_user_meta_data->>'phone'), '');

  select exists (
    select 1 from public.app_admins a where lower(a.email) = lower(new.email)
  ) into is_admin;

  insert into public.profiles (id, email, name, gender)
  values (new.id, new.email, display_name, gender_val)
  on conflict (id) do nothing;

  if not is_admin then
    insert into public.patients (id, email, name, gender, phone)
    values (new.id, new.email, display_name, gender_val, phone_val)
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

create or replace function public.handle_app_admin_inserted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.patients where lower(email) = lower(new.email);
  return new;
end;
$$;

drop trigger if exists on_app_admin_inserted on public.app_admins;
create trigger on_app_admin_inserted
  after insert on public.app_admins
  for each row execute function public.handle_app_admin_inserted();

-- After patients exists: sync meal tip chart id onto patients as well as profiles
create or replace function public.sync_profile_meal_tip_chart_from_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.is_active then
      update public.profiles
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
      update public.patients
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.is_active and not old.is_active then
      update public.profiles
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
      update public.patients
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
    elsif not new.is_active and old.is_active then
      update public.profiles
      set meal_tip_chart_id = null,
          updated_at = now()
      where id = new.user_id
        and meal_tip_chart_id is not distinct from old.chart_id;
      update public.patients
      set meal_tip_chart_id = null,
          updated_at = now()
      where id = new.user_id
        and meal_tip_chart_id is not distinct from old.chart_id;
    elsif new.is_active and old.is_active and new.chart_id is distinct from old.chart_id then
      update public.profiles
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
      update public.patients
      set meal_tip_chart_id = new.chart_id,
          updated_at = now()
      where id = new.user_id;
    end if;
    return new;
  end if;

  return new;
end;
$$;
