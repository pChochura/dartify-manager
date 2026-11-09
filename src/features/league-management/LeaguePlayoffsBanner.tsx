'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Trophy, ArrowRight, UserCheck } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/StatusBadge';
import { PlayerNameLink } from '@/components/PlayerNameLink';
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
    <section className="flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Trophy className="size-5 text-primary shrink-0" />
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
            {t('seasonFinishedTitle')}
          </h2>
          <StatusBadge tone="brand">
            {t('seasonFinishedBadge')}
          </StatusBadge>
        </div>

        {playoffTournamentSlug ? (
          <Button asChild size="sm" className="h-8 rounded-xl font-bold gap-2 shrink-0 shadow-xs">
            <Link href={`/tournaments/${playoffTournamentSlug}`}>
              <Trophy className="size-3.5" />
              <span>{t('viewPlayoffsTournament')}</span>
              <ArrowRight className="size-3.5 rtl:-scale-x-100" />
            </Link>
          </Button>
        ) : isOrganizer ? (
          <Button asChild size="sm" className="h-8 rounded-xl font-bold gap-2 shrink-0 shadow-xs">
            <Link
              href={`/dashboard/tournaments/new?leagueSeasonId=${season.id}&playoffs=true`}
            >
              <Trophy className="size-3.5" />
              <span>{t('createPlayoffsTournament')}</span>
              <ArrowRight className="size-3.5 rtl:-scale-x-100" />
            </Link>
          </Button>
        ) : null}
      </div>

      <Card className="flex flex-col gap-3.5 p-4 sm:p-5 rounded-2xl border border-border/50 bg-card/40 shadow-xs">
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t('seasonFinishedDesc', {
            total: season.totalRounds,
            cutoff,
          })}
        </p>

        {/* Qualified Players Roster Strip */}
        {qualifiedPlayers.length > 0 && (
          <div className="flex flex-col gap-2 pt-2 border-t border-border/40">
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
                  <span className="size-5 rounded-full bg-primary/10 text-primary font-mono font-bold text-[10px] flex items-center justify-center shrink-0">
                    #{player.rank}
                  </span>
                  <PlayerNameLink
                    name={player.displayName}
                    fallbackId={player.userId}
                    teamPlayer1Name={player.teamPlayer1Name}
                    teamPlayer2Name={player.teamPlayer2Name}
                    teamPlayer1Id={player.teamPlayer1Id}
                    teamPlayer2Id={player.teamPlayer2Id}
                    className="font-semibold text-foreground max-w-[140px]"
                  />
                  <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                    {player.effectivePoints}p
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
