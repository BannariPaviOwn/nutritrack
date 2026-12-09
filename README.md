# NutriTrack

Mobile-first personal nutrition tracker. Milestone 1 focuses on **BMI, weight, height, sugar tests**, a **metrics calendar**, and **onboarding** (height, weight, food preferences). Each signed-in user only sees their own data.

## Stack

- **Next.js** (App Router) + **TypeScript** + **Tailwind CSS**
- **Auth / data**
  - **Recommended:** Supabase Auth + Postgres with per-user RLS (`supabase/schema.sql`)
  - **Fallback / demo:** Local JSON store (`data/store.json`) with bcrypt + signed cookies

## Which storage should I use?

| Goal | Mode |
| --- | --- |
| Real accounts, data that survives restarts / multi-device | **Supabase** |
| Quick demo on one machine, no cloud project | **Local JSON** |

When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, the app **auto-uses Supabase** unless you force `DATA_MODE=local`.

## Quick start (local demo — no cloud keys)

```powershell
cd d:\projects\nutritrack
copy .env.example .env.local
# Set AUTH_SECRET (and optionally ADMIN_EMAILS) in .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

1. Create an account on **Sign up** (no password — account is created immediately in local and Supabase modes), **or** on Login expand clinic staff / password and tap **Fill demo login**
2. Complete setup: **height**, **current weight**, **food likes** (body measures optional)
3. Use bottom nav / Today quick actions: **Calendar**, **Food**, **Weight**, **Profile**
4. Later visits (Supabase): on **Login**, use **Email me a login link** (magic link is for return login only — not signup)

### Demo accounts (local JSON only)

Seeded from `data/templates/demo-store.json` and kept available in `data/store.json`.

| Email | Password | Notes |
| --- | --- | --- |
| `demo@nutritrack.local` | `demo1234` | Sample patient with weight / sugar / food / measures / steps |
| `coach@nutritrack.local` | `coach1234` | Sample doctor — put in `ADMIN_EMAILS` so login → `/admin` and patient onboarding is skipped |

These emails **do not exist in Supabase Auth**. If the login footer shows **Storage: Supabase** (keys present / auto mode), `coach@` / `demo@` will fail. Either:

- **Stay on Supabase:** Sign up a real email, set `ADMIN_EMAILS=you@example.com`, insert that email into `public.app_admins`, restart, then log in; or
- **Use demos:** set `DATA_MODE=local` in `.env.local`, restart `npm run dev`, then log in with `coach@nutritrack.local` / `coach1234`.

Local data: `data/store.json` (gitignored). On **Vercel**, writes go to `/tmp` (ephemeral).

## Supabase setup (recommended — real DB persistence)

No project credentials are bundled. Create your own Supabase project, then:

1. **Create project** at [supabase.com/dashboard](https://supabase.com/dashboard)
2. **SQL Editor** → run `supabase/schema.sql`  
   (profiles + **patients**, weight/food/body/step logs, **daily_metrics**, **meal tip charts**, RLS, signup → patients trigger)  
   If you already applied an older schema, run migrations in order instead of re-running everything blindly:
   - `supabase/migrations/001_daily_metrics_and_food_prefs.sql`
   - `supabase/migrations/002_meal_tip_charts.sql` (`app_admins`, `meal_tip_charts`, `meal_tip_days` + default seed)
   - `supabase/migrations/003_admin_patient_access.sql` (admin roster + per-patient meal tip assign via RLS)
   - `supabase/migrations/004_meal_menu_items.sql` (admin menu catalog)
   - `supabase/migrations/005_meal_plan_assignments.sql` (assignment start/duration/end)
   - `supabase/migrations/006_patient_health_intake.sql` (phone, health concerns, prior surgery/fracture)
   - `supabase/migrations/007_meal_menu_recipes.sql` (menu item description / ingredients / how-to-cook)
   - `supabase/migrations/008_patients_table.sql` (dedicated `patients` table; admins stay out of the patient roster)
3. **Authentication → Providers → Email** enabled
   - **Preferred (silent Create account):** copy the **service_role** key (Project Settings → API) into `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (server-only — never `NEXT_PUBLIC_`). Signup then uses `auth.admin.createUser` with `email_confirm: true` and **does not send** a confirmation email, so free-tier email rate limits are not hit on Create account.
   - **Alternative without service role:** **Turn off “Confirm email”** (Providers → Email) so anon `signUp` can return a session without emailing. If Confirm email stays ON and there is no service role key, Create account can fail with email rate-limit errors.
   - **URL Configuration:** set **Site URL** to your app origin (e.g. `http://localhost:3000`) and add `http://localhost:3000/auth/callback` (plus production callback) under **Redirect URLs** — needed for **return login** magic links only
   - Patients: **Sign up** = instant Auth user + `patients` row + session (**no** `signInWithOtp` / no signup email); **Login** = **Email me a login link** (`signInWithOtp`, does not create users)
   - Doctors keep **password** login (dashboard-provisioned Auth users)
4. **Project Settings → API** → copy **Project URL**, **anon public** key, and (recommended) **service_role** key
5. Put them in `.env.local`:

```env
AUTH_SECRET=your-long-random-secret
ADMIN_EMAILS=you@example.com
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
# Server-only — silent patient Create account (no confirmation email):
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
# Optional explicit force:
# DATA_MODE=supabase
```

6. **Add a doctor / admin** (do **not** use patient Sign up for clinic staff — they skip height/weight/food onboarding):

   1. **Authentication → Users → Add user** (or Invite) with the doctor’s email + password  
      (`handle_new_user` creates a minimal `profiles` row; leave height/weight/food likes empty)
   2. **SQL Editor** — grant RLS admin rights:

```sql
-- Add doctor admin (email must match Auth user + ADMIN_EMAILS)
insert into public.app_admins (email) values ('doctor@clinic.example')
on conflict (email) do nothing;
```

   3. Put the same email in `.env.local`:

```env
ADMIN_EMAILS=doctor@clinic.example
```

   4. Restart `npm run dev`, then log in → lands on **`/admin`** (patient roster), **not** `/onboarding`

   Keep `ADMIN_EMAILS` aligned with `app_admins` (UI gate vs RLS). No service-role key is required for admin patient reads or chart assignment after migration 003; the service role is only used for silent patient Create account (optional but recommended).

7. Restart `npm run dev` (if you only changed env / SQL already)
8. **Patients:** **Sign up** (name, email, phone, gender — **no password**, no “check your email”) → continue straight to onboarding (height, weight, food likes, health concerns, prior surgery/fracture) → log a day on **Calendar** / open **Meal tips**. With `SUPABASE_SERVICE_ROLE_KEY`, Create account never sends Auth mail; without it, keep **Confirm email** off. Later visits: **Email me a login link** on `/login` only (not used for Create account).
9. Confirm in Supabase **Table Editor**:
   - `auth.users` (or Authentication → Users) — patient + doctor accounts
   - `patients` (clinic patient rows after migration `008`; signup fills name/gender/phone — doctors should **not** appear here)
   - `profiles` (slim identity / FK helper for every Auth user)
   - `daily_metrics` / `weight_logs` after a patient save
   - `meal_tip_charts` / `meal_tip_days` (default seed present)
   - `app_admins` (doctor email(s), for chart writes + patient roster)

Login / Profile show **Storage: Supabase** when the cloud backend is active. If `DATA_MODE=supabase` but keys are missing, the UI shows a clear error and falls back to local JSON (credentials are never invented).

### Free-tier pause & keep-alive

Supabase **Free** projects are **paused after ~7 days with no activity**. A paused project rejects API calls until you resume it in the dashboard (or it auto-resumes on the next request, with a cold start).

**Practical workaround (this repo):** a lightweight health ping that touches Auth + a trivial PostgREST `select` (one `id` column, RLS may return zero rows — that is fine).

| Option | How |
| --- | --- |
| **GitHub Actions (recommended)** | Workflow `.github/workflows/supabase-keepalive.yml` runs every **3 days** (and on demand). Add repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` (same values as your project URL + anon key). |
| **Local / external cron** | `npm run keepalive:supabase` with env set (`NEXT_PUBLIC_SUPABASE_*` or `SUPABASE_URL` + `SUPABASE_ANON_KEY`). Schedule with Task Scheduler, cron, etc. |

```powershell
# Manual ping (uses .env.local if you export vars, or set them inline)
$env:SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
$env:SUPABASE_ANON_KEY="your-anon-key"
npm run keepalive:supabase
```

**Production fix:** upgrade the project to **Supabase Pro** — paid plans do not auto-pause. Keep-alive is a Free-tier convenience only; it still respects Free limits and does not replace Pro for reliability.

Do **not** commit real keys. The workflow fails clearly if secrets are missing (nothing is invented).

### Schema overview

| Table | Purpose |
| --- | --- |
| `patients` | 1:1 with `auth.users` for **patients only** — name, gender, **phone**, height, weight goals, units, **food_likes / food_dislikes**, **health_concerns**, prior fracture/surgery notes, **intake_comments**, optional **meal_tip_chart_id**. Doctors are Auth + `app_admins`, not rows here. |
| `profiles` | Slim 1:1 with `auth.users` (identity / FK target for assignments). Patient details live in `patients`. |
| `daily_metrics` | One row per user per day — **weight_kg**, **height_cm**, **sugar_mg_dl**, stored **bmi**, notes |
| `weight_logs` | Daily weight (kept in sync from Weight or Calendar) |
| `food_logs` | Meals (optional photo) |
| `body_logs` | Waist / hip / thigh (inches) |
| `step_logs` | Daily steps |
| `meal_tip_charts` | Coach weekly tip templates (global notes + default flag) |
| `meal_tip_days` | Mon–Sun rows: breakfast / mid-meal / lunch / dinner / drink tip |
| `meal_menu_items` | Reusable menu catalog (+ recipe description, ingredients, instructions, prep_minutes) |
| `meal_plan_assignments` | Per-patient chart assignment with **start_date**, **duration** (day/month/year), **end_date**, active flag |
| `app_admins` | Emails allowed to create/edit meal tip charts under RLS (align with `ADMIN_EMAILS`) |

**BMI:** computed on save as `weight_kg / (height_m²)` and stored on `daily_metrics.bmi`.

**RLS:** user-scoped tables allow `select/insert/update/delete` only when `auth.uid()` matches the row owner (`patients.id` / `profiles.id` or `*.user_id`). App admins (`public.is_app_admin()` / email in `app_admins`) can **select/update all patients** and **select patient logs**. Meal tip charts/days/menu items are **readable by any authenticated user**; chart/menu writes require `is_app_admin()`. Meal plan assignments are readable by the patient (own rows) or admins; writes are admin-only. A trigger keeps `patients.meal_tip_chart_id` (and legacy `profiles.meal_tip_chart_id`) in sync with the active assignment.

## Env vars

| Variable | Required | Purpose |
| --- | --- | --- |
| `AUTH_SECRET` | Prod / local sessions | Signs local-mode session cookies |
| `DATA_MODE` | No | `local`, `supabase`, or unset (auto) |
| `ADMIN_EMAILS` | No | Doctor/admin emails: login + `/` → `/admin`; skip patient onboarding; gate for `/admin` UI (align with `app_admins`) |
| `NEXT_PUBLIC_SUPABASE_URL` | For Supabase | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For Supabase | Anon / publishable key |
| `NEXT_PUBLIC_SITE_URL` | Optional | Canonical origin for magic-link redirects when `Host` headers are unavailable |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Keep-alive CI | Same values as above; used by GitHub Actions / `npm run keepalive:supabase` (not committed) |

## Pages / flows

| Route | Purpose |
| --- | --- |
| `/login`, `/signup` | Auth: patient **Sign up** creates the account immediately (no password); return login via email magic link on `/login`; clinic staff password login on `/login`; local mode offers demo fill; signed-in users redirect to `/admin` or `/today` by `ADMIN_EMAILS` |
| `/auth/callback` | Supabase return-login magic-link code exchange → session + ensure `patients` row |
| `/onboarding` | Patient-only: (1) gender, height, weight, food likes; (2) health concerns + prior fracture/surgery + comments. Measures optional. Admins in `ADMIN_EMAILS` redirect to `/admin` |
| `/today` | Dashboard + quick actions (metrics / meal / weight) |
| `/calendar` | Month grid → tap day → log weight, height, sugar, BMI |
| `/food` | Log meals |
| `/meal-plan` | Patient weekly meal tip chart (Mon–Sun columns); tap a dish for recipe |
| `/weight` | Log daily weight (syncs into `daily_metrics`) |
| `/measures` | Waist / hip / thigh + daily steps |
| `/profile` | Account details, phone, editable health intake + storage backend status |
| `/history` | Recent logs including daily metrics |
| `/admin` | Patient roster (name, email, wt/BMI, assigned meal tip) → tap for detail |
| `/admin/[userId]` | Patient detail: phone, health intake, metrics + assign/preview meal tip chart |
| `/admin/meal-plan` | Create/edit weekly meal tip charts (seeded from handwritten template) |

## Scripts

```powershell
npm run dev                 # development server
npm run build               # production build
npm run start               # run production build
npm run keepalive:supabase  # Free-tier keep-alive ping (needs Supabase URL + anon key)
```

## Meal photos

- **Local mode (dev):** `data/uploads/meals/` → `/api/meal-photos/{filename}`
- **Local mode (Vercel):** `/tmp/nutritrack-uploads/meals/` (ephemeral)
- **Supabase mode:** `meal-photos` storage bucket; see `supabase/schema.sql`

## Notes

- Do not commit `.env.local`, `data/store.json`, or `data/uploads/`
- `data/templates/demo-store.json` is tracked (demo seed only)
- Prefer Supabase for production / user data; keep local mode for offline demo
- Free-tier Supabase pauses after ~7 idle days — enable the keep-alive Action/secrets or upgrade to Pro (see above)
- Existing local **patients** without food likes / starting weight / health intake are prompted on `/onboarding`; emails in `ADMIN_EMAILS` (e.g. `coach@nutritrack.local`) never enter that funnel
- After pulling schema changes, run `supabase/migrations/008_patients_table.sql` (or re-run `schema.sql`) so `public.patients` exists; patient signup/intake writes there, not Auth-only
- Doctors/admins are provisioned in Supabase Auth + `app_admins` + `ADMIN_EMAILS` — not via patient Sign up (see step 6 above); they are not inserted into `patients`
- A local account (e.g. previously signed up under `DATA_MODE=local`) does **not** automatically exist in Supabase — sign up again after connecting keys
- **Wrong email or password** with **Storage: Supabase** while typing `*@nutritrack.local` → those demos are local-only; use Sign up or `DATA_MODE=local` (see Demo accounts above)
- `ADMIN_EMAILS` must be `KEY=value` (e.g. `ADMIN_EMAILS=you@example.com`). A missing `=` means the UI admin gate never matches your email
