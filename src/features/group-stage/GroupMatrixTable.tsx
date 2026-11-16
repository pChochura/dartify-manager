'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Check, Play, Swords, Trophy, Tv } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { buildGroupMatrix, type GroupMatrixModel } from '@/domain/tournament/group-matrix';
import { detectGroupTieBreaks } from '@/domain/tournament/group-advancement';
import { AllowGroupTieBreakerDialog } from './AllowGroupTieBreakerDialog';
import { GroupTieBreakerModal } from './GroupTieBreakerModal';
import type { GroupStanding } from '@/domain/tournament/phase-engine';
import type { BoardRow, MatchRow } from '@/types/rows';
import { cn } from '@/lib/utils';
import { PlayerNameLink } from '@/components/PlayerNameLink';

interface GroupMatrixTableProps {
  standings: GroupStanding[];
  matches: MatchRow[];
  tournamentId?: string;
  qualifiersPerGroup?: number;
  wildcardPlayerIds?: Set<string>;
  highlightPlayerId?: string | null;
  boardMap?: Map<string, BoardRow>;
  onSelectMatch?: (matchId: string) => void;
  className?: string;
}

export function GroupMatrixTable({
  standings,
  matches,
  tournamentId,
  qualifiersPerGroup = 2,
  wildcardPlayerIds,
  highlightPlayerId,
  boardMap,
  onSelectMatch,
  className = '',
}: GroupMatrixTableProps) {
  const t = useTranslations('GroupStage');
  const tBracket = useTranslations('Tournament.bracket');

  const [showAllowTieBreakDialog, setShowAllowTieBreakDialog] = React.useState(false);
  const [showPlayTieBreakModal, setShowPlayTieBreakModal] = React.useState(false);

  const matrix: GroupMatrixModel = React.useMemo(() => {
    return buildGroupMatrix(standings, matches, qualifiersPerGroup, wildcardPlayerIds);
  }, [standings, matches, qualifiersPerGroup, wildcardPlayerIds]);

  const tieInfo = React.useMemo(() => {
    return detectGroupTieBreaks(matrix.groupNumber, standings, qualifiersPerGroup, matches);
  }, [matrix.groupNumber, standings, qualifiersPerGroup, matches]);

  if (matrix.players.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        "w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 rounded-none sm:rounded-surface border-x-0 sm:border-x border-y sm:border border-border/40 bg-card/15 overflow-hidden flex flex-col",
        className
      )}
    >
      {/* Matrix Card Header */}
      <div className="px-3.5 py-3 sm:px-4 sm:py-3.5 border-b border-border/40 bg-muted/10 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Trophy className="size-4 text-muted-foreground shrink-0" />
          <h3 className="text-xs sm:text-sm font-bold text-foreground truncate">
            {t('groupTitle', { letter: formatGroupLetter(matrix.groupNumber) })} {t('matrixHeading')}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-muted-foreground font-medium shrink-0">
          <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
          <span>{t('advancementCutoff', { count: qualifiersPerGroup })}</span>
        </div>
      </div>

      {/* Group Tie-Breaker Notice Banner */}
      {tieInfo && (
        <div
          className={cn(
            'px-3.5 py-2.5 sm:px-4 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs',
            tieInfo.status === 'resolved'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : tieInfo.status === 'pending'
              ? 'bg-primary/10 border-primary/30 text-primary'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            {tieInfo.status === 'resolved' ? (
              <Check className="size-4 shrink-0 text-emerald-400" />
            ) : (
              <Swords className="size-4 shrink-0 text-amber-400" />
            )}
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="font-bold">
                {tieInfo.status === 'resolved'
                  ? t('tieBreakResolvedBadge')
                  : tieInfo.status === 'pending'
                  ? t('tieBreakPendingBadge')
                  : t('tieBreakNeededTitle')}
                :
              </span>
              <span className="text-muted-foreground text-[11px] truncate">
                {tieInfo.status === 'resolved'
                  ? t('tieBreakResolvedDesc', {
                      winner:
                        standings.find((s) => s.player.id === tieInfo.winnerId)?.player.nickname || '',
                      form:
                        tieInfo.selectedForm === 'nine_darts'
                          ? t('formNineDarts')
                          : tieInfo.selectedForm === 'bull_off'
                          ? t('formBullOff')
                          : t('formGoldenLeg'),
                    })
                  : tieInfo.status === 'pending'
                  ? tieInfo.selectedForm
                    ? `${t('tieBreakPendingBadge')} (${
                        tieInfo.selectedForm === 'nine_darts'
                          ? t('formNineDarts')
                          : tieInfo.selectedForm === 'bull_off'
                          ? t('formBullOff')
                          : t('formGoldenLeg')
                      })`
                    : t('chooseResolutionTitle')
                  : t('tieBreakNeededDesc', {
                      player1: tieInfo.tiedPlayers[0]?.nickname || '',
                      player2: tieInfo.tiedPlayers[1]?.nickname || '',
                    })}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            {tieInfo.status === 'needed' && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowAllowTieBreakDialog(true)}
                className="h-7 px-2.5 text-[11px] font-bold border-amber-500/40 text-amber-300 hover:bg-amber-500/10 gap-1"
              >
                <Swords className="size-3" />
                <span>{t('allowTieBreakBtn')}</span>
              </Button>
            )}

            {tieInfo.status === 'pending' && tieInfo.tiebreakMatch && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowPlayTieBreakModal(true)}
                className="h-7 px-2.5 text-[11px] font-bold border-primary/40 text-primary hover:bg-primary/10 gap-1"
              >
                <Play className="size-3" />
                <span>{t('playTieBreakBtn')}</span>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Crosstable Matrix Scrollable Area */}
      <div className="w-full max-w-full min-w-0 overflow-x-auto stylized-scrollbar">
        <table className="w-full text-left border-collapse text-xs select-none min-w-[540px] sm:min-w-[560px]">
          <thead>
            <tr className="border-b border-border/40 text-[11px] font-semibold text-muted-foreground bg-muted/5 uppercase tracking-wider">
              {/* Sticky # column */}
              <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-center w-7 sm:w-8 sticky left-0 z-20 bg-card border-r border-border/40">
                #
              </th>

              {/* Sticky Player Name column */}
              <th className="py-2 px-2.5 sm:py-2.5 sm:px-3.5 min-w-[135px] sm:min-w-[165px] max-w-[155px] sm:max-w-none sticky left-7 sm:left-8 z-20 bg-card border-r border-border/40">
                {t('player')}
              </th>

              {/* Opponent Column Headers (1..N) */}
              {matrix.players.map((_, pIdx) => (
                <th
                  key={pIdx}
                  className="py-2 px-1 text-center font-mono w-11 min-w-[44px] sm:w-14 sm:min-w-[56px] text-muted-foreground border-r border-border/20"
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
                className="py-2.5 px-2 text-center w-11 text-muted-foreground"
                title={t('doublePctTitle')}
              >
                {t('doublePctShort')}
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
                      : row.isWildcardZone
                      ? 'bg-amber-500/[0.04] hover:bg-amber-500/[0.07]'
                      : 'hover:bg-muted/20'
                  } ${isLastQualifier ? 'border-b-2 border-b-emerald-600/40 dark:border-b-emerald-500/40' : ''}`}
                >
                  {/* Sticky # Column */}
                  <td className="py-2 px-1.5 sm:py-2.5 sm:px-3 text-center font-mono font-bold text-[11px] sticky left-0 z-10 bg-card border-r border-border/40">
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
                  <td className="py-2 px-2.5 sm:py-2.5 sm:px-3.5 sticky left-7 sm:left-8 z-10 bg-card border-r border-border/40 min-w-[135px] sm:min-w-[165px] max-w-[155px] sm:max-w-none">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <PlayerNameLink
                        name={row.player.nickname}
                        fallbackId={row.player.user_id}
                        teamPlayer1Name={row.player.team_player1_name}
                        teamPlayer2Name={row.player.team_player2_name}
                        teamPlayer1Id={row.player.team_player1_user_id}
                        teamPlayer2Id={row.player.team_player2_user_id}
                        className={`truncate text-xs sm:text-sm min-w-0 shrink ${
                          isMe
                            ? 'text-primary font-bold hover:text-primary/80'
                            : 'text-foreground font-semibold hover:text-primary'
                        }`}
                        linkClassName={`truncate text-xs sm:text-sm hover:underline transition-colors ${
                          isMe
                            ? 'text-primary font-bold hover:text-primary/80'
                            : 'text-foreground font-semibold hover:text-primary'
                        }`}
                      />
                      {row.threeDartAvg != null && row.threeDartAvg > 0 && (
                        <span className="font-mono text-[10px] sm:text-[11px] text-muted-foreground shrink-0 font-normal">
                          ({row.threeDartAvg.toFixed(1)})
                        </span>
                      )}
                      {row.seed && (
                        <span className="font-mono text-[9px] sm:text-[10px] text-muted-foreground/70 shrink-0">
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
                      if (cell.isWalkover) {
                        return (
                          <td
                            key={cIdx}
                            className="py-1 px-1 text-center border-r border-border/20"
                          >
                            <TooltipGuide
                              content={
                                t('versusPlayerTooltip', {
                                  player: row.player.nickname,
                                  opponent: opponent.nickname,
                                }) + ` • ${t('walkoverBadge')}`
                              }
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => cell.matchId && onSelectMatch?.(cell.matchId)}
                                className={cn(
                                  'w-full h-auto py-0.5 px-1 rounded-lg font-mono text-[11px] font-bold transition-all flex flex-col items-center justify-center leading-tight',
                                  cell.isWinner
                                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                                )}
                              >
                                <div className="flex items-center gap-0.5">
                                  <span>{cell.myLegsWon}</span>
                                  <span className="opacity-40 text-[10px]">:</span>
                                  <span>{cell.opponentLegsWon}</span>
                                </div>
                                <span className="text-[9px] font-mono uppercase tracking-wider font-extrabold opacity-85">
                                  {t('walkoverShort')}
                                </span>
                                {cell.myAverage != null && cell.myAverage > 0 && (
                                  <span className="font-mono text-[9px] sm:text-[10px] text-muted-foreground font-normal leading-none mt-0.5">
                                    ({cell.myAverage.toFixed(1)})
                                  </span>
                                )}
                              </Button>
                            </TooltipGuide>
                          </td>
                        );
                      }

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
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => cell.matchId && onSelectMatch?.(cell.matchId)}
                              className={cn(
                                'w-full h-auto py-0.5 sm:py-1 px-1 rounded-lg font-mono text-xs font-bold transition-all flex flex-col items-center justify-center leading-tight',
                                cell.isWinner
                                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30'
                                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                              )}
                            >
                              <div className="flex items-center gap-0.5">
                                <span>{cell.myLegsWon}</span>
                                <span className="opacity-40 text-[10px]">:</span>
                                <span>{cell.opponentLegsWon}</span>
                              </div>
                              {cell.myAverage != null && cell.myAverage > 0 && (
                                <span className="font-mono text-[9px] sm:text-[10px] text-muted-foreground font-normal leading-none mt-0.5">
                                  ({cell.myAverage.toFixed(1)})
                                </span>
                              )}
                            </Button>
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
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => cell.matchId && onSelectMatch?.(cell.matchId)}
                              className="w-full h-auto py-0.5 px-1 rounded-lg font-mono text-[11px] font-bold bg-primary/10 text-primary border border-primary/30 flex flex-col items-center justify-center leading-tight hover:bg-primary/20 hover:text-primary"
                            >
                              <div className="flex items-center gap-0.5">
                                <span>{cell.myLegsWon}</span>
                                <span className="opacity-50">:</span>
                                <span>{cell.opponentLegsWon}</span>
                              </div>
                              {cell.myAverage != null && cell.myAverage > 0 && (
                                <span className="font-mono text-[9px] sm:text-[10px] text-muted-foreground font-normal leading-none mt-0.5">
                                  ({cell.myAverage.toFixed(1)})
                                </span>
                              )}
                              {board && (
                                <span className="text-[9px] font-mono opacity-80 flex items-center gap-0.5 mt-0.5">
                                  <Tv className="size-2.5" />
                                  <span>T{board.board_number}</span>
                                </span>
                              )}
                            </Button>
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
                          <TooltipGuide
                            content={
                              cell.matchOrder != null
                                ? t('incomingMatch', { order: cell.matchOrder })
                                : t('pending')
                            }
                          >
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => cell.matchId && onSelectMatch?.(cell.matchId)}
                              className="w-full h-auto py-1 px-1 text-muted-foreground/60 hover:text-foreground text-[11px] font-mono font-medium rounded hover:bg-muted/30 transition-colors"
                            >
                              {cell.matchOrder != null ? cell.matchOrder : 'vs'}
                            </Button>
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

                  {/* Double % */}
                  <td className="py-2.5 px-2 text-center font-mono text-muted-foreground text-[11px]">
                    {row.doublePercentage != null ? `${row.doublePercentage}%` : '—'}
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

      {showAllowTieBreakDialog && tieInfo && (
        <AllowGroupTieBreakerDialog
          open={showAllowTieBreakDialog}
          onOpenChange={setShowAllowTieBreakDialog}
          tournamentId={tournamentId || matches[0]?.tournament_id || ''}
          groupNumber={matrix.groupNumber}
          tiedPlayers={tieInfo.tiedPlayers}
        />
      )}

      {showPlayTieBreakModal && tieInfo?.tiebreakMatch && (
        <GroupTieBreakerModal
          open={showPlayTieBreakModal}
          onOpenChange={setShowPlayTieBreakModal}
          tournamentId={tournamentId || matches[0]?.tournament_id || ''}
          match={tieInfo.tiebreakMatch}
          tiedPlayers={tieInfo.tiedPlayers}
          allowedForms={tieInfo.allowedForms}
          initialSelectedForm={tieInfo.selectedForm}
        />
      )}
    </div>
  );
}
