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
} from '@/components/icons';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
  const activeCardRef = useRef<HTMLDivElement>(null);

  const totalRounds = season.totalRounds || 10;
  const proposedRounds: ProposedRound[] = season.proposedRounds || [];

  // Build an array of round slots 1..totalRounds (including not-yet-created rounds)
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

  // Determine the active tournament to scroll to:
  // 1. Any tournament currently in_progress
  // 2. Any tournament currently open
  // 3. First slot not completed (next upcoming or pending creation)
  // 4. Last slot if all completed
  const inProgressSlot = scheduleSlots.find((s) => s.tournament?.status === 'in_progress');
  const openSlot = scheduleSlots.find((s) => s.tournament?.status === 'open');
  const firstUncompletedSlot = scheduleSlots.find((s) => s.tournament?.status !== 'completed');

  const targetActiveSlot =
    inProgressSlot ||
    openSlot ||
    firstUncompletedSlot ||
    scheduleSlots[scheduleSlots.length - 1];

  const targetActiveRoundNumber = targetActiveSlot?.roundNumber ?? 1;

  // Scroll to center the active tournament card
  useEffect(() => {
    const container = scrollContainerRef.current;
    const activeEl = activeCardRef.current;
    if (!container || !activeEl) return;

    const scrollToActive = () => {
      const containerWidth = container.clientWidth;
      const activeLeft = activeEl.offsetLeft;
      const activeWidth = activeEl.clientWidth;
      const targetScrollLeft = activeLeft - containerWidth / 2 + activeWidth / 2;
      container.scrollLeft = Math.max(0, targetScrollLeft);
    };

    scrollToActive();
    const rafId = requestAnimationFrame(scrollToActive);
    return () => cancelAnimationFrame(rafId);
  }, [targetActiveRoundNumber]);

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
        <div className="relative flex items-center min-w-max py-2 px-1">
          {scheduleSlots.map(({ roundNumber, tournament, proposed }, index) => {
            const isCompleted = tournament?.status === 'completed';
            const isInProgress = tournament?.status === 'in_progress';
            const isOpen = tournament?.status === 'open';
            const isCreated = Boolean(tournament);
            const isActive = roundNumber === targetActiveRoundNumber;

            const nextSlot = scheduleSlots[index + 1];
            const isNextStartedOrCompleted =
              nextSlot?.tournament?.status === 'completed' ||
              nextSlot?.tournament?.status === 'in_progress' ||
              nextSlot?.tournament?.status === 'open';

            const roundName = tournament?.tournamentName
              ? `${roundNumber}. ${tournament.tournamentName}`
              : proposed?.name
              ? `${roundNumber}. ${proposed.name}`
              : t('roundOption', { number: roundNumber });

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
              <React.Fragment key={roundNumber}>
                {/* Tournament Round Box */}
                <div
                  ref={isActive ? activeCardRef : undefined}
                  className="shrink-0"
                >
                  <Card
                    className={cn(
                      'w-56 sm:w-60 flex flex-col justify-between p-3.5 rounded-xl border transition-colors h-36',
                      !isCreated
                        ? 'border-dashed border-border/40 bg-card/15 opacity-55'
                        : isInProgress || isOpen
                        ? 'border-primary/50 bg-card ring-1 ring-primary/25 shadow-xs'
                        : isCompleted
                        ? 'border-border/50 bg-card/60'
                        : 'border-border/40 bg-card/30'
                    )}
                  >
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold text-xs text-foreground truncate" title={roundName}>
                          {roundName}
                        </span>

                        {tournament?.isPrivate && (
                          <Badge variant="outline" className="gap-1 py-0 px-1.5 text-[10px] font-medium shrink-0">
                            <Lock className="size-2.5 shrink-0" />
                            <span>{t('privateRoundBadge')}</span>
                          </Badge>
                        )}
                        {!isCreated && (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground/80 border-border/40 py-0 px-1.5 font-medium shrink-0">
                            {t('notCreatedBadge')}
                          </Badge>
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
                        <Button asChild variant="outline" size="sm" className="h-8 w-full rounded-xl text-xs font-semibold justify-center">
                          <Link href={`/tournaments/${tournament.tournamentId}`}>
                            <span>{t('viewRound')}</span>
                            <ArrowRight className="size-3.5 ms-1" />
                          </Link>
                        </Button>
                      ) : (isInProgress || isOpen) && tournament ? (
                        <Button asChild size="sm" className="h-8 w-full rounded-xl text-xs font-bold gap-1.5 shadow-xs justify-center">
                          <Link href={`/tournaments/${tournament.tournamentId}`}>
                            <Play className="size-3" />
                            <span>{isInProgress ? t('viewLiveRound') : t('enterRound')}</span>
                          </Link>
                        </Button>
                      ) : !isCreated ? (
                        <span className="w-full text-center py-1 rounded bg-muted/15 border border-border/30 text-[11px] font-medium text-muted-foreground/60 font-mono">
                          {t('notCreatedBadge')}
                        </span>
                      ) : (
                        <span className="w-full text-center py-1 rounded bg-muted/20 border border-border/30 text-[11px] font-medium text-muted-foreground font-mono">
                          {t('scheduledBadge')}
                        </span>
                      )}
                    </div>
                  </Card>
                </div>

                {/* Connecting Line between tournament boxes */}
                {index < scheduleSlots.length - 1 && (
                  <div
                    className={cn(
                      'h-0.5 w-6 sm:w-8 shrink-0 transition-colors',
                      isCompleted && isNextStartedOrCompleted
                        ? 'bg-primary/50'
                        : 'bg-border/50'
                    )}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
