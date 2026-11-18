import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function TournamentLoading() {
  return (
    <AppFrame>
      {/* Tournament Top Bar Skeleton */}
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
            <div className="h-5 w-40 bg-muted/20 rounded-lg animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
          </div>
        </div>
      </header>

      {/* Main Content Skeleton */}
      <PageContainer className="py-6 sm:py-8 gap-8">
        {/* Tournament Hero Card Skeleton */}
        <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 animate-pulse">
          <div className="flex flex-col gap-3 min-w-0">
            {/* Status Badge */}
            <div className="h-6 w-20 rounded-full bg-muted/25" />

            {/* Title */}
            <div className="h-8 w-56 sm:w-80 bg-muted/30 rounded-xl" />

            {/* Metadata (Venue, Date, Capacity) */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
              <div className="h-4 w-32 bg-muted/20 rounded" />
              <div className="h-4 w-28 bg-muted/15 rounded" />
              <div className="h-4 w-20 bg-muted/15 rounded" />
            </div>
          </div>

          {/* Action CTA Button */}
          <div className="h-9 w-32 rounded-xl bg-muted/25 shrink-0 self-start sm:self-auto" />
        </div>

        {/* Live Boards / Matches Section */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="h-6 w-36 bg-muted/25 rounded-lg animate-pulse" />
            <div className="h-6 w-20 bg-muted/15 rounded-md animate-pulse" />
          </div>

          {/* Board Cards Grid Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-border/40 bg-card/25 p-5 flex flex-col gap-4 animate-pulse"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-24 bg-muted/30 rounded-md" />
                  <div className="h-5 w-16 bg-muted/20 rounded-full" />
                </div>
                <div className="flex flex-col gap-2.5 py-2 border-y border-border/20">
                  <div className="flex items-center justify-between">
                    <div className="h-5 w-32 bg-muted/20 rounded" />
                    <div className="h-6 w-8 bg-muted/25 rounded" />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="h-5 w-32 bg-muted/20 rounded" />
                    <div className="h-6 w-8 bg-muted/25 rounded" />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div className="h-3.5 w-24 bg-muted/15 rounded" />
                  <div className="h-7 w-20 bg-muted/20 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageContainer>
    </AppFrame>
  );
}
