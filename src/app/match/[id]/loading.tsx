export default function MatchLoading() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Bar Skeleton */}
      <div className="h-14 border-b border-border/40 bg-card/20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
          <div className="h-5 w-44 bg-muted/20 rounded-lg animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-20 bg-muted/20 rounded-xl animate-pulse" />
        </div>
      </div>

      <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 md:p-8 flex flex-col gap-6">
        {/* Scoreboard Hero Skeleton */}
        <div className="rounded-3xl border border-border/40 bg-card/20 p-5 sm:p-8 grid grid-cols-7 items-center gap-3 animate-pulse">
          <div className="col-span-3 rounded-2xl border border-border/30 bg-card/30 p-4 flex flex-col gap-3">
            <div className="h-5 w-28 bg-muted/30 rounded" />
            <div className="h-10 w-20 bg-muted/20 rounded-lg mt-2" />
          </div>

          <div className="col-span-1 flex flex-col items-center justify-center gap-1.5 text-center">
            <div className="h-4 w-8 bg-muted/25 rounded" />
            <div className="h-3 w-12 bg-muted/15 rounded" />
          </div>

          <div className="col-span-3 rounded-2xl border border-border/30 bg-card/30 p-4 flex flex-col gap-3">
            <div className="h-5 w-28 bg-muted/30 rounded" />
            <div className="h-10 w-20 bg-muted/20 rounded-lg mt-2" />
          </div>
        </div>

        {/* Stats Strip Skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-border/40 bg-card/15 p-3 flex flex-col items-center gap-2 animate-pulse"
            >
              <div className="h-3 w-20 bg-muted/20 rounded" />
              <div className="h-5 w-16 bg-muted/30 rounded" />
            </div>
          ))}
        </div>

        {/* Throws Table Skeleton */}
        <div className="rounded-2xl border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/20">
          <div className="p-3 bg-muted/10 flex items-center justify-between">
            <div className="h-4 w-28 bg-muted/25 rounded animate-pulse" />
            <div className="h-7 w-20 bg-muted/20 rounded-xl animate-pulse" />
          </div>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-3.5 flex items-center justify-between gap-4 animate-pulse">
              <div className="h-4 w-12 bg-muted/15 rounded" />
              <div className="h-5 w-24 bg-muted/20 rounded" />
              <div className="h-5 w-24 bg-muted/20 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
