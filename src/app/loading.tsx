export default function HomeLoading() {
  return (
    <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 lg:px-8 space-y-5">
      <div className="h-7 w-28 animate-pulse rounded bg-slate-200" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            <div className="aspect-square animate-pulse bg-slate-200" />
            <div className="p-3.5 space-y-2.5">
              <div className="h-4 w-5/6 animate-pulse rounded bg-slate-200" />
              <div className="h-5 w-1/2 animate-pulse rounded bg-slate-200" />
              <div className="h-9 w-full animate-pulse rounded-lg bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
