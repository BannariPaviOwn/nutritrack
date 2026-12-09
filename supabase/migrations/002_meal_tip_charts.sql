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
