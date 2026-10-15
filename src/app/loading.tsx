export default function RootLoading() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Bar Skeleton */}
      <div className="h-14 border-b border-border/40 bg-card/20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
          <div className="h-5 w-28 bg-muted/20 rounded-lg animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-xl bg-muted/20 animate-pulse" />
          <div className="size-8 rounded-xl bg-muted/20 animate-pulse" />
        </div>
      </div>

      {/* Main Content Skeleton */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 md:p-8 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-5">
          <div className="flex flex-col gap-2">
            <div className="h-7 w-52 bg-muted/30 rounded-xl animate-pulse" />
            <div className="h-4 w-72 bg-muted/15 rounded-lg animate-pulse" />
          </div>
          <div className="h-9 w-32 bg-muted/25 rounded-xl animate-pulse" />
        </div>

        {/* Cards Grid Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border/40 bg-card/15 p-5 flex flex-col gap-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-5 w-32 bg-muted/25 rounded-lg" />
                <div className="h-5 w-16 bg-muted/20 rounded-md" />
              </div>
              <div className="flex flex-col gap-2 pt-2 border-t border-border/20">
                <div className="h-4 w-full bg-muted/15 rounded" />
                <div className="h-4 w-3/4 bg-muted/10 rounded" />
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-border/20 mt-auto">
                <div className="h-4 w-20 bg-muted/15 rounded" />
                <div className="h-7 w-20 bg-muted/20 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
