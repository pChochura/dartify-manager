'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Shield,
  Building2,
  ChevronDown,
  ChevronUp,
  ArrowRight,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/StatusBadge';
import type { PlayerLeagueSeasonSummary } from '@/domain/player/stats';

interface Props {
  league: PlayerLeagueSeasonSummary;
  isOwner?: boolean;
}

export function PlayerLeagueCard({ league }: Props) {
  const t = useTranslations('PlayerDashboard.leagues');
  const tTourn = useTranslations('PlayerDashboard.tournaments');
  const [expanded, setExpanded] = useState(false);

  const getPlacementLabel = (key: string) => {
    switch (key) {
      case 'winner':
        return tTourn('winner');
      case 'runner_up':
        return tTourn('runnerUp');
      case 'semifinals':
        return tTourn('semifinals');
      case 'quarterfinals':
        return tTourn('quarterfinals');
      case 'round_of_16':
        return tTourn('roundOf16');
      case 'group_stage':
        return tTourn('groupStage');
      default:
        return tTourn('participant');
    }
  };

  const isLive = league.seasonStatus === 'in_progress';
  const statusLabel = isLive ? t('inProgress') : t('completed');

  return (
    <Card className="flex flex-col gap-5 p-5 sm:p-6 rounded-2xl border border-border/50 bg-card/40 hover:bg-card/70 transition-all duration-200">
      {/* Top Bar: Status + Action clearance */}
      <div className="flex items-center justify-between gap-3">
        <StatusBadge tone={isLive ? 'positive' : 'neutral'} live={isLive}>
          {statusLabel}
        </StatusBadge>

        <div className="flex items-center gap-2">
          {league.isInQualificationZone && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span>{t('topCutoff', { count: league.qualificationCutoff || 8 })}</span>
            </span>
          )}
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 rounded-xl border-border/60 hover:bg-muted/40 text-xs font-semibold px-3"
          >
            <Link href={`/leagues/${league.leagueSlug}`}>
              <span>{t('viewTable')}</span>
              <ArrowRight className="size-3.5 ms-1 text-primary" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Info */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <Shield className="size-4 text-primary shrink-0" />
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            {league.leagueName}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/80">{league.seasonName}</span>
          {league.clubName && (
            <span className="inline-flex items-center gap-1">
              <Building2 className="size-3.5" />
              <span>{league.clubName}</span>
            </span>
          )}
        </div>
      </div>

      {/* Stacked Metric Columns */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 px-4 rounded-xl border border-border/40 bg-muted/20">
        <div className="flex flex-col items-center justify-center text-center">
          <span className="text-xs text-muted-foreground font-medium">{t('rank')}</span>
          <span className="text-xl sm:text-2xl font-black font-mono text-foreground">
            #{league.rank}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            / {league.totalParticipants}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center text-center">
          <span className="text-xs text-muted-foreground font-medium">{t('pointsTitle')}</span>
          <span className="text-xl sm:text-2xl font-black font-mono text-primary">
            {league.effectivePoints}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            {t('grossSummary', { gross: league.grossPoints })}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center text-center">
          <span className="text-xs text-muted-foreground font-medium">{t('roundsTitle')}</span>
          <span className="text-xl sm:text-2xl font-black font-mono text-foreground">
            {league.roundsPlayed}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            / {league.totalRounds}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center text-center">
          <span className="text-xs text-muted-foreground font-medium">{t('avgTitle')}</span>
          <span className="text-xl sm:text-2xl font-black font-mono text-foreground">
            {league.leagueThreeDartAvg > 0 ? league.leagueThreeDartAvg.toFixed(1) : '—'}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            {league.league180s > 0 ? `${league.league180s}x 180` : '3-dart avg'}
          </span>
        </div>
      </div>

      {/* Form / Recent Rounds Strip */}
      {league.rounds.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1">
          <span className="text-xs font-semibold text-muted-foreground">
            {t('recentRounds')}
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-1">
            {league.rounds.map((r) => {
              const isWin = r.placementKey === 'winner';
              const isPodium = r.placementKey === 'runner_up' || r.placementKey === 'semifinals';
              return (
                <div
                  key={r.tournamentId}
                  className={`flex flex-col items-center justify-center px-2.5 py-1 rounded-lg border text-xs shrink-0 ${
                    r.isDropped
                      ? 'border-border/40 bg-muted/20 text-muted-foreground line-through opacity-60'
                      : isWin
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-400 font-bold'
                      : isPodium
                      ? 'border-primary/30 bg-primary/10 text-primary font-bold'
                      : 'border-border/60 bg-card text-foreground font-medium'
                  }`}
                  title={`${r.tournamentName} • ${r.totalPoints} pts ${r.isDropped ? '(Dropped)' : ''}`}
                >
                  <span className="text-[10px] uppercase font-mono tracking-tight text-muted-foreground">
                    R{r.roundNumber}
                  </span>
                  <span className="font-mono">{r.totalPoints}p</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Accordion Toggle for Round-by-Round Breakdown */}
      {league.rounds.length > 0 && (
        <div className="pt-2 border-t border-border/40">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="w-full h-8 flex items-center justify-between text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <span>{expanded ? t('hideBreakdown') : t('showBreakdown')}</span>
            {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </Button>

          {expanded && (
            <div className="mt-3 overflow-x-auto rounded-xl border border-border/40">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-muted/30 border-b border-border/40 text-muted-foreground font-semibold">
                    <th className="py-2 px-3">{t('tableRound')}</th>
                    <th className="py-2 px-3">{t('tableTournament')}</th>
                    <th className="py-2 px-3">{t('tablePlace')}</th>
                    <th className="py-2 px-3 text-right">{t('tableBasePts')}</th>
                    <th className="py-2 px-3 text-right">{t('tableBonusPts')}</th>
                    <th className="py-2 px-3 text-right">{t('tableTotal')}</th>
                    <th className="py-2 px-3 text-center">{t('tableStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {league.rounds.map((r) => (
                    <tr
                      key={r.tournamentId}
                      className={r.isDropped ? 'bg-muted/10 opacity-60' : 'hover:bg-muted/20'}
                    >
                      <td className="py-2 px-3 font-mono font-bold">R{r.roundNumber}</td>
                      <td className="py-2 px-3 font-medium text-foreground">{r.tournamentName}</td>
                      <td className="py-2 px-3 text-muted-foreground">
                        {getPlacementLabel(r.placementKey)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{r.basePoints}</td>
                      <td className="py-2 px-3 text-right font-mono text-emerald-800 dark:text-emerald-400">
                        {r.bonusPoints > 0 ? `+${r.bonusPoints}` : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-foreground">
                        {r.totalPoints}
                      </td>
                      <td className="py-2 px-3 text-center">
                        {r.isDropped ? (
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-muted/40 text-muted-foreground">
                            {t('droppedBadge')}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-400">
                            {t('countedBadge')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
