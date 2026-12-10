export default function ProfileLoading() {
  return (
    <div className="container max-w-5xl mx-auto py-8 px-4 space-y-8 animate-pulse">
      <div className="rounded-2xl border bg-card overflow-hidden shadow-xs">
        <div className="h-32 w-full bg-muted" />
        <div className="px-6 pb-6 -mt-12 flex flex-col md:flex-row items-center md:items-end gap-6">
          <div className="h-28 w-28 rounded-full border-4 border-background bg-muted shrink-0" />
          <div className="flex-1 space-y-3 text-center md:text-left w-full pt-2">
            <div className="flex flex-col md:flex-row md:justify-between items-center gap-3">
              <div className="space-y-2">
                <div className="h-7 w-48 rounded bg-muted mx-auto md:mx-0" />
                <div className="h-4 w-60 rounded bg-muted mx-auto md:mx-0" />
              </div>
              <div className="h-9 w-36 rounded-lg bg-muted" />
            </div>
            <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-1">
              <div className="h-6 w-20 rounded-full bg-muted" />
              <div className="h-6 w-24 rounded-full bg-muted" />
              <div className="h-6 w-28 rounded-full bg-muted md:ml-auto" />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="h-11 w-full rounded-lg bg-muted/60" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border bg-card p-5 space-y-3">
              <div className="h-5 w-3/4 rounded bg-muted" />
              <div className="h-4 w-full rounded bg-muted" />
              <div className="h-3 w-1/3 rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
