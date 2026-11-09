'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Calendar,
  ArrowRight,
  Lock,
  Play,
  Clock,
  Check,
} from '@/components/icons';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type {
  LeagueSeason,
  ProposedRound,
  TournamentRoundInput,
} from '@/domain/league/types';

interface LeagueRoundsTimelineProps {
  season: LeagueSeason;
  rounds: TournamentRoundInput[];
}

export function LeagueRoundsTimeline({
  season,
  rounds,
}: LeagueRoundsTimelineProps) {
  const t = useTranslations('Leagues');
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const totalRounds = season.totalRounds || 10;
  const proposedRounds: ProposedRound[] = season.proposedRounds || [];

  // Build an array of round slots 1..totalRounds
  const scheduleSlots = Array.from({ length: totalRounds }, (_, i) => {
    const roundNumber = i + 1;
    const existingTournament = rounds.find((r) => r.roundNumber === roundNumber);
    const proposed = proposedRounds.find((p) => p.roundNumber === roundNumber);

    return {
      roundNumber,
      tournament: existingTournament || null,
      proposed: proposed || null,
    };
  });

  // Always scroll to the end horizontally by default
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const scrollToRight = () => {
      container.scrollLeft = container.scrollWidth;
    };

    scrollToRight();
    const rafId = requestAnimationFrame(scrollToRight);
    return () => cancelAnimationFrame(rafId);
  }, [scheduleSlots.length]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="size-4 text-primary shrink-0" />
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
            {t('roundsScheduleHeading')}
          </h2>
        </div>
        <span className="text-xs text-muted-foreground font-mono">
          {rounds.filter((r) => r.status === 'completed').length} / {totalRounds} {t('roundsCount')}
        </span>
      </div>

      {/* Horizontally scrollable timeline container */}
      <div
        ref={scrollContainerRef}
        className="overflow-x-auto stylized-scrollbar pb-3 pt-1 -mx-4 sm:mx-0 px-4 sm:px-0"
      >
        <div className="flex items-stretch min-w-max gap-0">
          {scheduleSlots.map(({ roundNumber, tournament, proposed }, index) => {
            const isCompleted = tournament?.status === 'completed';
            const isInProgress = tournament?.status === 'in_progress';
            const isOpen = tournament?.status === 'open';

            const nextSlot = scheduleSlots[index + 1];
            const isNextStartedOrCompleted =
              nextSlot?.tournament?.status === 'completed' ||
              nextSlot?.tournament?.status === 'in_progress' ||
              nextSlot?.tournament?.status === 'open';

            const roundName =
              tournament?.tournamentName ||
              proposed?.name ||
              `${t('roundOption', { number: roundNumber })}`;

            const dateDisplay = tournament?.tournamentDate
              ? new Date(tournament.tournamentDate).toLocaleDateString(undefined, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })
              : proposed?.date
              ? new Date(proposed.date).toLocaleDateString(undefined, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })
              : t('dateToBeAnnounced');

            const timeDisplay = proposed?.time || '19:00';

            return (
              <div
                key={roundNumber}
                className="w-56 sm:w-60 shrink-0 flex flex-col gap-2.5 px-1.5"
              >
                {/* Node & Connecting Lines Track */}
                <div className="relative flex items-center justify-center w-full h-8">
                  {/* Left connecting line */}
                  {index > 0 && (
                    <div
                      className={cn(
                        'absolute left-0 right-1/2 top-1/2 -translate-y-1/2 h-0.5',
                        isCompleted ? 'bg-primary/50' : 'bg-border/60'
                      )}
                    />
                  )}
                  {/* Right connecting line */}
                  {index < scheduleSlots.length - 1 && (
                    <div
                      className={cn(
                        'absolute left-1/2 right-0 top-1/2 -translate-y-1/2 h-0.5',
                        isCompleted && isNextStartedOrCompleted
                          ? 'bg-primary/50'
                          : 'bg-border/60'
                      )}
                    />
                  )}
                  {/* Node Milestone Circle */}
                  <div
                    className={cn(
                      'relative z-10 flex size-8 items-center justify-center rounded-full text-xs font-mono font-bold border transition-colors',
                      isCompleted
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                        : isInProgress || isOpen
                        ? 'bg-primary-solid text-primary-foreground border-primary ring-4 ring-primary/20 shadow-xs'
                        : 'bg-card text-muted-foreground border-border/60'
                    )}
                  >
                    {isCompleted ? (
                      <Check className="size-4 stroke-[2.5]" />
                    ) : (
                      <span>R{roundNumber}</span>
                    )}
                  </div>
                </div>

                {/* Round Details Card */}
                <Card
                  className={cn(
                    'flex flex-col justify-between p-3.5 rounded-xl border transition-colors h-36',
                    isInProgress || isOpen
                      ? 'border-primary/50 bg-card ring-1 ring-primary/20 shadow-xs'
                      : isCompleted
                      ? 'border-border/50 bg-card/60'
                      : 'border-border/30 bg-muted/10 opacity-75'
                  )}
                >
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-bold text-xs text-foreground truncate" title={roundName}>
                        {roundName}
                      </span>
                      {tournament?.isPrivate && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-600/30 dark:border-amber-500/20 font-mono shrink-0">
                          <Lock className="size-2.5 shrink-0" />
                          <span>{t('privateRoundBadge')}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 text-[11px] text-muted-foreground font-mono">
                      <span className="flex items-center gap-1.5 truncate">
                        <Calendar className="size-3 text-muted-foreground/70 shrink-0" />
                        <span>{dateDisplay}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="size-3 text-muted-foreground/70 shrink-0" />
                        <span>{timeDisplay}</span>
                      </span>
                    </div>
                  </div>

                  {/* Status / Action CTAs */}
                  <div className="pt-2 border-t border-border/30 flex items-center justify-between">
                    {isCompleted && tournament ? (
                      <Button asChild variant="outline" size="sm" className="h-8 w-full rounded-lg text-xs font-semibold justify-center">
                        <Link href={`/tournaments/${tournament.tournamentId}`}>
                          <span>{t('viewRound')}</span>
                          <ArrowRight className="size-3.5 ms-1" />
                        </Link>
                      </Button>
                    ) : (isInProgress || isOpen) && tournament ? (
                      <Button asChild size="sm" className="h-8 w-full rounded-lg text-xs font-bold gap-1.5 shadow-xs justify-center">
                        <Link href={`/tournaments/${tournament.tournamentId}`}>
                          <Play className="size-3" />
                          <span>{isInProgress ? t('viewLiveRound') : t('enterRound')}</span>
                        </Link>
                      </Button>
                    ) : (
                      <span className="w-full text-center py-1 rounded bg-muted/20 border border-border/30 text-[11px] font-medium text-muted-foreground font-mono">
                        {t('scheduledBadge')}
                      </span>
                    )}
                  </div>
                </Card>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
