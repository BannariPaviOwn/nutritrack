export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-28 pt-6 sm:px-5 sm:pt-8 md:max-w-3xl lg:max-w-6xl lg:px-6 xl:max-w-7xl xl:px-8">
      {children}
    </div>
  );
}
