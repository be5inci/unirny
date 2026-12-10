export default function GroupDetailLoading() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl animate-pulse space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-2.5 w-full md:w-2/3">
          <div className="flex gap-2 items-center">
            <div className="h-9 w-56 rounded-lg bg-muted" />
            <div className="h-6 w-24 rounded-full bg-muted" />
          </div>
          <div className="h-4 w-36 rounded bg-muted" />
          <div className="flex gap-2">
            <div className="h-6 w-40 rounded-full bg-muted" />
            <div className="h-6 w-36 rounded-full bg-muted" />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
          <div className="h-11 w-full sm:w-40 rounded-lg bg-muted" />
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5 space-y-3">
        <div className="h-4 w-32 rounded bg-muted" />
        <div className="h-4 w-full rounded bg-muted" />
        <div className="h-4 w-4/5 rounded bg-muted" />
      </div>

      <div className="rounded-xl border bg-card overflow-hidden min-h-[360px] flex flex-col">
        <div className="p-4 border-b bg-muted/20">
          <div className="h-5 w-44 rounded bg-muted" />
        </div>
        <div className="flex-1 p-4 space-y-4">
          <div className="flex gap-3 items-start">
            <div className="h-8 w-8 rounded-full bg-muted shrink-0" />
            <div className="h-16 w-64 max-w-full rounded-2xl bg-muted" />
          </div>
        </div>
        <div className="p-4 border-t flex gap-2">
          <div className="h-10 flex-1 rounded-lg bg-muted" />
          <div className="h-10 w-10 rounded-lg bg-muted shrink-0" />
        </div>
      </div>
    </div>
  );
}
