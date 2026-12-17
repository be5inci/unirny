export default function ForumThreadLoading() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-5">
      <div className="h-5 w-28 animate-pulse rounded bg-muted" />
      <div className="rounded-xl border p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-full bg-muted" />
          <div className="space-y-1.5">
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          </div>
        </div>
        <div className="h-7 w-3/4 animate-pulse rounded bg-muted" />
        <div className="space-y-2">
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <div className="h-40 animate-pulse rounded-xl border bg-muted/30" />
    </div>
  );
}
