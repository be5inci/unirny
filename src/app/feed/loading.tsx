export default function FeedLoading() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sol Mini Profil Sidebar */}
        <aside className="lg:col-span-4 space-y-6 hidden lg:block">
          <div className="rounded-2xl border bg-card p-5 space-y-4">
            <div className="flex flex-col items-center space-y-3">
              <div className="h-20 w-20 rounded-full bg-muted" />
              <div className="h-4 w-32 rounded bg-muted" />
              <div className="h-3 w-24 rounded bg-muted" />
            </div>
            <div className="grid grid-cols-3 gap-2 py-3 px-2 rounded-xl bg-muted/40">
              <div className="h-10 rounded bg-muted" />
              <div className="h-10 rounded bg-muted" />
              <div className="h-10 rounded bg-muted" />
            </div>
            <div className="h-9 w-full rounded-lg bg-muted" />
          </div>
        </aside>

        {/* Ana Akış */}
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-2">
            <div className="h-8 w-44 rounded-lg bg-muted" />
            <div className="h-4 w-72 max-w-full rounded bg-muted" />
          </div>

          {/* Sekmeler ve Kategori Hapları */}
          <div className="space-y-3">
            <div className="h-12 w-full rounded-xl bg-muted/60" />
            <div className="flex gap-2 overflow-hidden">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-8 w-20 shrink-0 rounded-full bg-muted" />
              ))}
            </div>
          </div>

          {/* Gönderi Oluşturma Kutusu */}
          <div className="rounded-2xl border bg-card p-5 space-y-3">
            <div className="flex gap-3">
              <div className="h-10 w-10 rounded-full bg-muted shrink-0" />
              <div className="flex-1 h-24 rounded-xl bg-muted" />
            </div>
            <div className="flex justify-between items-center pt-2 border-t">
              <div className="flex gap-2">
                <div className="h-8 w-16 rounded-lg bg-muted" />
                <div className="h-8 w-16 rounded-lg bg-muted" />
              </div>
              <div className="h-9 w-24 rounded-lg bg-muted" />
            </div>
          </div>

          {/* Gönderi Kartları */}
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-2xl border bg-card p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-muted shrink-0" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-36 rounded bg-muted" />
                    <div className="h-3 w-20 rounded bg-muted" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="h-4 w-full rounded bg-muted" />
                  <div className="h-4 w-5/6 rounded bg-muted" />
                </div>
                <div className="flex justify-between pt-3 border-t">
                  <div className="flex gap-3">
                    <div className="h-8 w-16 rounded-lg bg-muted" />
                    <div className="h-8 w-16 rounded-lg bg-muted" />
                  </div>
                  <div className="h-8 w-20 rounded-lg bg-muted" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
