export default function ProductLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 h-4 w-48 animate-pulse rounded bg-slate-200" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-2xl bg-slate-200" />
        <div className="space-y-4">
          <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200" />
          <div className="h-8 w-1/3 animate-pulse rounded bg-slate-200" />
          <div className="h-12 w-full animate-pulse rounded-lg bg-slate-200" />
          <div className="h-32 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}
