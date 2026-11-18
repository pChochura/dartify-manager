import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function ClubPublicLoading() {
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
        <div className="flex flex-col gap-8 w-full">
          {/* Back link */}
          <div className="h-4 w-28 bg-muted/20 rounded animate-pulse" />

          {/* Club Hero Card Skeleton */}
          <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 p-6 sm:p-8 flex flex-col gap-6 animate-pulse">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="size-16 sm:size-20 rounded-2xl bg-muted/30 border border-border/40 shrink-0" />
                <div className="flex flex-col gap-2">
                  <div className="h-8 w-48 sm:w-72 bg-muted/30 rounded-xl" />
                  <div className="h-4 w-36 sm:w-48 bg-muted/15 rounded-md" />
                </div>
              </div>
              <div className="h-9 w-32 rounded-xl bg-muted/25 self-start sm:self-auto shrink-0" />
            </div>

            {/* Description lines */}
            <div className="flex flex-col gap-2 pt-2 border-t border-border/30">
              <div className="h-3.5 w-full bg-muted/10 rounded" />
              <div className="h-3.5 w-3/4 bg-muted/10 rounded" />
            </div>

            {/* Verification notice bar */}
            <div className="h-10 rounded-xl bg-muted/20 border border-border/40" />
          </div>

          {/* Members Section Skeleton */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="h-6 w-36 bg-muted/25 rounded-lg animate-pulse" />
              <div className="h-10 w-full sm:w-64 rounded-xl bg-card/40 border border-border/50 animate-pulse" />
            </div>

            {/* Member Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl border border-border/40 bg-card/20 flex items-center justify-between gap-3 animate-pulse"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-9 rounded-full bg-muted/30 shrink-0" />
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="h-4 w-28 bg-muted/25 rounded" />
                      <div className="h-3 w-16 bg-muted/15 rounded" />
                    </div>
                  </div>
                  <div className="h-5 w-14 rounded-full bg-muted/20 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </PageContainer>
    </AppFrame>
  );
}
