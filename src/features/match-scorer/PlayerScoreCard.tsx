'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { TooltipGuide } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { PlayerLiveStats } from '@/domain/match/stats';

interface PlayerScoreCardProps {
  name: string;
  profileId?: string;
  score: number;
  legsWon: number;
  legsToWin: number;
  isActive: boolean;
  checkout: string | null;
  stats?: PlayerLiveStats;
  isDoubles?: boolean;
  activeSlot?: 1 | 2;
  leadPlayerName?: string;
  secondPlayerName?: string;
  leadStats?: PlayerLiveStats;
  secondStats?: PlayerLiveStats;
}

export function PlayerScoreCard({
  name,
  profileId,
  score,
  legsWon,
  legsToWin,
  isActive,
  checkout,
  stats,
  isDoubles = false,
  activeSlot,
  leadPlayerName,
  secondPlayerName,
  leadStats,
  secondStats,
}: PlayerScoreCardProps) {
  const t = useTranslations('MatchScorer');

  return (
    <div
      className={`rounded-2xl p-2.5 sm:p-3.5 md:p-4 flex flex-col justify-between transition-all border min-w-0 ${
        isActive
          ? 'border-primary/70 bg-primary/10 shadow-xs'
          : 'border-border/50 bg-card/25'
      }`}
    >
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <TooltipGuide content={name} side="top">
          {profileId ? (
            <Link
              href={`/player/${profileId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-xs sm:text-sm truncate min-w-0 text-foreground hover:underline hover:text-primary transition-colors"
            >
              {name}
            </Link>
          ) : (
            <span className="font-bold text-xs sm:text-sm truncate min-w-0 text-foreground">
              {name}
            </span>
          )}
        </TooltipGuide>

        {isActive ? (
          <Badge
            variant="outline"
            className="border-primary/40 bg-primary/20 text-primary text-[10px] font-bold px-1.5 py-0.5 rounded-md gap-1 shrink-0 inline-flex items-center whitespace-nowrap"
          >
            <span className="size-1.5 rounded-full bg-primary shrink-0" />
            <span className="whitespace-nowrap">{t('throwing')}</span>
          </Badge>
        ) : (
          <Badge
            variant="outline"
            className="border-border/40 bg-muted/20 text-muted-foreground text-[10px] font-medium px-1.5 py-0.5 rounded-md shrink-0 inline-flex items-center whitespace-nowrap"
          >
            <span className="whitespace-nowrap">{t('waiting')}</span>
          </Badge>
        )}
      </div>

      {isDoubles && leadPlayerName && secondPlayerName && (
        <div className="flex items-center gap-1.5 pt-1.5 pb-0.5 text-[11px] overflow-hidden">
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-md truncate max-w-[110px] text-[10px] transition-colors',
              isActive && activeSlot === 1
                ? 'bg-primary/25 border border-primary/50 text-foreground font-bold shadow-xs'
                : 'text-muted-foreground bg-muted/20 border border-transparent'
            )}
            title={leadPlayerName}
          >
            A: {leadPlayerName}
          </span>
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-md truncate max-w-[110px] text-[10px] transition-colors',
              isActive && activeSlot === 2
                ? 'bg-primary/25 border border-primary/50 text-foreground font-bold shadow-xs'
                : 'text-muted-foreground bg-muted/20 border border-transparent'
            )}
            title={secondPlayerName}
          >
            B: {secondPlayerName}
          </span>
        </div>
      )}

      <div className="py-0.5 sm:py-1.5 md:py-2 text-center">
        <div
          className={`font-mono font-black text-3xl sm:text-4xl md:text-5xl lg:text-6xl tracking-tight ${
            isActive ? 'text-foreground' : 'text-muted-foreground/80'
          }`}
        >
          {score}
        </div>
      </div>

      {/* Live Match Metrics (Subtle, less prominent, decreased font size) */}
      <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground/60 px-0.5 pb-1">
        <span>
          {isDoubles && leadStats && secondStats ? (
            <span>
              A: <strong className="font-medium text-muted-foreground/90">{leadStats.threeDartAvg.toFixed(1)}</strong> • B: <strong className="font-medium text-muted-foreground/90">{secondStats.threeDartAvg.toFixed(1)}</strong>
            </span>
          ) : (
            <span>
              {t('avgShort')}: <strong className="font-medium text-muted-foreground/90">{stats ? stats.threeDartAvg.toFixed(1) : '0.0'}</strong>
            </span>
          )}
        </span>

        <TooltipGuide
          content={`${t('legDartsShort')}: ${stats?.currentLegDarts ?? 0} • ${t('totalDarts')}: ${stats?.dartsThrown ?? 0}`}
        >
          <span className="cursor-default">
            {t('dartsShort')}: <strong className="font-medium text-muted-foreground/90">{stats ? stats.currentLegDarts : 0}</strong>
          </span>
        </TooltipGuide>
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
