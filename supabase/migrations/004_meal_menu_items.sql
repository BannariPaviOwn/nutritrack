-- Reusable meal/drink catalog for admin drag-and-drop meal planning.
-- Safe to run after 003_admin_patient_access.sql (idempotent where practical).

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

-- Seed from handwritten weekly chart (stable ids; skip if already present)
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
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb55', 'BTM — Buttermilk', 'note', 550, '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z')
on conflict (id) do nothing;
