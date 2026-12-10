export default function GroupsLoading() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl animate-pulse space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-2">
          <div className="h-8 w-40 rounded-lg bg-muted" />
          <div className="h-4 w-72 max-w-full rounded bg-muted" />
        </div>
        <div className="h-10 w-full sm:w-44 rounded-lg bg-muted" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="h-5 w-20 rounded-full bg-muted" />
                <div className="h-5 w-24 rounded-full bg-muted" />
              </div>
              <div className="h-6 w-3/4 rounded bg-muted" />
              <div className="flex gap-1.5">
                <div className="h-5 w-32 rounded-full bg-muted" />
                <div className="h-5 w-28 rounded-full bg-muted" />
              </div>
              <div className="h-12 w-full rounded-lg bg-muted/60" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-full rounded bg-muted" />
                <div className="h-3.5 w-2/3 rounded bg-muted" />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <div className="h-10 flex-1 rounded-lg bg-muted" />
              <div className="h-10 flex-1 rounded-lg bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
