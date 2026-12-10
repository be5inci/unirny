export default function ProjectsLoading() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl animate-pulse space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-2">
          <div className="h-8 w-44 rounded-lg bg-muted" />
          <div className="h-4 w-72 max-w-full rounded bg-muted" />
        </div>
        <div className="h-10 w-full sm:w-40 rounded-lg bg-muted" />
      </div>

      <div className="h-10 w-full max-w-md rounded-lg bg-muted" />

      <div className="rounded-lg border bg-card p-4 flex flex-col md:flex-row gap-4">
        <div className="h-10 flex-1 rounded-lg bg-muted" />
        <div className="h-10 w-full md:w-64 rounded-lg bg-muted" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-5 space-y-4">
            <div className="flex justify-between">
              <div className="h-5 w-24 rounded-full bg-muted" />
              <div className="h-5 w-16 rounded bg-muted" />
            </div>
            <div className="h-6 w-3/4 rounded bg-muted" />
            <div className="space-y-2">
              <div className="h-4 w-full rounded bg-muted" />
              <div className="h-4 w-2/3 rounded bg-muted" />
            </div>
            <div className="flex gap-1.5">
              <div className="h-5 w-16 rounded-full bg-muted" />
              <div className="h-5 w-20 rounded-full bg-muted" />
            </div>
            <div className="h-10 w-full rounded-lg bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
