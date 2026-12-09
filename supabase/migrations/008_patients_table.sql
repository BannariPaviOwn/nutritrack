-- Dedicated patients table for clinic patient profiles (signup + intake).
-- Auth.users still handles login; doctors/admins stay on Auth + app_admins only
-- and must NOT be treated as patients.
-- Safe to run after 007_meal_menu_recipes.sql (idempotent where practical).

-- ---------------------------------------------------------------------------
-- patients: 1:1 with auth.users for patient accounts only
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

-- Backfill existing non-admin profile rows into patients
insert into public.patients (
  id,
  email,
  name,
  gender,
  phone,
  height_cm,
  height_unit,
  starting_weight_kg,
  target_weight_kg,
  weight_unit,
  daily_calorie_goal,
  food_likes,
  food_dislikes,
  health_concerns,
  prior_fracture_or_surgery,
  prior_surgery_notes,
  intake_comments,
  meal_tip_chart_id,
  created_at,
  updated_at
)
select
  p.id,
  p.email,
  p.name,
  p.gender,
  p.phone,
  p.height_cm,
  coalesce(p.height_unit, 'cm'),
  p.starting_weight_kg,
  p.target_weight_kg,
  coalesce(p.weight_unit, 'kg'),
  p.daily_calorie_goal,
  p.food_likes,
  p.food_dislikes,
  coalesce(p.health_concerns, '{}'),
  p.prior_fracture_or_surgery,
  p.prior_surgery_notes,
  p.intake_comments,
  p.meal_tip_chart_id,
  p.created_at,
  p.updated_at
from public.profiles p
where not exists (
  select 1
  from public.app_admins a
  where lower(a.email) = lower(p.email)
)
on conflict (id) do nothing;

alter table public.patients enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'patients'
      and policyname = 'patients_select_own'
  ) then
    create policy "patients_select_own"
      on public.patients for select
      using (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'patients'
      and policyname = 'patients_insert_own'
  ) then
    create policy "patients_insert_own"
      on public.patients for insert
      with check (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'patients'
      and policyname = 'patients_update_own'
  ) then
    create policy "patients_update_own"
      on public.patients for update
      using (auth.uid() = id)
      with check (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'patients'
      and policyname = 'patients_select_admin'
  ) then
    create policy "patients_select_admin"
      on public.patients for select
      to authenticated
      using (public.is_app_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'patients'
      and policyname = 'patients_update_admin'
  ) then
    create policy "patients_update_admin"
      on public.patients for update
      to authenticated
      using (public.is_app_admin())
      with check (public.is_app_admin());
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Auth signup trigger: slim profiles for all users; patients for non-admins
-- ---------------------------------------------------------------------------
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
    select 1
    from public.app_admins a
    where lower(a.email) = lower(new.email)
  ) into is_admin;

  -- Minimal identity row for every Auth user (FK targets e.g. meal_plan_assignments)
  insert into public.profiles (id, email, name, gender)
  values (new.id, new.email, display_name, gender_val)
  on conflict (id) do nothing;

  -- Patient clinic profile — skip clinic staff listed in app_admins
  if not is_admin then
    insert into public.patients (
      id,
      email,
      name,
      gender,
      phone
    )
    values (
      new.id,
      new.email,
      display_name,
      gender_val,
      phone_val
    )
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

-- If an email is later marked as clinic admin, drop any accidental patients row
create or replace function public.handle_app_admin_inserted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.patients
  where lower(email) = lower(new.email);
  return new;
end;
$$;

drop trigger if exists on_app_admin_inserted on public.app_admins;
create trigger on_app_admin_inserted
  after insert on public.app_admins
  for each row execute function public.handle_app_admin_inserted();

-- Keep patients.meal_tip_chart_id in sync with active meal plan assignments
-- (profiles.meal_tip_chart_id remains updated for backward compatibility).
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
