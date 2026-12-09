-- Admin (doctor/coach) access to all patients + assign meal tip charts via RLS.
-- Requires public.is_app_admin() from migration 002 (email in public.app_admins).
-- Keep ADMIN_EMAILS env in sync with app_admins for /admin UI gate + skip patient onboarding.
-- Provision doctors via Supabase Auth dashboard (not patient signup); see migration 002 comments.

-- ---------------------------------------------------------------------------
-- Profiles: admins can list every patient and update assignments (e.g. meal tip)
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
end $$;

-- ---------------------------------------------------------------------------
-- Patient logs: admins can read for roster / detail reports (no write)
-- ---------------------------------------------------------------------------
do $$
begin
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
