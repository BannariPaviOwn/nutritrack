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

-- Auto-create profile row on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, gender)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    case
      when new.raw_user_meta_data->>'gender' in ('male', 'female')
        then new.raw_user_meta_data->>'gender'
      else null
    end
  );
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
-- Doctors do not need height, weight, or food likes on profiles.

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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
