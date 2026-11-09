'use client';

import React from 'react';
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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="size-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {t('roundsScheduleHeading')}
          </h2>
        </div>
        <span className="text-xs text-muted-foreground font-mono">
          {rounds.filter((r) => r.status === 'completed').length} / {totalRounds} {t('roundsCount')}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {scheduleSlots.map(({ roundNumber, tournament, proposed }) => {
          const isCompleted = tournament?.status === 'completed';
          const isInProgress = tournament?.status === 'in_progress';
          const isOpen = tournament?.status === 'open';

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
            <Card
              key={roundNumber}
              className={`flex items-center justify-between p-4 rounded-xl border transition-colors ${
                isInProgress || isOpen
                  ? 'border-primary/40 bg-card/60 ring-1 ring-primary/20'
                  : isCompleted
                  ? 'border-border/40 bg-card/30'
                  : 'border-border/30 bg-muted/10 opacity-80'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-mono font-bold border ${
                    isCompleted
                      ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 border-emerald-500/30'
                      : isInProgress || isOpen
                      ? 'bg-primary/10 text-primary border-primary/30'
                      : 'bg-muted/30 text-muted-foreground border-border/40'
                  }`}
                >
                  R{roundNumber}
                </span>

                <div className="flex flex-col min-w-0 gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-foreground truncate">
                      {roundName}
                    </span>
                    {tournament?.isPrivate && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-600/30 dark:border-amber-500/20 font-mono shrink-0">
                        <Lock className="size-2.5 shrink-0" />
                        <span>{t('privateRoundBadge')}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
                    <span>{dateDisplay}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="size-3 text-muted-foreground/70" />
                      {timeDisplay}
                    </span>
                  </div>
                </div>
              </div>

              {/* Status / Action CTAs */}
              <div className="flex items-center gap-2 shrink-0">
                {isCompleted && tournament ? (
                  <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-xs font-semibold">
                    <Link href={`/tournaments/${tournament.tournamentId}`}>
                      <span>{t('viewRound')}</span>
                      <ArrowRight className="size-3.5 ms-1" />
                    </Link>
                  </Button>
                ) : (isInProgress || isOpen) && tournament ? (
                  <Button asChild size="sm" className="h-8 rounded-xl text-xs font-bold gap-1.5 shadow-xs">
                    <Link href={`/tournaments/${tournament.tournamentId}`}>
                      <Play className="size-3" />
                      <span>{isInProgress ? t('viewLiveRound') : t('enterRound')}</span>
                    </Link>
                  </Button>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-muted/20 border border-border/30 text-[11px] font-medium text-muted-foreground font-mono">
                    {t('scheduledBadge')}
                  </span>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
