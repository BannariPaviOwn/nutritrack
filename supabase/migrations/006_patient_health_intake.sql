-- Patient health intake: phone + naturopathy concerns + prior surgery/fracture notes.
-- Safe to run after 005_meal_plan_assignments.sql (idempotent where practical).
-- RLS unchanged: patients update own profiles row; admins select/update via existing policies.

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
