export default function MessagesLoading() {
  return (
    <div className="container mx-auto max-w-6xl px-4 py-6">
      <div className="grid h-[calc(100dvh-10rem)] grid-cols-1 overflow-hidden rounded-2xl border border-black/5 dark:border-white/8 bg-card md:grid-cols-12">
        <div className="border-r border-black/5 dark:border-white/8 p-4 space-y-3 md:col-span-4">
          <div className="h-6 w-28 animate-pulse rounded bg-muted" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-muted/60" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 py-1.5">
              <div className="h-11 w-11 animate-pulse rounded-full bg-muted" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
                <div className="h-3 w-40 animate-pulse rounded bg-muted/70" />
              </div>
            </div>
          ))}
        </div>
        <div className="hidden md:flex md:col-span-8 flex-col justify-between p-6">
          <div className="h-10 w-48 animate-pulse rounded-xl bg-muted/60" />
          <div className="h-12 w-full animate-pulse rounded-2xl bg-muted/50" />
        </div>
      </div>
    </div>
  );
}
