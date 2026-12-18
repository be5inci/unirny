export default function UserProfileLoading() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <div className="h-5 w-28 animate-pulse rounded-md bg-muted" />
      <div className="rounded-2xl border border-black/5 dark:border-white/8 bg-card p-6 space-y-5">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div className="h-28 w-28 animate-pulse rounded-full bg-muted shrink-0" />
          <div className="flex-1 space-y-3 w-full">
            <div className="h-7 w-48 animate-pulse rounded-lg bg-muted mx-auto sm:mx-0" />
            <div className="h-4 w-64 animate-pulse rounded bg-muted/70 mx-auto sm:mx-0" />
            <div className="flex gap-3 justify-center sm:justify-start pt-1">
              <div className="h-12 w-24 animate-pulse rounded-xl bg-muted/60" />
              <div className="h-12 w-24 animate-pulse rounded-xl bg-muted/60" />
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl border bg-muted/30" />
        ))}
      </div>
    </div>
  );
}
