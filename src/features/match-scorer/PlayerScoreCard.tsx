'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { TooltipGuide } from '@/components/ui/tooltip';
import type { PlayerLiveStats } from '@/domain/match/stats';

interface PlayerScoreCardProps {
  name: string;
  score: number;
  legsWon: number;
  legsToWin: number;
  isActive: boolean;
  checkout: string | null;
  stats?: PlayerLiveStats;
}

export function PlayerScoreCard({
  name,
  score,
  legsWon,
  legsToWin,
  isActive,
  checkout,
  stats,
}: PlayerScoreCardProps) {
  const t = useTranslations('MatchScorer');

  return (
    <div
      className={`rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between transition-all border min-w-0 ${
        isActive
          ? 'border-primary/70 bg-primary/10 shadow-xs'
          : 'border-border/50 bg-card/25'
      }`}
    >
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <TooltipGuide content={name} side="top">
          <span className="font-bold text-xs sm:text-sm truncate min-w-0 text-foreground">
            {name}
          </span>
        </TooltipGuide>

        {isActive ? (
          <Badge
            variant="outline"
            className="border-primary/40 bg-primary/20 text-primary text-[10px] font-bold px-1.5 py-0.5 rounded-md gap-1 shrink-0"
          >
            <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
            <span>{t('throwing')}</span>
          </Badge>
        ) : (
          <Badge
            variant="outline"
            className="border-border/40 bg-muted/20 text-muted-foreground text-[10px] font-medium px-1.5 py-0.5 rounded-md shrink-0"
          >
            <span>{t('waiting')}</span>
          </Badge>
        )}
      </div>

      <div className="py-1.5 sm:py-2 text-center">
        <div
          className={`font-mono font-black text-4xl sm:text-5xl md:text-6xl tracking-tight ${
            isActive ? 'text-foreground' : 'text-muted-foreground/80'
          }`}
        >
          {score}
        </div>
      </div>

      {/* Live Match Metrics */}
      <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground px-0.5 pb-2">
        <div className="flex items-center gap-1 min-w-0">
          <span className="text-[10px] uppercase font-sans text-muted-foreground/70 font-semibold tracking-wider">
            {t('avgShort')}
          </span>
          <span className="font-bold text-foreground">
            {stats ? stats.threeDartAvg.toFixed(1) : '0.0'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <TooltipGuide
            content={`${t('legDartsShort')}: ${stats?.currentLegDarts ?? 0} • ${t('totalDarts')}: ${stats?.dartsThrown ?? 0}`}
          >
            <div className="flex items-center gap-1 cursor-default">
              <span className="text-[10px] uppercase font-sans text-muted-foreground/70 font-semibold tracking-wider">
                {t('dartsShort')}
              </span>
              <span className="font-semibold text-foreground/90">
                {stats ? stats.currentLegDarts : 0}
                <span className="text-muted-foreground/50 text-[10px] font-normal ml-0.5">
                  ({stats ? stats.dartsThrown : 0})
                </span>
              </span>
            </div>
          </TooltipGuide>
        </div>
      </div>

      <div className="flex items-center justify-between gap-1 pt-2 border-t border-border/30 text-xs">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: legsToWin }).map((_, idx) => (
            <span
              key={idx}
              className={`size-2 sm:size-2.5 rounded-full transition-colors ${
                idx < legsWon
                  ? 'bg-primary'
                  : 'bg-muted/30 border border-border/50'
              }`}
            />
          ))}
        </div>

        {/* Fixed-height slot keeps the card height stable when no checkout exists */}
        <div className="h-5 flex items-center justify-end">
          {checkout ? (
            <span className="px-2 py-0.5 rounded-md bg-primary/15 border border-primary/30 text-primary font-mono text-[10px] sm:text-xs font-bold">
              {checkout}
            </span>
          ) : (
            <span className="text-[10px] text-muted-foreground/30 font-mono">-</span>
          )}
        </div>
      </div>
    </div>
  );
}
