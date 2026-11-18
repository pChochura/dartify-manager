import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function PlayerProfileLoading() {
  return (
    <AppFrame>
      {/* Top Bar Skeleton */}
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
            <div className="h-5 w-36 bg-muted/20 rounded-lg animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
          </div>
        </div>
      </header>

      {/* Main Content Skeleton */}
      <PageContainer className="gap-6 py-6 sm:py-8">
        {/* Player Hero Card Skeleton */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 p-5 sm:p-7 flex flex-col gap-6 animate-pulse">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="size-14 sm:size-16 rounded-2xl bg-muted/30 border border-border/40 shrink-0" />
              <div className="flex flex-col gap-2">
                <div className="h-7 sm:h-8 w-44 sm:w-60 bg-muted/30 rounded-xl" />
                <div className="flex items-center gap-2">
                  <div className="h-4 w-20 bg-muted/20 rounded-md" />
                  <div className="h-4 w-28 bg-muted/15 rounded-md" />
                </div>
              </div>
            </div>
            <div className="size-9 rounded-xl bg-muted/20 self-start sm:self-auto shrink-0" />
          </div>

          {/* 4-Column Career Metrics Strip */}
          <div className="flex items-stretch divide-x divide-border/40 rounded-xl border border-border/40 bg-card/10 overflow-x-auto stylized-scrollbar">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex-1 min-w-[80px] flex flex-col items-center justify-center gap-1.5 p-3.5 sm:p-4 text-center">
                <div className="h-7 w-14 bg-muted/30 rounded-md" />
                <div className="h-3 w-16 bg-muted/20 rounded" />
              </div>
            ))}
          </div>
        </div>

        {/* Tier 1 Underline Tabs Skeleton */}
        <div className="flex items-center gap-6 border-b border-border/40 pb-2">
          <div className="h-7 w-28 bg-muted/25 rounded-lg animate-pulse" />
          <div className="h-7 w-24 bg-muted/15 rounded-lg animate-pulse" />
          <div className="h-7 w-20 bg-muted/15 rounded-lg animate-pulse" />
          <div className="h-7 w-20 bg-muted/15 rounded-lg animate-pulse" />
        </div>

        {/* Content Rows Skeleton */}
        <div className="w-full rounded-2xl border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/30">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="p-4 sm:p-5 flex items-center justify-between gap-4 animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-6 w-16 bg-muted/25 rounded-lg" />
                <div className="flex flex-col gap-1.5">
                  <div className="h-4 w-36 sm:w-48 bg-muted/25 rounded" />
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
      </PageContainer>
    </AppFrame>
  );
}
