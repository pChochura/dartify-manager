'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Trophy, Tv } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { TooltipGuide } from '@/components/ui/tooltip';
import { buildGroupMatrix, type GroupMatrixModel } from '@/domain/tournament/group-matrix';
import type { GroupStanding } from '@/domain/tournament/phase-engine';
import type { BoardRow, MatchRow } from '@/types/rows';

interface GroupMatrixTableProps {
  standings: GroupStanding[];
  matches: MatchRow[];
  qualifiersPerGroup?: number;
  highlightPlayerId?: string | null;
  boardMap?: Map<string, BoardRow>;
  onSelectMatch?: (matchId: string) => void;
  className?: string;
}

export function GroupMatrixTable({
  standings,
  matches,
  qualifiersPerGroup = 2,
  highlightPlayerId,
  boardMap,
  onSelectMatch,
  className = '',
}: GroupMatrixTableProps) {
  const t = useTranslations('GroupStage');
  const tBracket = useTranslations('Tournament.bracket');

  const matrix: GroupMatrixModel = React.useMemo(() => {
    return buildGroupMatrix(standings, matches, qualifiersPerGroup);
  }, [standings, matches, qualifiersPerGroup]);

  if (matrix.players.length === 0) {
    return null;
  }

  return (
    <div
      className={`rounded-2xl border border-border/50 bg-card overflow-hidden shadow-xs flex flex-col ${className}`}
    >
      {/* Matrix Card Header */}
      <div className="px-4 py-3.5 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 text-primary shrink-0" />
          <h3 className="text-sm font-bold text-foreground">
            {t('groupTitle', { number: matrix.groupNumber })} {t('matrixHeading')}
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
          <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
          <span>{t('advancementCutoff', { count: qualifiersPerGroup })}</span>
        </div>
      </div>

      {/* Nakka-Style Matrix Scrollable Area */}
      <div className="overflow-x-auto stylized-scrollbar">
        <table className="w-full text-left border-collapse text-xs select-none min-w-[560px]">
          <thead>
            <tr className="border-b border-border/40 text-[11px] font-semibold text-muted-foreground bg-muted/5 uppercase tracking-wider">
              {/* Sticky # column */}
              <th className="py-2.5 px-3 text-center w-8 sticky left-0 z-20 bg-card border-r border-border/40">
                #
              </th>

              {/* Sticky Player Name column */}
              <th className="py-2.5 px-3.5 min-w-[130px] sm:min-w-[160px] sticky left-8 z-20 bg-card border-r border-border/40">
                {t('player')}
              </th>

              {/* Opponent Column Headers (1..N) */}
              {matrix.players.map((_, pIdx) => (
                <th
                  key={pIdx}
                  className="py-2 px-1 text-center font-mono w-12 min-w-[48px] sm:w-14 sm:min-w-[56px] text-muted-foreground border-r border-border/20"
                >
                  {pIdx + 1}
                </th>
              ))}

              {/* Trailing Summary Metric Headers */}
              <th
                className="py-2.5 px-2 text-center w-10 border-l border-border/50 text-muted-foreground"
                title={t('played')}
              >
                {t('playedShort')}
              </th>
              <th
                className="py-2.5 px-2 text-center w-10 text-muted-foreground"
                title={t('won')}
              >
                {t('wonShort')}
              </th>
              <th
                className="py-2.5 px-2 text-center w-10 text-muted-foreground"
                title={t('lost')}
              >
                {t('lostShort')}
              </th>
              <th
                className="py-2.5 px-2.5 text-center w-12 text-muted-foreground"
                title={t('legDiff')}
              >
                {t('legDiffShort')}
              </th>
              <th
                className="py-2.5 px-2.5 text-center w-12 font-bold text-foreground bg-muted/10 border-x border-border/40"
                title={t('points')}
              >
                {t('pointsShort')}
              </th>
              <th className="py-2.5 px-3 text-center w-12 text-muted-foreground">
                {t('rankShort')}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border/30">
            {matrix.rows.map((row, rIdx) => {
              const isMe = highlightPlayerId === row.player.id;
              const isLastQualifier =
                row.rank === qualifiersPerGroup && row.rank < matrix.rows.length;

              return (
                <tr
                  key={row.player.id}
                  className={`transition-colors ${
                    isMe
                      ? 'bg-primary/10 font-medium'
                      : row.isQualifying
                      ? 'bg-emerald-500/[0.03] hover:bg-muted/20'
                      : 'hover:bg-muted/20'
                  } ${isLastQualifier ? 'border-b-2 border-b-emerald-600/40 dark:border-b-emerald-500/40' : ''}`}
                >
                  {/* Sticky # Column */}
                  <td className="py-2.5 px-3 text-center font-mono font-bold text-[11px] sticky left-0 z-10 bg-card border-r border-border/40">
                    <span
                      className={`inline-flex items-center justify-center size-5 rounded-full text-[10px] ${
                        row.isQualifying
                          ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-extrabold'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {rIdx + 1}
                    </span>
                  </td>

                  {/* Sticky Player Name Column */}
                  <td className="py-2.5 px-3.5 sticky left-8 z-10 bg-card border-r border-border/40 min-w-[130px] sm:min-w-[160px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {row.player.user_id ? (
                        <Link
                          href={`/player/${row.player.user_id}`}
                          className={`truncate text-xs sm:text-sm hover:underline transition-colors ${
                            isMe
                              ? 'text-primary font-bold hover:text-primary/80'
                              : 'text-foreground font-semibold hover:text-primary'
                          }`}
                        >
                          {row.player.nickname}
                        </Link>
                      ) : (
                        <span
                          className={`truncate text-xs sm:text-sm ${
                            isMe
                              ? 'text-primary font-bold'
                              : 'text-foreground font-semibold'
                          }`}
                        >
                          {row.player.nickname}
                        </span>
                      )}
                      {row.seed && (
                        <span className="font-mono text-[10px] text-muted-foreground/70 shrink-0">
                          #{row.seed}
                        </span>
                      )}
                      {isMe && (
                        <Badge
                          variant="outline"
                          className="text-[9px] px-1 py-0 rounded border-primary/30 bg-primary/15 text-primary shrink-0"
                        >
                          {t('youBadge')}
                        </Badge>
                      )}
                    </div>
                  </td>

                  {/* Opponent Match Result Cells (1..N) */}
                  {row.cells.map((cell, cIdx) => {
                    const opponent = matrix.players[cIdx];

                    // Diagonal Self-Match (Shaded)
                    if (cell.isDiagonal) {
                      return (
                        <td
                          key={cIdx}
                          className="py-2 px-1 text-center bg-muted/40 dark:bg-muted/20 border-r border-border/20 text-muted-foreground/30 font-mono text-xs select-none"
                        >
                          —
                        </td>
                      );
                    }

                    // Completed Match
                    if (
                      (cell.status === 'completed' || cell.status === 'walkover') &&
                      cell.myLegsWon != null &&
                      cell.opponentLegsWon != null
                    ) {
                      return (
                        <td
                          key={cIdx}
                          className="py-1 px-1 text-center border-r border-border/20"
                        >
                          <TooltipGuide
                            content={t('versusPlayerTooltip', {
                              player: row.player.nickname,
                              opponent: opponent.nickname,
                            })}
                          >
                            <button
                              type="button"
                              onClick={() => cell.matchId && onSelectMatch?.(cell.matchId)}
                              className={`w-full py-1 rounded-lg font-mono text-xs font-bold transition-all flex items-center justify-center gap-0.5 ${
                                cell.isWinner
                                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30'
                                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                              }`}
                            >
                              <span>{cell.myLegsWon}</span>
                              <span className="opacity-40 text-[10px]">:</span>
                              <span>{cell.opponentLegsWon}</span>
                            </button>
                          </TooltipGuide>
                        </td>
                      );
                    }

                    // In-Progress / Calling Match
                    if (
                      (cell.status === 'in_progress' || cell.status === 'calling') &&
                      cell.myLegsWon != null &&
                      cell.opponentLegsWon != null
                    ) {
                      const board = cell.boardId && boardMap ? boardMap.get(cell.boardId) : null;

                      return (
                        <td
                          key={cIdx}
                          className="py-1 px-1 text-center border-r border-border/20"
                        >
                          <TooltipGuide
                            content={t('inProgress')}
                          >
                            <button
                              type="button"
                              onClick={() => cell.matchId && onSelectMatch?.(cell.matchId)}
                              className="w-full py-0.5 rounded-lg font-mono text-[11px] font-bold bg-primary/10 text-primary border border-primary/30 flex flex-col items-center justify-center leading-tight hover:bg-primary/20 motion-safe:animate-pulse"
                            >
                              <div className="flex items-center gap-0.5">
                                <span>{cell.myLegsWon}</span>
                                <span className="opacity-50">:</span>
                                <span>{cell.opponentLegsWon}</span>
                              </div>
                              {board && (
                                <span className="text-[9px] font-mono opacity-80 flex items-center gap-0.5">
                                  <Tv className="size-2.5" />
                                  <span>T{board.board_number}</span>
                                </span>
                              )}
                            </button>
                          </TooltipGuide>
                        </td>
                      );
                    }

                    // Pending Match
                    return (
                      <td
                        key={cIdx}
                        className="py-2 px-1 text-center border-r border-border/20 font-mono text-xs text-muted-foreground/40"
                      >
                        {cell.matchId ? (
                          <TooltipGuide content={t('pending')}>
                            <button
                              type="button"
                              onClick={() => cell.matchId && onSelectMatch?.(cell.matchId)}
                              className="w-full py-1 text-muted-foreground/40 hover:text-foreground text-[10px] rounded hover:bg-muted/30"
                            >
                              vs
                            </button>
                          </TooltipGuide>
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  })}

                  {/* Played */}
                  <td className="py-2.5 px-2 text-center font-mono text-muted-foreground border-l border-border/50">
                    {row.played}
                  </td>

                  {/* Won */}
                  <td className="py-2.5 px-2 text-center font-mono font-bold text-foreground">
                    {row.wins}
                  </td>

                  {/* Lost */}
                  <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">
                    {row.losses}
                  </td>

                  {/* Leg Difference */}
                  <td className="py-2.5 px-2.5 text-center font-mono font-bold text-xs">
                    <span
                      className={
                        row.legDifference > 0
                          ? 'text-emerald-800 dark:text-emerald-300'
                          : row.legDifference < 0
                          ? 'text-destructive'
                          : 'text-muted-foreground'
                      }
                    >
                      {row.legDifference > 0 ? `+${row.legDifference}` : row.legDifference}
                    </span>
                  </td>

                  {/* Points (Standing Wins) */}
                  <td className="py-2.5 px-2.5 text-center font-mono font-black text-sm text-foreground bg-muted/15 border-x border-border/40">
                    {row.points}
                  </td>

                  {/* Final Rank & Qualification Indicator */}
                  <td className="py-2.5 px-3 text-center">
                    {row.isQualifying ? (
                      <Badge
                        variant="outline"
                        className="px-2 py-0.5 text-[10px] font-bold border-emerald-600/30 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 bg-emerald-500/10 rounded-md"
                      >
                        {tBracket('qualifying')}
                      </Badge>
                    ) : (
                      <span className="text-[10px] text-muted-foreground/60 font-medium">
                        {t('eliminated')}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
