import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function MatchLoading() {
  return (
    <AppFrame>
      {/* Top Bar Skeleton */}
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
            <div className="h-5 w-44 bg-muted/20 rounded-lg animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-24 bg-muted/20 rounded-xl animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
          </div>
        </div>
      </header>

      {/* Main Content Skeleton */}
      <PageContainer className="gap-6 sm:gap-8 py-6 sm:py-8">
        {/* Context Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-pulse">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="h-4 w-32 bg-muted/25 rounded" />
              <div className="h-4 w-4 bg-muted/20 rounded-full" />
              <div className="h-4 w-24 bg-muted/20 rounded" />
            </div>
            <div className="h-3.5 w-48 bg-muted/15 rounded" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-20 rounded-xl bg-muted/20" />
            <div className="h-8 w-24 rounded-xl bg-muted/20" />
            <div className="h-8 w-24 rounded-xl bg-muted/20" />
          </div>
        </div>

        {/* Scoreboard Hero: Unified Card with Hairline Divider */}
        <div className="w-full rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] overflow-hidden shadow-xs animate-pulse">
          {/* Format Strip */}
          <div className="px-4 py-2.5 bg-muted/15 border-b border-border/40 flex items-center justify-between">
            <div className="h-4 w-28 bg-muted/25 rounded" />
            <div className="h-4 w-20 bg-muted/20 rounded" />
          </div>

          {/* Two Player Columns */}
          <div className="grid grid-cols-2 divide-x divide-border/40 p-5 sm:p-8">
            <div className="flex flex-col items-center gap-3 text-center pr-3 sm:pr-6">
              <div className="h-6 w-32 bg-muted/30 rounded-lg" />
              <div className="h-12 w-20 bg-muted/25 rounded-xl my-1" />
              <div className="h-4 w-24 bg-muted/15 rounded" />
            </div>
            <div className="flex flex-col items-center gap-3 text-center pl-3 sm:pl-6">
              <div className="h-6 w-32 bg-muted/30 rounded-lg" />
              <div className="h-12 w-20 bg-muted/25 rounded-xl my-1" />
              <div className="h-4 w-24 bg-muted/15 rounded" />
            </div>
          </div>
        </div>

        {/* Stats Strip Skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-border/40 bg-card/15 p-3.5 flex flex-col items-center gap-2 animate-pulse"
            >
              <div className="h-3 w-20 bg-muted/20 rounded" />
              <div className="h-6 w-16 bg-muted/30 rounded-md" />
            </div>
          ))}
        </div>

        {/* Throws Table Skeleton */}
        <div className="rounded-2xl border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/20">
          <div className="p-3 bg-muted/10 flex items-center justify-between">
            <div className="h-7 w-44 bg-muted/25 rounded-lg animate-pulse" />
            <div className="h-7 w-20 bg-muted/20 rounded-xl animate-pulse" />
          </div>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="p-3.5 flex items-center justify-between gap-4 animate-pulse">
              <div className="h-4 w-8 bg-muted/15 rounded" />
              <div className="h-4 w-24 bg-muted/20 rounded" />
              <div className="h-4 w-24 bg-muted/20 rounded" />
            </div>
          ))}
        </div>
      </PageContainer>
    </AppFrame>
  );
}
