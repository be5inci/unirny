export default function EventsLoading() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl animate-pulse space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-2">
          <div className="h-8 w-64 rounded-lg bg-muted" />
          <div className="h-4 w-80 max-w-full rounded bg-muted" />
        </div>
        <div className="h-10 w-full md:w-44 rounded-lg bg-muted" />
      </div>

      <div className="rounded-lg border bg-card p-4 flex flex-col md:flex-row gap-4">
        <div className="h-10 flex-1 rounded-lg bg-muted" />
        <div className="h-10 w-full md:w-64 rounded-lg bg-muted" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-5 space-y-4">
            <div className="flex justify-between items-center">
              <div className="h-5 w-20 rounded-full bg-muted" />
              <div className="h-5 w-10 rounded bg-muted" />
            </div>
            <div className="space-y-2">
              <div className="h-6 w-4/5 rounded bg-muted" />
              <div className="h-4 w-full rounded bg-muted" />
            </div>
            <div className="space-y-2 pt-1">
              <div className="h-4 w-44 rounded bg-muted" />
              <div className="h-4 w-52 rounded bg-muted" />
              <div className="h-4 w-32 rounded bg-muted" />
            </div>
            <div className="pt-3 border-t">
              <div className="h-10 w-full rounded-lg bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
