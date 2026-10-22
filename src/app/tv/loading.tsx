import { AppFrame, PageContainer } from '@/components/AppLayout';

export default function TVLoading() {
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
          </div>
        </div>
      </header>

      {/* Main Content Skeleton */}
      <PageContainer className="gap-6 flex-1">
        <div className="min-h-[82vh] flex flex-col justify-between w-full gap-8 py-2 animate-pulse">
          {/* Top Standby Bar */}
          <div className="flex items-center justify-between gap-4 pb-2 border-b border-border/40">
            <div className="flex items-center gap-3">
              <div className="size-6 rounded-lg bg-muted/30" />
              <div className="flex flex-col gap-1">
                <div className="h-5 w-44 bg-muted/30 rounded" />
                <div className="h-3.5 w-60 bg-muted/15 rounded" />
              </div>
            </div>
            <div className="h-9 w-28 rounded-xl bg-muted/20" />
          </div>

          {/* 2-Column TV Connect Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start flex-1">
            {/* Column 1: QR Code & Pairing */}
            <div className="rounded-3xl border border-border/50 bg-card/40 p-6 sm:p-8 flex flex-col items-center justify-between text-center gap-6">
              <div className="flex flex-col items-center gap-2">
                <div className="size-6 rounded-lg bg-muted/30 mb-1" />
                <div className="h-6 w-40 bg-muted/30 rounded-lg" />
                <div className="h-4 w-56 bg-muted/15 rounded" />
              </div>

              {/* QR Code placeholder */}
              <div className="size-[200px] rounded-2xl bg-muted/20 border border-border/40 flex items-center justify-center" />

              {/* Pairing code display */}
              <div className="flex flex-col items-center gap-2 w-full">
                <div className="h-3 w-24 bg-muted/20 rounded" />
                <div className="h-12 w-48 rounded-2xl bg-muted/30 border border-border/40" />
              </div>
            </div>

            {/* Column 2: Direct Entry / My Tournaments */}
            <div className="rounded-3xl border border-border/50 bg-card/40 p-6 sm:p-8 flex flex-col justify-start gap-5">
              <div className="flex flex-col gap-2">
                <div className="h-6 w-36 bg-muted/30 rounded-lg" />
                <div className="h-4 w-52 bg-muted/15 rounded" />
              </div>

              <div className="h-11 w-full rounded-xl bg-background/50 border border-border/60" />

              {/* Tournament list skeleton */}
              <div className="flex flex-col gap-3 pt-4 border-t border-border/40">
                <div className="h-4 w-32 bg-muted/25 rounded" />
                <div className="flex flex-col gap-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl border border-border/40 bg-muted/10 flex items-center justify-between gap-3"
                    >
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="h-4 w-36 bg-muted/25 rounded" />
                        <div className="h-3 w-20 bg-muted/15 rounded" />
                      </div>
                      <div className="h-8 w-24 rounded-lg bg-muted/20 shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </PageContainer>
    </AppFrame>
  );
}
