import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function SettingsLoading() {
  return (
    <AppFrame>
      {/* Top Bar Skeleton */}
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
            <div className="h-5 w-24 bg-muted/20 rounded-lg animate-pulse" />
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
        <div className="flex flex-col gap-8 w-full pb-16">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/40 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="size-7 rounded-xl bg-muted/30 shrink-0" />
              <div className="flex flex-col gap-1.5">
                <div className="h-8 w-48 sm:w-64 bg-muted/30 rounded-xl" />
                <div className="h-4 w-60 sm:w-80 bg-muted/15 rounded-md" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-28 rounded-xl bg-muted/20" />
              <div className="h-9 w-28 rounded-xl bg-muted/20" />
            </div>
          </div>

          {/* Card 1: Audio Settings */}
          <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 p-5 sm:p-6 flex flex-col gap-5 animate-pulse">
            <div className="flex items-center justify-between pb-4 border-b border-border/40">
              <div className="flex items-center gap-3">
                <div className="size-5 rounded-lg bg-muted/30" />
                <div className="h-5 w-32 bg-muted/30 rounded" />
              </div>
              <div className="h-6 w-12 rounded-full bg-muted/20" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-10 rounded-xl bg-muted/20 border border-border/40" />
              ))}
            </div>
          </div>

          {/* Card 2: Haptics */}
          <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 p-5 sm:p-6 flex flex-col gap-5 animate-pulse">
            <div className="flex items-center justify-between pb-4 border-b border-border/40">
              <div className="flex items-center gap-3">
                <div className="size-5 rounded-lg bg-muted/30" />
                <div className="h-5 w-36 bg-muted/30 rounded" />
              </div>
              <div className="h-6 w-12 rounded-full bg-muted/20" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-12 rounded-xl bg-muted/20 border border-border/40" />
              ))}
            </div>
          </div>

          {/* Card 3: Events matrix */}
          <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 overflow-hidden divide-y divide-border/40 animate-pulse">
            <div className="p-4 bg-muted/10 flex items-center justify-between">
              <div className="h-5 w-40 bg-muted/30 rounded" />
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <div className="h-4 w-32 bg-muted/25 rounded" />
                  <div className="h-3 w-48 bg-muted/15 rounded" />
                </div>
                <div className="size-5 rounded-md bg-muted/20" />
              </div>
            ))}
          </div>
        </div>
      </PageContainer>
    </AppFrame>
  );
}
