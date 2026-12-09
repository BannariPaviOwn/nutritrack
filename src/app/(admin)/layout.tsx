import { logoutAction } from "@/lib/auth/actions";
import { requireAdmin } from "@/lib/auth/admin";
import Link from "next/link";

export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 lg:px-6 xl:max-w-[90rem] xl:px-8">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              NutriTrack Admin
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link
                href="/admin"
                className="text-lg font-semibold text-slate-900 hover:text-teal-800"
              >
                Patients
              </Link>
              <Link
                href="/admin/meal-plan"
                className="inline-flex min-h-10 items-center text-sm font-semibold text-teal-800 hover:text-teal-950"
              >
                Meal tip charts
              </Link>
            </div>
          </div>
          <form action={logoutAction} className="w-full sm:w-auto">
            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900 sm:w-auto"
            >
              Logout
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-5 lg:px-6 xl:max-w-[90rem] xl:px-8">
        {children}
      </main>
    </div>
  );
}
