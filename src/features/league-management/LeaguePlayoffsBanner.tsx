'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Trophy, ArrowRight, UserCheck } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import type { LeagueSeason, LeagueParticipantStanding } from '@/domain/league/types';

interface LeaguePlayoffsBannerProps {
  season: LeagueSeason;
  standings: LeagueParticipantStanding[];
  isOrganizer: boolean;
  playoffTournamentSlug?: string | null;
}

export function LeaguePlayoffsBanner({
  season,
  standings,
  isOrganizer,
  playoffTournamentSlug,
}: LeaguePlayoffsBannerProps) {
  const t = useTranslations('Leagues');

  const cutoff = season.qualificationCutoff || 8;
  const qualifiedPlayers = standings
    .filter((s) => s.isInQualificationZone || s.rank <= cutoff)
    .slice(0, cutoff);

  return (
    <div className="flex flex-col gap-4 p-5 sm:p-6 rounded-2xl border border-primary/30 bg-primary/5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="size-11 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center shrink-0">
            <Trophy className="size-6 text-primary" />
          </div>
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base sm:text-lg text-foreground">
                {t('seasonFinishedTitle')}
              </span>
              <StatusBadge tone="brand">
                {t('seasonFinishedBadge')}
              </StatusBadge>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t('seasonFinishedDesc', {
                total: season.totalRounds,
                cutoff,
              })}
            </p>
          </div>
        </div>

        {playoffTournamentSlug ? (
          <Button asChild size="default" className="rounded-xl font-bold gap-2 shrink-0 shadow-xs">
            <Link href={`/tournaments/${playoffTournamentSlug}`}>
              <Trophy className="size-4" />
              <span>{t('viewPlayoffsTournament')}</span>
              <ArrowRight className="size-4 rtl:-scale-x-100" />
            </Link>
          </Button>
        ) : isOrganizer ? (
          <Button asChild size="default" className="rounded-xl font-bold gap-2 shrink-0 shadow-xs">
            <Link
              href={`/dashboard/tournaments/new?leagueSeasonId=${season.id}&playoffs=true`}
            >
              <Trophy className="size-4" />
              <span>{t('createPlayoffsTournament')}</span>
              <ArrowRight className="size-4 rtl:-scale-x-100" />
            </Link>
          </Button>
        ) : null}
      </div>

      {/* Qualified Players Roster Strip */}
      {qualifiedPlayers.length > 0 && (
        <div className="flex flex-col gap-2 pt-2 border-t border-primary/15">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <UserCheck className="size-3.5 text-primary" />
            <span>{t('qualifiedPlayersTitle', { count: qualifiedPlayers.length })}</span>
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {qualifiedPlayers.map((player) => (
              <div
                key={player.participantId}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-card border border-border/50 text-xs shadow-xs"
              >
                <span className="size-5 rounded-full bg-primary/10 text-primary font-mono font-bold text-[10px] flex items-center justify-center">
                  #{player.rank}
                </span>
                <span className="font-semibold text-foreground truncate max-w-[120px]">
                  {player.displayName}
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {player.effectivePoints}p
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
