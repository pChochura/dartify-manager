export default function ClubsLoading() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="h-16 border-b border-border/40 bg-card/20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
          <div className="h-5 w-32 bg-muted/20 rounded-lg animate-pulse" />
        </div>
      </div>

      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 md:p-8 flex flex-col gap-6">
        <div className="flex flex-col gap-2 animate-pulse">
          <div className="h-8 w-44 bg-muted/30 rounded-xl" />
          <div className="h-4 w-72 bg-muted/15 rounded-md" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-5 rounded-2xl bg-card/30 border border-border/40 h-44 flex flex-col justify-between">
              <div className="flex items-center gap-3">
                <div className="size-12 rounded-xl bg-muted/30" />
                <div className="flex flex-col gap-2">
                  <div className="h-4 w-32 bg-muted/30 rounded" />
                  <div className="h-3 w-20 bg-muted/15 rounded" />
                </div>
              </div>
              <div className="h-4 w-24 bg-muted/20 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
