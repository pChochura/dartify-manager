export default function TournamentLoading() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Tournament Top Bar Skeleton */}
      <div className="h-14 border-b border-border/40 bg-card/20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
          <div className="h-5 w-40 bg-muted/20 rounded-lg animate-pulse" />
          <div className="h-5 w-20 bg-muted/15 rounded-md animate-pulse hidden sm:block" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 bg-muted/20 rounded-xl animate-pulse" />
          <div className="size-8 rounded-xl bg-muted/20 animate-pulse" />
        </div>
      </div>

      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 md:p-8 flex flex-col gap-8">
        {/* Perspective Switcher Strip Skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-4">
          <div className="flex flex-col gap-1.5">
            <div className="h-4 w-28 bg-muted/25 rounded animate-pulse" />
            <div className="h-3 w-48 bg-muted/15 rounded animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-32 bg-muted/30 rounded-xl animate-pulse" />
            <div className="h-9 w-32 bg-muted/15 rounded-xl animate-pulse" />
          </div>
        </div>

        {/* Board Cards Grid Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border/40 bg-card/15 p-5 flex flex-col gap-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-5 w-24 bg-muted/30 rounded-md" />
                <div className="h-5 w-16 bg-muted/20 rounded-md" />
              </div>
              <div className="flex flex-col gap-3 py-2 border-y border-border/20">
                <div className="flex items-center justify-between">
                  <div className="h-5 w-32 bg-muted/20 rounded" />
                  <div className="h-6 w-10 bg-muted/25 rounded" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="h-5 w-32 bg-muted/20 rounded" />
                  <div className="h-6 w-10 bg-muted/25 rounded" />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <div className="h-4 w-24 bg-muted/15 rounded" />
                <div className="h-8 w-24 bg-muted/20 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
