export default function ClubPublicLoading() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="h-16 border-b border-border/40 bg-card/20 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-xl bg-muted/30 animate-pulse" />
          <div className="h-5 w-32 bg-muted/20 rounded-lg animate-pulse" />
        </div>
      </div>

      <div className="w-full max-w-5xl mx-auto p-4 sm:p-6 md:p-8 flex flex-col gap-6 animate-pulse">
        <div className="h-6 w-24 bg-muted/20 rounded-lg" />

        <div className="p-6 sm:p-8 rounded-3xl bg-card/30 border border-border/40 flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <div className="size-16 sm:size-20 rounded-2xl bg-muted/30 shrink-0" />
            <div className="flex flex-col gap-2">
              <div className="h-8 w-48 bg-muted/30 rounded-xl" />
              <div className="h-4 w-36 bg-muted/15 rounded-md" />
            </div>
          </div>
          <div className="h-16 w-full bg-muted/10 rounded-xl" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-card/20 border border-border/30 p-3 flex items-center gap-3">
              <div className="size-10 rounded-full bg-muted/30 shrink-0" />
              <div className="flex flex-col gap-1.5 flex-1">
                <div className="h-4 w-28 bg-muted/25 rounded" />
                <div className="h-3 w-16 bg-muted/15 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
