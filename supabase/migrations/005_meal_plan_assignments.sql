-- Meal plan assignments: when a chart was given to a patient and for how long.
-- Safe to run after 004_meal_menu_items.sql (idempotent where practical).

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

-- Keep profiles.meal_tip_chart_id in sync when assignments activate/deactivate
-- (admins cannot update other profiles' rows under own-row RLS).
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
