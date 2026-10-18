'use client';

import Link from 'next/link';
import { Trophy, Medal, ArrowRight, Calendar, Target, Banknote, CheckCircle2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { PlayerTournamentSummary } from '@/domain/player/stats';
import { useLocale, useTranslations } from 'next-intl';

interface Props {
  tournaments: PlayerTournamentSummary[];
  isOwner?: boolean;
}

export function PlayerTournamentsTab({ tournaments, isOwner = true }: Props) {
  const t = useTranslations('PlayerDashboard');
  const locale = useLocale();

  const activeTournaments = tournaments.filter(
    (t) => t.tournamentStatus === 'open' || t.tournamentStatus === 'in_progress'
  );

  const completedTournaments = tournaments.filter(
    (t) => t.tournamentStatus === 'completed'
  );

  const getPlacementBadge = (key: string) => {
    switch (key) {
      case 'winner':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-400">
            <Trophy className="size-3.5" />
            <span>{t('tournaments.winner')}</span>
          </span>
        );
      case 'runner_up':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/40 border border-border/70 px-3 py-1 text-xs font-bold text-foreground">
            <Medal className="size-3.5 text-muted-foreground" />
            <span>{t('tournaments.runnerUp')}</span>
          </span>
        );
      case 'semifinals':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-700/15 border border-amber-700/30 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-500">
            <Medal className="size-3.5 text-amber-700 dark:text-amber-500" />
            <span>{t('tournaments.semifinals')}</span>
          </span>
        );
      case 'quarterfinals':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted/40 border border-border/40 px-2.5 py-0.5 text-xs font-semibold text-foreground">
            <span>{t('tournaments.quarterfinals')}</span>
          </span>
        );
      case 'round_of_16':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted/40 border border-border/40 px-2.5 py-0.5 text-xs font-semibold text-foreground">
            <span>{t('tournaments.roundOf16')}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted/30 border border-border/30 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            <span>{t('tournaments.participant')}</span>
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Active & Upcoming Section */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('tournaments.activeSectionTitle')} ({activeTournaments.length})
        </h3>

        {activeTournaments.length === 0 ? (
          <div className="rounded-xl border border-border/40 bg-card/10 p-6 text-center text-xs text-muted-foreground">
            {isOwner ? t('tournaments.noActive') : t('tournaments.noActivePublic')}
          </div>
        ) : (
          <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/40">
            {activeTournaments.map((tourn) => (
              <div
                key={tourn.tournamentId}
                className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 sm:p-5 transition-colors hover:bg-muted/15"
              >
                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h4 className="text-base font-bold text-foreground truncate group-hover:text-primary transition-colors">
                      <Link href={`/tournaments/${tourn.tournamentSlug || tourn.tournamentId}`} className="hover:underline">
                        {tourn.tournamentName}
                      </Link>
                    </h4>
                    <Badge
                      variant="outline"
                      className="shrink-0 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px] uppercase font-bold"
                    >
                      {tourn.tournamentStatus === 'open'
                        ? t('tournaments.statusOpen')
                        : t('tournaments.statusInProgress')}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Target className="size-3.5 text-muted-foreground" />
                      <span>{tourn.gameMode}</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      <span>{new Intl.DateTimeFormat(locale).format(new Date(tourn.joinedAt))}</span>
                    </span>
                    {tourn.checkInStatus === 'confirmed' && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-3" />
                        <span>{t('tournaments.confirmed')}</span>
                      </span>
                    )}
                    {tourn.feePaid && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-muted/40 border border-border/50 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        <Banknote className="size-3" />
                        <span>{t('tournaments.feePaid')}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/20">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">{t('tournaments.matchesPlayed')}:</span>
                    <span className="font-mono tabular-nums font-bold text-foreground">
                      {tourn.matchesPlayed}
                    </span>
                  </div>

                  <Button asChild size="sm" className="h-8 rounded-xl text-xs font-semibold gap-1.5 enabled:active:scale-[0.96]">
                    <Link href={`/tournaments/${tourn.tournamentSlug || tourn.tournamentId}`}>
                      <span>{t('tournaments.viewTournament')}</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Completed History Section */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('tournaments.historySectionTitle')} ({completedTournaments.length})
        </h3>

        {completedTournaments.length === 0 ? (
          <div className="rounded-xl border border-border/40 bg-card/10 p-6 text-center text-xs text-muted-foreground">
            {isOwner ? t('tournaments.noHistory') : t('tournaments.noHistoryPublic')}
          </div>
        ) : (
          <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-2xl border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/10 overflow-hidden divide-y divide-border/40">
            {completedTournaments.map((tourn) => (
              <div
                key={tourn.tournamentId}
                className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 sm:p-5 transition-colors hover:bg-muted/15"
              >
                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h4 className="text-sm sm:text-base font-bold text-foreground truncate group-hover:text-primary transition-colors">
                      <Link href={`/tournaments/${tourn.tournamentSlug || tourn.tournamentId}`} className="hover:underline">
                        {tourn.tournamentName}
                      </Link>
                    </h4>
                    {getPlacementBadge(tourn.placementKey)}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      <span>{new Intl.DateTimeFormat(locale).format(new Date(tourn.joinedAt))}</span>
                    </span>
                    <span>•</span>
                    <span>{tourn.gameMode}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6 text-xs font-mono tabular-nums shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/20">
                  <div className="flex flex-col sm:items-end">
                    <span className="text-[10px] font-sans text-muted-foreground uppercase font-bold">
                      {t('tournaments.matchesRecord')}
                    </span>
                    <span className="text-sm font-bold text-foreground">
                      {tourn.matchesWon}W - {tourn.matchesPlayed - tourn.matchesWon}L
                    </span>
                  </div>

                  <div className="flex flex-col sm:items-end">
                    <span className="text-[10px] font-sans text-muted-foreground uppercase font-bold">
                      {t('tournaments.legsRecord')}
                    </span>
                    <span className="text-sm font-bold text-muted-foreground">
                      {tourn.legsWon} - {tourn.legsLost}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
