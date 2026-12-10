export default function AdminLoading() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl space-y-8 animate-pulse">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="h-9 w-52 rounded-lg bg-muted" />
          <div className="h-6 w-28 rounded-full bg-muted" />
        </div>
        <div className="h-4 w-96 max-w-full rounded bg-muted" />
      </div>

      <div className="h-11 w-full max-w-4xl rounded-lg bg-muted" />

      <div className="rounded-xl border bg-card p-6 space-y-5">
        <div className="space-y-2">
          <div className="h-6 w-48 rounded bg-muted" />
          <div className="h-4 w-80 max-w-full rounded bg-muted" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-10 rounded-lg bg-muted" />
          <div className="h-10 rounded-lg bg-muted" />
        </div>
        <div className="h-24 w-full rounded-lg bg-muted" />
        <div className="h-10 w-40 rounded-lg bg-muted" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4 space-y-3">
            <div className="h-5 w-2/3 rounded bg-muted" />
            <div className="h-4 w-full rounded bg-muted" />
            <div className="h-4 w-1/2 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
