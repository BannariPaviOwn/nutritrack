export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] sm:max-w-lg sm:px-6">
      <div className="mb-8 text-center">
        <p className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-teal-900 sm:text-4xl">
          NutriTrack
        </p>
        <p className="mt-2 text-sm text-slate-600">
          Your weight, meals, and goals — private to you.
        </p>
      </div>
      <div className="rounded-3xl border border-teal-900/8 bg-white/90 p-4 shadow-lg shadow-teal-900/5 sm:p-5">
        {children}
      </div>
    </div>
  );
}
