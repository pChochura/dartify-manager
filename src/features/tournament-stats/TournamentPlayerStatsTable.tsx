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

  const hasFirstNine = React.useMemo(() => {
    return stats.some((s) => s.firstNineAvg != null && s.firstNineAvg > 0);
  }, [stats]);

  const hasAnyCenturyCheckout = React.useMemo(() => {
    return stats.some((s) => s.highCheckouts && s.highCheckouts.length > 0);
  }, [stats]);

  const renderTh = (
    field: StatsSortField,
    label: string,
    align: 'left' | 'center' | 'right' = 'center',
    widthClass = '',
    title?: string,
    stickyClass?: string
  ) => {
    const isSorted = sortField === field;
    return (
      <th
        className={cn(
          'py-2.5 px-2 cursor-pointer transition-colors select-none text-[11px] font-semibold uppercase tracking-wider',
          align === 'left' && 'text-left',
          align === 'center' && 'text-center',
          align === 'right' && 'text-right',
          widthClass,
          stickyClass,
          isSorted
            ? 'text-foreground font-bold bg-muted/40 dark:bg-muted/30'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/20'
        )}
        title={title || label}
        onClick={() => onSort?.(field)}
      >
        <span
          className={cn(
            'inline-flex items-center gap-1',
            align === 'left' && 'justify-start',
            align === 'center' && 'justify-center',
            align === 'right' && 'justify-end w-full'
          )}
        >
          <span>{label}</span>
          {isSorted && (
            sortDirection === 'asc' ? (
              <ChevronUp className="size-3.5 inline text-primary shrink-0" />
            ) : (
              <ChevronDown className="size-3.5 inline text-primary shrink-0" />
            )
          )}
        </span>
      </th>
    );
  };

  return (
    <div
      className={cn(
        'w-full max-w-full min-w-0 overflow-x-auto stylized-scrollbar rounded-xl border border-border/40 bg-card shadow-xs transition-all duration-200 ease-out',
        className
      )}
    >
      <table className="w-full text-left border-collapse text-xs select-none min-w-[900px] lg:min-w-[1100px]">
        <thead>
          <tr className="bg-muted/25 border-b border-border/40">
            {/* 1. Rank [Poz] */}
            {renderTh('rank', t('tableRank'), 'center', 'w-12', t('tableRank'), 'sticky left-0 bg-muted/95 backdrop-blur-xs z-20')}

            {/* 2. Player [GRACZ] */}
            {renderTh('player', t('tablePlayer'), 'left', 'min-w-[160px]', t('tablePlayer'), 'sticky left-12 bg-muted/95 backdrop-blur-xs z-20 border-r border-border/40')}

            {/* 3. Matches [M] */}
            {renderTh('matches', t('tableMatches'), 'center', 'w-10', t('tableMatches'))}

            {/* 4. Won [W] */}
            {renderTh('wins', t('tableWon'), 'center', 'w-10', t('tableWon'))}

            {/* 5. Lost [P] */}
            {renderTh('losses', t('tableLost'), 'center', 'w-10', t('tableLost'))}

            {/* 6. Win % [%ZW] */}
            {renderTh('winRate', t('tableWinPct'), 'center', 'w-14', t('winRate'))}

            {/* 7. Legs [LEGI] */}
            {renderTh('legsWon', t('tableLegs'), 'center', 'w-16', t('tableLegs'))}

            {/* 8. Leg Diff [+-] */}
            {renderTh('legDiff', t('tableLegDiff'), 'center', 'w-12', t('tableLegDiff'))}

            {/* 9. Double % [% Podwójnych] */}
            {renderTh('doublePercentage', t('tableDoublePct'), 'center', 'w-16', t('doublePct'))}

            {/* 10. 3-Dart Avg [Śr. 3 lotek] */}
            {renderTh('average', t('tableAvg'), 'right', 'w-20', t('threeDartAvg'))}

            {/* 11. First 9 Avg [Śr. pierwsze 9 lotek] */}
            {hasFirstNine && renderTh('firstNineAvg', t('tableFirstNine'), 'right', 'w-20', t('firstNineAvg'))}

            {/* 12. Best Match [Najlepszy mecz] */}
            {renderTh('highestAverage', t('tableBestAvg'), 'right', 'w-20', t('tableBestAvg'))}

            {/* 13. Fastest Leg [Najszybszy leg] (< 21 darts) */}
            {renderTh('bestLegDarts', t('tableFastestLeg'), 'center', 'w-24', t('fastestLegs'))}

            {/* 14. 100+ Throws [Rzuty +100] */}
            {renderTh('highThrows', t('tableHighThrows'), 'center', 'min-w-[140px]', t('tableHighThrows'))}

            {/* 15. Century Checkouts [Wysokie zamknięcia] */}
            {hasAnyCenturyCheckout && renderTh('highestCheckout', t('tableCenturyCheckouts'), 'center', 'min-w-[130px]', t('tableCenturyCheckouts'))}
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
                  'group transition-colors hover:bg-muted/15',
                  isMe && 'bg-primary/[0.08] dark:bg-primary/[0.12] border-l-2 border-l-primary',
                  !isMe && is1st && 'bg-primary/[0.04]',
                  !isMe && is2nd && 'bg-muted/[0.04]',
                  !isMe && is3rd && 'bg-muted/[0.02]'
                )}
              >
                {/* 1. Rank (Sticky) */}
                <td className="py-2.5 px-3 text-center font-mono font-bold sticky left-0 bg-card group-hover:bg-muted/15 z-10">
                  {row.rank <= 3 ? (
                    <span
                      className={cn(
                        'inline-flex size-6 items-center justify-center rounded-full text-xs font-black',
                        is1st && 'bg-primary/20 text-primary border border-primary/40',
                        is2nd && 'bg-muted/40 text-foreground border border-border/70',
                        is3rd && 'bg-muted/20 text-muted-foreground border border-border/50'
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

                {/* 2. Player Name (Sticky) */}
                <td className="py-2.5 px-3 font-semibold text-foreground sticky left-12 bg-card group-hover:bg-muted/15 z-10 border-r border-border/40">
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

                {/* 3. Matches Played (M) */}
                <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">
                  {row.matchesPlayed}
                </td>

                {/* 4. Won (W) */}
                <td className="py-2.5 px-2 text-center font-mono font-bold text-foreground">
                  {row.matchesWon}
                </td>

                {/* 5. Lost (P) */}
                <td className="py-2.5 px-2 text-center font-mono text-muted-foreground/70">
                  {row.matchesLost}
                </td>

                {/* 6. Win % (%ZW) */}
                <td className="py-2.5 px-2 text-center font-mono text-xs">
                  <span className={row.winRate >= 50 && row.matchesPlayed > 0 ? 'text-primary font-semibold' : 'text-muted-foreground'}>
                    {row.matchesPlayed > 0 ? `${row.winRate}%` : '—'}
                  </span>
                </td>

                {/* 7. Legs Won:Lost (LEGI) */}
                <td className="py-2.5 px-2.5 text-center font-mono text-[11px] text-muted-foreground">
                  {row.legsWon}:{row.legsLost}
                </td>

                {/* 8. Leg Difference (+-) */}
                <td className="py-2.5 px-2.5 text-center font-mono font-semibold text-xs">
                  <span
                    className={
                      row.legDiff > 0
                        ? 'text-primary'
                        : row.legDiff < 0
                        ? 'text-destructive'
                        : 'text-muted-foreground'
                    }
                  >
                    {row.legDiff > 0 ? `+${row.legDiff}` : row.legDiff}
                  </span>
                </td>

                {/* 9. Double % (% Podwójnych) */}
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

                {/* 10. 3-Dart Average (Śr. 3 lotek) */}
                <td className="py-2.5 px-3 text-right font-mono font-bold text-xs text-foreground">
                  {row.average != null ? row.average.toFixed(1) : '—'}
                </td>

                {/* 11. First 9 Average (Śr. pierwsze 9 lotek) */}
                {hasFirstNine && (
                  <td className="py-2.5 px-2.5 text-right font-mono text-xs text-muted-foreground">
                    {row.firstNineAvg != null ? row.firstNineAvg.toFixed(1) : '—'}
                  </td>
                )}

                {/* 12. Best Match Average (Najlepszy mecz) */}
                <td className="py-2.5 px-3 text-right font-mono text-xs text-muted-foreground">
                  {row.highestAverage != null ? row.highestAverage.toFixed(1) : '—'}
                </td>

                {/* 13. Fastest Leg (Najszybszy leg) (< 21 darts) */}
                <td className="py-2.5 px-2.5 text-center font-mono text-xs">
                  {row.bestLegDarts != null && row.bestLegDarts < 21 ? (
                    <span className="font-bold text-primary">
                      {t('fastestLegDarts', { count: row.bestLegDarts })}
                    </span>
                  ) : (
                    <span className="text-muted-foreground/50 text-xs">—</span>
                  )}
                </td>

                {/* 14. 100+ Throws Breakdown (Rzuty +100: 180, 171 gold, 140-170, 100-139) */}
                <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                  {row.maxes > 0 || row.ton71s > 0 || row.highTons > 0 || row.tons > 0 ? (
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      {/* 180 Maximum */}
                      {row.maxes > 0 && (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold border border-primary/30"
                          title={t('ton180Label', { count: row.maxes })}
                        >
                          {row.maxes}x 180
                        </span>
                      )}

                      {/* 171 Golden Maximum (3x T19) */}
                      {row.ton71s > 0 && (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 font-bold border border-amber-500/40 shadow-[0_0_8px_rgba(245,158,11,0.2)]"
                          title={t('ton171Label', { count: row.ton71s })}
                        >
                          {row.ton71s}x 171
                        </span>
                      )}

                      {/* 140-170 High Tons */}
                      {row.highTons > 0 && (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded bg-muted/30 text-muted-foreground border border-border/40"
                          title={t('ton140Label', { count: row.highTons })}
                        >
                          {row.highTons}x 140+
                        </span>
                      )}

                      {/* 100-139 Tons */}
                      {row.tons > 0 && row.maxes === 0 && row.ton71s === 0 && row.highTons === 0 && (
                        <span
                          className="inline-flex items-center px-1.5 py-0.5 rounded bg-muted/20 text-muted-foreground border border-border/30"
                          title={t('ton100Label', { count: row.tons })}
                        >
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

                {/* 15. Individual Century Checkouts (Wysokie zamknięcia >= 100) */}
                {hasAnyCenturyCheckout && (
                  <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                    {row.highCheckouts && row.highCheckouts.length > 0 ? (
                      <div className="flex items-center justify-center gap-1 flex-wrap max-w-[200px] mx-auto">
                        {row.highCheckouts.map((co, idx) => (
                          <span
                            key={`${row.player.id}_co_${co}_${idx}`}
                            className="inline-flex items-center px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono font-bold text-[11px] border border-primary/25 shadow-2xs"
                          >
                            {co}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted-foreground/50 text-[10px]">—</span>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
