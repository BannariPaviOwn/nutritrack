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

-- After deploy: insert your ADMIN_EMAILS into app_admins so chart edits work under RLS, e.g.
--   insert into public.app_admins (email) values ('you@example.com')
--   on conflict (email) do nothing;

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

