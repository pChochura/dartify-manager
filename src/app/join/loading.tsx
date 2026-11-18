import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function JoinLoading() {
  return (
    <AppFrame>
      {/* Top Bar Skeleton */}
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
            <div className="h-5 w-32 bg-muted/20 rounded-lg animate-pulse" />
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
          <div className="h-8 w-56 sm:w-80 bg-muted/30 rounded-xl animate-pulse" />
          <div className="h-4 w-72 sm:w-96 bg-muted/15 rounded-lg animate-pulse" />
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col gap-4 animate-pulse">
          <div className="h-11 w-full max-w-md rounded-xl bg-card/40 border border-border/60" />

          {/* Filter Pills Strip */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="h-8 w-24 rounded-xl bg-card/60 border border-border/50" />
            <div className="h-8 w-24 rounded-xl bg-muted/20 border border-border/40" />
            <div className="h-8 w-24 rounded-xl bg-muted/20 border border-border/40" />
          </div>
        </div>

        {/* Tournament Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border/50 bg-card/25 p-5 sm:p-6 flex flex-col justify-between gap-5 animate-pulse"
            >
              <div className="flex flex-col gap-3">
                {/* Status indicator row */}
                <div className="flex items-center justify-between">
                  <div className="h-5 w-20 bg-muted/25 rounded-full" />
                  <div className="h-4 w-12 bg-muted/15 rounded" />
                </div>
                {/* Title */}
                <div className="h-6 w-3/4 bg-muted/30 rounded-lg" />
                {/* Metadata */}
                <div className="flex flex-col gap-2 pt-1">
                  <div className="h-3.5 w-1/2 bg-muted/15 rounded" />
                  <div className="h-3.5 w-2/3 bg-muted/15 rounded" />
                </div>
              </div>

              {/* Bottom metadata + Action */}
              <div className="pt-3 border-t border-border/20 flex items-center justify-between">
                <div className="h-4 w-20 bg-muted/20 rounded" />
                <div className="h-4 w-16 bg-muted/20 rounded" />
              </div>
            </div>
          ))}
        </div>
      </PageContainer>
    </AppFrame>
  );
}
