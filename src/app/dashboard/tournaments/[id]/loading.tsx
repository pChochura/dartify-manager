export default function TournamentDashboardLoading() {
  return (
    <div className="flex flex-col min-h-screen w-full bg-background text-foreground select-none">
      {/* 1. Global Site Top Bar Skeleton (Full Width) */}
      <header className="sticky top-0 z-50 h-16 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="flex h-full w-full items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Back button + Dartify Logo + Context Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="size-9 rounded-xl bg-muted/25 animate-pulse shrink-0" />
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-xl bg-muted/30 animate-pulse shrink-0" />
              <div className="h-5 w-20 sm:w-24 bg-muted/25 rounded-lg animate-pulse hidden xs:block" />
            </div>
            <div className="h-4 w-px bg-border/60 mx-1 hidden sm:block shrink-0" />
            <div className="h-4 w-28 sm:w-44 bg-muted/20 rounded-lg animate-pulse hidden sm:block truncate" />
          </div>

          {/* Right: TV View Button + Language & Theme */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="h-9 w-24 sm:w-28 rounded-xl bg-muted/20 border border-border/40 animate-pulse hidden sm:block" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse hidden sm:block" />
            <div className="size-9 rounded-xl bg-muted/20 animate-pulse" />
          </div>
        </div>
      </header>

      {/* 2. Secondary Live Info & Command Bar Skeleton (Full Width) */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] sm:top-[calc(4rem+env(safe-area-inset-top,0px))] z-40 h-11 sm:h-12 w-full border-b border-border/40 bg-card/25 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
        {/* Left: LIVE Badge + Division Dropdown + Pacing Stats */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-5 w-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 animate-pulse shrink-0" />
          <div className="h-8 w-24 sm:w-32 rounded-xl bg-muted/20 border border-border/40 animate-pulse shrink-0" />
          <div className="hidden md:flex items-center gap-2 border-l border-border/40 pl-3">
            <div className="h-4 w-16 bg-muted/25 rounded animate-pulse" />
            <div className="size-1 rounded-full bg-muted/40" />
            <div className="h-4 w-20 bg-muted/20 rounded animate-pulse" />
          </div>
        </div>

        {/* Right: Auto-Assign Toggle + More Actions Button */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-8 w-10 sm:w-28 rounded-lg bg-muted/20 border border-border/40 animate-pulse" />
          <div className="size-8 rounded-lg bg-card/40 border border-border/50 animate-pulse" />
        </div>
      </div>

      {/* 3. Main Shell Layout: Left Rail + Active Tab Canvas */}
      <div className="flex w-full flex-1 min-h-[calc(100vh-7rem)]">
        {/* Left Side Navigation Rail Skeleton (Desktop) */}
        <aside className="hidden sm:flex flex-col items-center justify-between w-14 sm:w-16 h-[calc(100vh-7rem)] sticky top-[calc(7rem+env(safe-area-inset-top,0px))] border-r border-border/40 bg-background/50 backdrop-blur-md py-3 shrink-0">
          {/* Top Tabs */}
          <div className="flex flex-col items-center gap-2.5 w-full px-2">
            {/* Active Tab (Target/Boards) */}
            <div className="size-10 rounded-xl bg-card border border-border/60 shadow-xs flex items-center justify-center animate-pulse relative">
              <span className="absolute -left-2 top-2 bottom-2 w-1 bg-primary rounded-r-full" />
              <div className="size-5 rounded-lg bg-primary/20" />
            </div>
            {/* Inactive Tab 2 (Bracket) */}
            <div className="size-10 rounded-xl bg-muted/15 flex items-center justify-center animate-pulse">
              <div className="size-5 rounded-lg bg-muted/25" />
            </div>
            {/* Inactive Tab 3 (Roster) */}
            <div className="size-10 rounded-xl bg-muted/15 flex items-center justify-center animate-pulse">
              <div className="size-5 rounded-lg bg-muted/25" />
            </div>
          </div>

          {/* Bottom Settings Link */}
          <div className="flex flex-col items-center gap-2 w-full px-2">
            <div className="size-10 rounded-xl bg-muted/15 flex items-center justify-center animate-pulse">
              <div className="size-5 rounded-lg bg-muted/25" />
            </div>
          </div>
        </aside>

        {/* Tab Content Canvas */}
        <main className="flex-1 min-w-0 p-3 sm:p-5 md:p-6 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:pb-8 flex flex-col">
          <div className="flex flex-col gap-4 w-full min-w-0">
            {/* Two-column layout: Boards Table (Left) + Live Rail (Right) */}
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              {/* Right Live Rail Skeleton */}
              <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-28 lg:order-2">
                {/* Attention Card Skeleton */}
                <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-xs overflow-hidden animate-pulse">
                  <div className="flex items-center justify-between border-b border-border/40 px-3.5 py-2.5">
                    <div className="h-4 w-24 bg-muted/25 rounded" />
                    <div className="h-4 w-6 bg-muted/20 rounded-full" />
                  </div>
                  <div className="p-3.5 flex items-center gap-2">
                    <div className="size-4 rounded-full bg-emerald-500/20" />
                    <div className="h-3.5 w-36 bg-muted/20 rounded" />
                  </div>
                </div>

                {/* Queue Card Skeleton */}
                <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-xs overflow-hidden animate-pulse">
                  <div className="flex items-center justify-between border-b border-border/40 px-3.5 py-2.5">
                    <div className="h-4 w-28 bg-muted/25 rounded" />
                    <div className="h-4 w-6 bg-muted/20 rounded-full" />
                  </div>
                  <div className="divide-y divide-border/30">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="p-3 flex items-center justify-between gap-2">
                        <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                          <div className="h-3.5 w-24 bg-muted/25 rounded" />
                          <div className="h-3 w-32 bg-muted/15 rounded" />
                        </div>
                        <div className="h-7 w-16 bg-muted/20 rounded-lg shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              </aside>

              {/* Left Column: Boards Toolbar and Full-Width Rows */}
              <div className="flex min-w-0 flex-col gap-3 lg:order-1">
                {/* Boards Toolbar Header */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-1">
                  <div className="flex items-center gap-2 animate-pulse">
                    <div className="size-4 rounded bg-muted/30" />
                    <div className="h-4 w-28 bg-muted/25 rounded" />
                  </div>

                  <div className="flex items-center gap-2 ml-auto shrink-0 flex-wrap animate-pulse">
                    {/* Sort Pills Skeleton */}
                    <div className="flex items-center gap-1.5">
                      <div className="h-8 w-16 rounded-xl bg-card border border-border/60 shadow-xs" />
                      <div className="h-8 w-20 rounded-xl bg-muted/20 border border-border/40" />
                    </div>

                    {/* Add Board Button Skeleton */}
                    <div className="h-8 w-24 rounded-xl bg-muted/20 border border-border/40" />

                    {/* Count */}
                    <div className="h-4 w-14 bg-muted/15 rounded" />
                  </div>
                </div>

                {/* Full-Width Board Rows Skeleton */}
                <div className="w-full rounded-2xl border border-border/40 bg-card/15 divide-y divide-border/40 overflow-hidden shadow-xs">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 animate-pulse"
                    >
                      {/* 1. Board Number + Status */}
                      <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0 min-w-[110px] sm:min-w-[130px]">
                        <div className="h-5 w-7 rounded bg-muted/30" />
                        <div className="flex items-center gap-1.5">
                          <div className={`size-2 rounded-full ${i % 2 === 0 ? 'bg-emerald-500/40' : 'bg-muted/40'}`} />
                          <div className="h-3.5 w-12 rounded bg-muted/20" />
                        </div>
                      </div>

                      {/* 2. Match Details */}
                      <div className="flex flex-col min-w-0 flex-1 justify-center px-1 sm:px-2 gap-1.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-4 w-20 sm:w-28 rounded bg-muted/25" />
                          <div className="h-4 w-8 rounded bg-primary/20 shrink-0" />
                          <div className="h-4 w-20 sm:w-28 rounded bg-muted/25" />
                        </div>
                        <div className="h-3 w-28 sm:w-36 rounded bg-muted/15" />
                      </div>

                      {/* 3. More Action Button */}
                      <div className="size-8 rounded-xl bg-muted/20 shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Skeleton */}
      <nav className="fixed bottom-0 left-0 right-0 h-[calc(3.5rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] border-t border-border/40 bg-background/95 backdrop-blur-xl flex items-center justify-around px-2 z-40 sm:hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-1 flex-1 py-1 animate-pulse">
            <div className="size-5 rounded-lg bg-muted/25" />
            <div className="h-2 w-10 rounded bg-muted/20" />
          </div>
        ))}
      </nav>
    </div>
  );
}
