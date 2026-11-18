import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function ClubsLoading() {
  return (
    <AppFrame>
      {/* Top Bar Skeleton */}
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
            <div className="h-5 w-28 bg-muted/20 rounded-lg animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
          </div>
        </div>
      </header>

      {/* Main Content Skeleton */}
      <PageContainer className="gap-8">
        {/* Page Heading Skeleton */}
        <div className="flex flex-col gap-2">
          <div className="h-8 w-48 sm:w-64 bg-muted/30 rounded-xl animate-pulse" />
          <div className="h-4 w-72 sm:w-96 bg-muted/15 rounded-lg animate-pulse" />
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="h-11 w-full max-w-md rounded-xl bg-card/40 border border-border/60 animate-pulse" />
          <div className="flex items-center gap-1.5 self-start sm:self-auto">
            <div className="h-8 w-24 rounded-xl bg-card/60 border border-border/50 animate-pulse" />
            <div className="h-8 w-24 rounded-xl bg-muted/20 border border-border/40 animate-pulse" />
          </div>
        </div>

        {/* Club Cards Grid Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border/50 bg-card/25 p-5 sm:p-6 flex flex-col justify-between gap-5 animate-pulse"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-muted/30 border border-border/40 shrink-0" />
                  <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                    <div className="h-5 w-3/4 bg-muted/30 rounded-lg" />
                    <div className="h-3.5 w-1/2 bg-muted/15 rounded" />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="h-3 w-full bg-muted/10 rounded" />
                  <div className="h-3 w-4/5 bg-muted/10 rounded" />
                </div>
              </div>

              <div className="pt-3 border-t border-border/20 flex items-center justify-between">
                <div className="h-4 w-24 bg-muted/20 rounded" />
                <div className="h-4 w-20 bg-muted/20 rounded" />
              </div>
            </div>
          ))}
        </div>
      </PageContainer>
    </AppFrame>
  );
}
