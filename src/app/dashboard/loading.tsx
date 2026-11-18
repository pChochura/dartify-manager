import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function DashboardLoading() {
  return (
    <AppFrame>
      {/* Top Bar Skeleton matching AppHeader */}
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
            <div className="h-5 w-36 bg-muted/20 rounded-lg animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 sm:w-24 rounded-xl bg-muted/20 animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
          </div>
        </div>
      </header>

      {/* Main Content Skeleton matching PageContainer */}
      <PageContainer className="gap-8">
        {/* Page Heading Skeleton */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6 animate-pulse">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="h-3.5 w-32 bg-muted/20 rounded" />
            <div className="h-8 w-60 sm:w-80 bg-muted/30 rounded-xl" />
            <div className="h-4 w-72 sm:w-96 bg-muted/15 rounded-lg" />
          </div>
          <div className="h-9 w-36 rounded-xl bg-muted/25 shrink-0" />
        </div>

        {/* Tier 1 Underline Tabs Skeleton */}
        <div className="flex items-center gap-6 border-b border-border/40 pb-2">
          <div className="flex items-center gap-2 h-7 px-1 border-b-2 border-primary">
            <div className="size-4 rounded bg-primary/30 animate-pulse" />
            <div className="h-4 w-24 bg-muted/30 rounded animate-pulse" />
            <div className="h-4 w-6 rounded-full bg-primary/20 animate-pulse" />
          </div>
          <div className="flex items-center gap-2 h-7 px-1">
            <div className="size-4 rounded bg-muted/20 animate-pulse" />
            <div className="h-4 w-18 bg-muted/20 rounded animate-pulse" />
          </div>
          <div className="flex items-center gap-2 h-7 px-1">
            <div className="size-4 rounded bg-muted/20 animate-pulse" />
            <div className="h-4 w-16 bg-muted/20 rounded animate-pulse" />
          </div>
          <div className="flex items-center gap-2 h-7 px-1 hidden sm:flex">
            <div className="size-4 rounded bg-muted/20 animate-pulse" />
            <div className="h-4 w-28 bg-muted/20 rounded animate-pulse" />
          </div>
        </div>

        {/* View Switcher / Filter Chips Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-1.5">
            <div className="h-8 w-24 rounded-xl bg-card border border-border/60 shadow-xs" />
            <div className="h-8 w-20 rounded-xl bg-muted/20 border border-border/40" />
            <div className="h-8 w-20 rounded-xl bg-muted/20 border border-border/40" />
          </div>
          <div className="h-8 w-44 rounded-xl bg-muted/20 border border-border/40" />
        </div>

        {/* Tournament Cards Grid Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border/40 bg-card/25 p-5 sm:p-6 flex flex-col justify-between gap-5 animate-pulse"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="h-5 w-20 bg-muted/25 rounded-full" />
                  <div className="h-4 w-12 bg-muted/15 rounded" />
                </div>
                <div className="h-6 w-3/4 bg-muted/30 rounded-lg" />
                <div className="flex flex-col gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <div className="size-3.5 rounded bg-muted/20 shrink-0" />
                    <div className="h-3.5 w-1/2 bg-muted/15 rounded" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="size-3.5 rounded bg-muted/20 shrink-0" />
                    <div className="h-3.5 w-2/3 bg-muted/15 rounded" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="size-3.5 rounded bg-muted/20 shrink-0" />
                    <div className="h-3.5 w-1/3 bg-muted/15 rounded" />
                  </div>
                </div>
              </div>
              <div className="pt-3 border-t border-border/20 flex items-center justify-between">
                <div className="h-4 w-20 bg-muted/20 rounded" />
                <div className="h-8 w-24 bg-muted/20 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </PageContainer>
    </AppFrame>
  );
}
