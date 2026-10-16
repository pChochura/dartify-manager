'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Clock, Target, Flame, CheckCircle2 } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import type { TournamentRemainingTimeEstimate } from '@/domain/tournament/remaining-time';
import { cn } from '@/lib/utils';

export interface TournamentPacingStripProps {
  estimate: TournamentRemainingTimeEstimate;
  className?: string;
}

export function TournamentPacingStrip({ estimate, className }: TournamentPacingStripProps) {
  const t = useTranslations('Tournament.boardMonitor');

  const {
    isCompleted,
    totalMatches,
    completedMatches,
    remainingMatches,
    progressPercent,
    hours,
    minutes,
    estimatedRoundsRemaining,
    averageMinutesPerMatch,
    activeBoardsCount,
    totalBoardsCount,
    estimatedCompletionDate,
  } = estimate;

  // Format remaining time string
  const remainingTimeString = isCompleted
    ? t('remainingTimeCompleted')
    : hours > 0
    ? t('remainingTimeValueHoursMinutes', { hours, minutes })
    : t('remainingTimeValueMinutes', { minutes });

  // Format estimated finish wall-clock time
  const formattedCompletionTime = estimatedCompletionDate
    ? estimatedCompletionDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    : null;

  return (
    <div
      className={cn(
        'rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-4 sm:p-5 shadow-xs flex flex-col gap-3.5',
        className
      )}
    >
      {/* Top Header Row with Status Tag */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <Clock className="size-4 text-primary shrink-0" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('pacingStripTitle')}
          </h3>
        </div>

        {/* Live Wall-Clock ETA Badge */}
        {!isCompleted && formattedCompletionTime && (
          <Badge
            variant="outline"
            className="font-mono text-[11px] font-semibold border-primary/30 text-primary bg-primary/10 gap-1.5 px-2.5 py-0.5 rounded-lg"
          >
            <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse shrink-0" />
            <span>{t('estimatedCompletionTime', { time: formattedCompletionTime })}</span>
          </Badge>
        )}
      </div>

      {/* Metric Stacking in Columns - Divided Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-border/40 py-1.5 sm:py-2.5">
        {/* Metric 1: Czas (Time Remaining) */}
        <div className="flex flex-col items-center justify-center text-center p-2.5 min-w-0 border-r border-b sm:border-b-0 border-border/40">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Clock className="size-3.5 text-primary shrink-0" />
            <span className="truncate">{t('remainingTimeLabel')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
            {remainingTimeString}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono leading-tight whitespace-nowrap truncate max-w-full">
            {isCompleted ? t('remainingTimeCompleted') : t('averageMatchPace', { minutes: averageMinutesPerMatch })}
          </span>
        </div>

        {/* Metric 2: Mecze (Matches Remaining) */}
        <div className="flex flex-col items-center justify-center text-center p-2.5 min-w-0 border-b sm:border-b-0 sm:border-r border-border/40">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Target className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{t('remainingMatches')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
            {t('remainingMatchesCount', { remaining: remainingMatches, total: totalMatches })}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono leading-tight whitespace-nowrap truncate max-w-full">
            {t('remainingMatchesCompleted', { completed: completedMatches })}
          </span>
        </div>

        {/* Metric 3: Tarcze (Dartboards) */}
        <div className="flex flex-col items-center justify-center text-center p-2.5 min-w-0 border-r sm:border-r border-border/40">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Flame className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{t('activeBoards')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
            {t('activeBoardsCount', { active: activeBoardsCount, total: totalBoardsCount })}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono leading-tight whitespace-nowrap truncate max-w-full">
            {activeBoardsCount > 0 ? t('activeBoardsDesc') : t('allBoardsIdle')}
          </span>
        </div>

        {/* Metric 4: Postęp (Progress) */}
        <div className="flex flex-col items-center justify-center text-center p-2.5 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <CheckCircle2 className="size-3.5 text-muted-foreground shrink-0" />
            <span className="truncate">{t('tournamentProgress')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground mt-0.5">
            {t('progressPercent', { percent: progressPercent })}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono leading-tight whitespace-nowrap truncate max-w-full">
            {isCompleted
              ? t('remainingTimeCompleted')
              : estimatedRoundsRemaining === 1
              ? t('roundsRemainingOne', { count: estimatedRoundsRemaining })
              : estimatedRoundsRemaining >= 2 && estimatedRoundsRemaining <= 4
              ? t('roundsRemainingFew', { count: estimatedRoundsRemaining })
              : t('roundsRemainingMany', { count: estimatedRoundsRemaining })}
          </span>
        </div>
      </div>

      {/* Explanatory Footnote */}
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        {t('pacingStripDesc')}
      </p>
    </div>
  );
}
