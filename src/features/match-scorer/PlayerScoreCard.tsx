interface PlayerScoreCardProps {
  name: string;
  score: number;
  legsWon: number;
  legsToWin: number;
  isActive: boolean;
  checkout: string | null;
}

export function PlayerScoreCard({ name, score, legsWon, legsToWin, isActive, checkout }: PlayerScoreCardProps) {
  return (
    <div
      className={`rounded-2xl p-3 sm:p-4 flex flex-col justify-between transition-colors border ${
        isActive ? 'border-primary/80 bg-primary/5 shadow-sm' : 'border-border/60 bg-card/40 opacity-70'
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <span className="font-bold text-xs sm:text-sm truncate">{name}</span>
        <span className={`w-2 h-2 shrink-0 ${isActive ? 'rounded-full bg-primary' : ''}`} />
      </div>

      <div className="py-2.5 sm:py-3.5 text-center">
        <div
          className={`font-mono font-black text-4xl sm:text-5xl tracking-tight ${
            isActive ? 'text-foreground' : 'text-muted-foreground/80'
          }`}
        >
          {score}
        </div>
      </div>

      <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-border/40 text-xs">
        <div className="flex items-center gap-1">
          {Array.from({ length: legsToWin }).map((_, idx) => (
            <span
              key={idx}
              className={`w-2 h-2 rounded-full ${idx < legsWon ? 'bg-primary' : 'bg-muted-foreground/20'}`}
            />
          ))}
        </div>

        {/* Fixed-height slot keeps the card height stable when no checkout exists */}
        <div className="h-5 flex items-center justify-end">
          {checkout ? (
            <span className="px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
              {checkout}
            </span>
          ) : (
            <span className="text-[10px] text-muted-foreground/40 font-mono">-</span>
          )}
        </div>
      </div>
    </div>
  );
}
