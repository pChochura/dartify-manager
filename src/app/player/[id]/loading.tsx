export default function PlayerProfileLoading() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header Skeleton */}
      <div className="h-14 border-b border-border/40 bg-card/20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
          <div className="h-5 w-36 bg-muted/20 rounded-lg animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-xl bg-muted/20 animate-pulse" />
        </div>
      </div>

      <div className="w-full max-w-5xl mx-auto p-4 sm:p-6 md:p-8 flex flex-col gap-6">
        {/* Player Hero Card Skeleton */}
        <div className="flex flex-col gap-6 animate-pulse">
          <div className="flex items-center gap-4">
            <div className="size-14 sm:size-16 rounded-2xl bg-muted/30 shrink-0" />
            <div className="flex flex-col gap-2">
              <div className="h-7 w-48 bg-muted/30 rounded-xl" />
              <div className="h-4 w-32 bg-muted/15 rounded-md" />
            </div>
          </div>

          <div className="grid grid-cols-1 min-[480px]:grid-cols-3 divide-y min-[480px]:divide-y-0 min-[480px]:divide-x divide-border/40 rounded-xl border border-border/40 bg-card/10 overflow-hidden">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center justify-center gap-1.5 p-3.5 sm:p-5 text-center">
                <div className="h-3 w-20 bg-muted/20 rounded" />
                <div className="h-7 w-16 bg-muted/30 rounded-md" />
              </div>
            ))}
          </div>
        </div>

        {/* Tabs Bar Skeleton */}
        <div className="flex items-center gap-4 border-b border-border/40 pb-2">
          <div className="h-8 w-28 bg-muted/25 rounded-xl animate-pulse" />
          <div className="h-8 w-28 bg-muted/15 rounded-xl animate-pulse" />
          <div className="h-8 w-28 bg-muted/15 rounded-xl animate-pulse" />
        </div>

        {/* Content Rows Skeleton */}
        <div className="rounded-2xl border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/30">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="p-4 sm:p-5 flex items-center justify-between gap-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-6 w-14 bg-muted/25 rounded-lg" />
                <div className="flex flex-col gap-1.5">
                  <div className="h-4 w-36 bg-muted/25 rounded" />
                  <div className="h-3 w-24 bg-muted/15 rounded" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-6 w-20 bg-muted/20 rounded-md" />
                <div className="size-8 rounded-xl bg-muted/20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
