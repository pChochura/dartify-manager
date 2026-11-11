'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Crown, Trophy, Medal, ChevronUp, ChevronDown } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { TooltipGuide } from '@/components/ui/tooltip';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import { cn } from '@/lib/utils';
import type { PlayerTournamentStats } from '@/domain/tournament/tournament-stats';
import type { StatsSortField, SortDirection } from './useTournamentStats';

interface TournamentPlayerStatsTableProps {
  stats: PlayerTournamentStats[];
  highlightPlayerId?: string | null;
  sortField?: StatsSortField;
  sortDirection?: SortDirection;
  onSort?: (field: StatsSortField) => void;
  className?: string;
}

export function TournamentPlayerStatsTable({
  stats,
  highlightPlayerId,
  sortField = 'rank',
  sortDirection = 'asc',
  onSort,
  className,
}: TournamentPlayerStatsTableProps) {
  const t = useTranslations('Tournament.tournamentStats');
  const tCompleted = useTranslations('TV.completedStats');

  const renderSortIndicator = (field: StatsSortField) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? (
      <ChevronUp className="size-3.5 inline ml-1 text-primary shrink-0" />
    ) : (
      <ChevronDown className="size-3.5 inline ml-1 text-primary shrink-0" />
    );
  };

  return (
    <div
      className={cn(
        'w-full max-w-full min-w-0 overflow-x-auto stylized-scrollbar rounded-xl border border-border/40 bg-card shadow-xs transition-all duration-200 ease-out',
        className
      )}
    >
      <table className="w-full text-left border-collapse text-xs select-none min-w-[620px] sm:min-w-[700px]">
        <thead>
          <tr className="bg-muted/20 border-b border-border/40 text-muted-foreground font-semibold text-[11px] uppercase tracking-wider">
            {/* Rank */}
            <th
              className={cn(
                'py-2.5 px-3 text-center w-12 cursor-pointer hover:text-foreground transition-colors',
                sortField === 'rank' && 'text-foreground font-bold'
              )}
              onClick={() => onSort?.('rank')}
            >
              <span className="inline-flex items-center justify-center">
                {t('tableRank')}
                {renderSortIndicator('rank')}
              </span>
            </th>

            {/* Player */}
            <th className="py-2.5 px-3 min-w-[150px]">{t('tablePlayer')}</th>

            {/* Matches: M */}
            <th className="py-2.5 px-2 text-center w-10 text-muted-foreground" title={tCompleted('played')}>
              {t('tableMatches')}
            </th>

            {/* Won: W */}
            <th
              className={cn(
                'py-2.5 px-2 text-center w-10 cursor-pointer hover:text-foreground transition-colors',
                sortField === 'wins' && 'text-foreground font-bold'
              )}
              title={tCompleted('won')}
              onClick={() => onSort?.('wins')}
            >
              <span className="inline-flex items-center justify-center">
                {t('tableWon')}
                {renderSortIndicator('wins')}
              </span>
            </th>

            {/* Lost: L */}
            <th className="py-2.5 px-2 text-center w-10 text-muted-foreground" title={tCompleted('lost')}>
              {t('tableLost')}
            </th>

            {/* Win % */}
            <th className="py-2.5 px-2 text-center w-14 text-muted-foreground" title={tCompleted('winRate')}>
              {t('tableWinPct')}
            </th>

            {/* Legs: Won : Lost */}
            <th className="py-2.5 px-2.5 text-center w-16 text-muted-foreground" title={tCompleted('legs')}>
              {t('tableLegs')}
            </th>

            {/* Leg Diff */}
            <th
              className={cn(
                'py-2.5 px-2.5 text-center w-12 cursor-pointer hover:text-foreground transition-colors',
                sortField === 'legDiff' && 'text-foreground font-bold'
              )}
              title={tCompleted('legDiff')}
              onClick={() => onSort?.('legDiff')}
            >
              <span className="inline-flex items-center justify-center">
                {t('tableLegDiff')}
                {renderSortIndicator('legDiff')}
              </span>
            </th>

            {/* Double % (D%) */}
            <th
              className={cn(
                'py-2.5 px-2.5 text-center w-14 cursor-pointer hover:text-foreground transition-colors',
                sortField === 'doublePercentage' && 'text-foreground font-bold'
              )}
              title={tCompleted('doublePct')}
              onClick={() => onSort?.('doublePercentage')}
            >
              <span className="inline-flex items-center justify-center">
                {t('tableDoublePct')}
                {renderSortIndicator('doublePercentage')}
              </span>
            </th>

            {/* 3-Dart Average */}
            <th
              className={cn(
                'py-2.5 px-3 text-right w-20 cursor-pointer hover:text-foreground transition-colors',
                sortField === 'average' && 'text-foreground font-bold'
              )}
              title={tCompleted('threeDartAvg')}
              onClick={() => onSort?.('average')}
            >
              <span className="inline-flex items-center justify-end w-full">
                {t('tableAvg')}
                {renderSortIndicator('average')}
              </span>
            </th>

            {/* Best Match Avg */}
            <th className="py-2.5 px-3 text-right w-20 text-muted-foreground" title={tCompleted('bestAvg')}>
              {t('tableBestAvg')}
            </th>

            {/* High Visits (180s / 100+) */}
            <th className="py-2.5 px-3 text-center min-w-[100px] text-muted-foreground" title={tCompleted('highThrows')}>
              {t('tableHighThrows')}
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-border/30">
          {stats.map((row) => {
            const isMe = highlightPlayerId === row.player.id;
            const is1st = row.rank === 1;
            const is2nd = row.rank === 2;
            const is3rd = row.rank === 3;
            const displayName = row.player.team_name || row.player.nickname;

            return (
              <tr
                key={row.player.id}
                className={cn(
                  'transition-colors hover:bg-muted/15',
                  isMe && 'bg-primary/[0.08] dark:bg-primary/[0.12] border-l-2 border-l-primary',
                  !isMe && is1st && 'bg-amber-500/[0.03]',
                  !isMe && is2nd && 'bg-muted/[0.04]',
                  !isMe && is3rd && 'bg-amber-700/[0.03]'
                )}
              >
                {/* Rank */}
                <td className="py-2.5 px-3 text-center font-mono font-bold">
                  {row.rank <= 3 ? (
                    <span
                      className={cn(
                        'inline-flex size-6 items-center justify-center rounded-full text-xs font-black',
                        is1st && 'bg-amber-500/20 text-amber-900 dark:text-amber-400 border border-amber-500/40',
                        is2nd && 'bg-muted/40 text-foreground border border-border/70',
                        is3rd && 'bg-amber-700/20 text-amber-800 dark:text-amber-500 border border-amber-700/40'
                      )}
                    >
                      {is1st ? (
                        <Crown className="size-3.5" />
                      ) : is2nd ? (
                        <Trophy className="size-3.5" />
                      ) : (
                        <Medal className="size-3.5" />
                      )}
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-xs">{row.rank}</span>
                  )}
                </td>

                {/* Player Name */}
                <td className="py-2.5 px-3 font-semibold text-foreground">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <PlayerNameLink
                      name={displayName}
                      fallbackId={row.player.team_name ? null : row.player.user_id}
                      teamPlayer1Name={row.player.team_name ? undefined : row.player.team_player1_name}
                      teamPlayer2Name={row.player.team_name ? undefined : row.player.team_player2_name}
                      teamPlayer1Id={row.player.team_player1_user_id}
                      teamPlayer2Id={row.player.team_player2_user_id}
                      className={cn('truncate', isMe && 'text-primary font-bold')}
                      linkClassName="hover:underline hover:text-primary transition-colors"
                    />

                    {row.player.team_name && row.player.team_player1_name && row.player.team_player2_name && (
                      <span className="text-[10px] text-muted-foreground font-normal truncate">
                        (
                        <PlayerNameLink
                          name={`${row.player.team_player1_name} / ${row.player.team_player2_name}`}
                          teamPlayer1Name={row.player.team_player1_name}
                          teamPlayer2Name={row.player.team_player2_name}
                          teamPlayer1Id={row.player.team_player1_user_id}
                          teamPlayer2Id={row.player.team_player2_user_id}
                          className="hover:underline hover:text-primary transition-colors"
                        />
                        )
                      </span>
                    )}

                    {isMe && (
                      <Badge
                        variant="outline"
                        className="text-[9px] px-1.5 py-0 font-bold border-primary/40 text-primary bg-primary/10 rounded shrink-0"
                      >
                        {t('youBadge')}
                      </Badge>
                    )}
                  </div>
                </td>

                {/* Matches Played */}
                <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">
                  {row.matchesPlayed}
                </td>

                {/* Won */}
                <td className="py-2.5 px-2 text-center font-mono font-bold text-foreground">
                  {row.matchesWon}
                </td>

                {/* Lost */}
                <td className="py-2.5 px-2 text-center font-mono text-muted-foreground/70">
                  {row.matchesLost}
                </td>

                {/* Win Rate */}
                <td className="py-2.5 px-2 text-center font-mono text-xs">
                  <span className={row.winRate >= 50 && row.matchesPlayed > 0 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-muted-foreground'}>
                    {row.matchesPlayed > 0 ? `${row.winRate}%` : '—'}
                  </span>
                </td>

                {/* Legs Won:Lost */}
                <td className="py-2.5 px-2.5 text-center font-mono text-[11px] text-muted-foreground">
                  {row.legsWon}:{row.legsLost}
                </td>

                {/* Leg Difference */}
                <td className="py-2.5 px-2.5 text-center font-mono font-semibold text-xs">
                  <span
                    className={
                      row.legDiff > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : row.legDiff < 0
                        ? 'text-destructive'
                        : 'text-muted-foreground'
                    }
                  >
                    {row.legDiff > 0 ? `+${row.legDiff}` : row.legDiff}
                  </span>
                </td>

                {/* Double % (D%) with tooltip breakdown */}
                <td className="py-2.5 px-2.5 text-center font-mono text-xs">
                  {row.doublePercentage != null ? (
                    <TooltipGuide
                      content={tCompleted('doublesBreakdown', {
                        hit: row.doublesHit,
                        attempts: row.doublesAttempts,
                        pct: row.doublePercentage,
                      })}
                    >
                      <span className="font-semibold text-foreground underline decoration-dotted decoration-border/60 cursor-help">
                        {row.doublePercentage}%
                      </span>
                    </TooltipGuide>
                  ) : (
                    <span className="text-muted-foreground/60">—</span>
                  )}
                </td>

                {/* 3-Dart Average */}
                <td className="py-2.5 px-3 text-right font-mono font-bold text-xs text-foreground">
                  {row.average != null ? row.average.toFixed(1) : '—'}
                </td>

                {/* Best Match Average */}
                <td className="py-2.5 px-3 text-right font-mono text-xs text-muted-foreground">
                  {row.highestAverage != null ? row.highestAverage.toFixed(1) : '—'}
                </td>

                {/* High Visits Breakdown */}
                <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                  {row.maxes > 0 || row.highTons > 0 || row.tons > 0 ? (
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      {row.maxes > 0 && (
                        <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold border border-amber-500/30">
                          {row.maxes}x 180
                        </span>
                      )}
                      {row.highTons > 0 && (
                        <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-muted/30 text-muted-foreground border border-border/40">
                          {row.highTons}x 140+
                        </span>
                      )}
                      {row.tons > 0 && row.maxes === 0 && row.highTons === 0 && (
                        <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-muted/20 text-muted-foreground">
                          {row.tons}x 100+
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground/50 text-[10px]">
                      {tCompleted('noHighThrows')}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
