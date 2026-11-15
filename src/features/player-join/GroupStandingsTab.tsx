'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Users, BarChart2, Target, Swords } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import { EmptyState } from '@/components/EmptyState';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { InlineNotice } from '@/components/InlineNotice';
import { getGroupAdvancementHint, detectGroupTieBreaks } from '@/domain/tournament/group-advancement';
import { GroupTieBreakerModal } from '@/features/group-stage/GroupTieBreakerModal';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { getEffectiveMatchLegs } from '@/domain/tournament/match-resolution';
import type { PlayerGroupContext, GroupOverview } from '@/domain/tournament/player-in-play';
import type { BoardRow, PlayerRow, TournamentRow } from '@/types/rows';
import { cn } from '@/lib/utils';

interface GroupStandingsTabProps {
  groupContext: PlayerGroupContext | null;
  allGroups: GroupOverview[];
  storedPlayerId: string;
  tournament: TournamentRow;
  playerMap: Map<string, PlayerRow>;
  boardMap: Map<string, BoardRow>;
  onOpenAllGroups: () => void;
  onSelectMatch?: (matchId: string) => void;
}

export function GroupStandingsTab({
  groupContext,
  allGroups,
  storedPlayerId,
  tournament,
  playerMap,
  boardMap,
  onOpenAllGroups,
  onSelectMatch,
}: GroupStandingsTabProps) {
  const tPlay = useTranslations('PlayerInPlay');
  const tGroup = useTranslations('GroupStage');
  const [viewMode, setViewMode] = useState<'table' | 'matches'>('table');
  const [showTieBreakModal, setShowTieBreakModal] = useState(false);

  if (!groupContext) {
    return (
      <div className="rounded-2xl border border-border/50 bg-card/30 p-5 text-center text-xs text-muted-foreground">
        <Users className="size-6 text-muted-foreground/40 mx-auto mb-1.5" />
        <p>{tPlay('noGroupStandings')}</p>
      </div>
    );
  }

  const { standings, qualifiersPerGroup, matches } = groupContext;

  const advancementHint = getGroupAdvancementHint(
    storedPlayerId,
    standings,
    qualifiersPerGroup,
    matches
  );

  const tieInfo = detectGroupTieBreaks(
    groupContext.groupNumber,
    standings,
    qualifiersPerGroup,
    matches
  );

  return (
    <div className="rounded-2xl border border-border/50 bg-card/30 p-3.5 sm:p-4 flex flex-col gap-3">
      {/* Group Card Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="size-4 text-muted-foreground shrink-0" />
          <div className="min-w-0 flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-bold text-foreground truncate">
              {tGroup('groupTitle', { letter: formatGroupLetter(groupContext.groupNumber) })}
            </h3>
            <Badge
              variant="outline"
              className={cn(
                'font-semibold text-[11px] px-2 py-0.5 rounded-lg shrink-0',
                groupContext.isQualifying
                  ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                  : 'border-border/60 text-muted-foreground bg-muted/20'
              )}
            >
              {groupContext.isQualifying
                ? tGroup('advancingRankBadge', { rank: groupContext.rank })
                : tGroup('nonAdvancingRankBadge', { rank: groupContext.rank })}
            </Badge>
          </div>
        </div>

        {/* Action: Open all groups dialog if multiple groups exist */}
        {allGroups.length > 1 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenAllGroups}
            className="h-8 rounded-xl text-xs gap-1.5 font-semibold self-start sm:self-auto shrink-0"
          >
            <BarChart2 className="size-3.5" />
            <span>
              {tPlay('allGroupsBtn')} ({allGroups.length})
            </span>
          </Button>
        )}
      </div>

      {/* Sub-Switcher: Table vs Fixtures */}
      <div className="w-full">
        <SegmentedControl
          value={viewMode}
          onChange={(val) => setViewMode(val as 'table' | 'matches')}
          size="sm"
          options={[
            { value: 'table', label: tPlay('viewModeTable') },
            { value: 'matches', label: tPlay('viewModeMatches') },
          ]}
        />
      </div>

      {/* Advancement Hint & Tiebreak Notice */}
      {advancementHint && (
        <InlineNotice
          tone={
            advancementHint.status === 'qualified' || advancementHint.status === 'guaranteed'
              ? 'success'
              : advancementHint.status === 'eliminated'
              ? 'error'
              : 'information'
          }
          className="text-xs"
        >
          {advancementHint.status === 'qualified'
            ? tPlay('advancementHintQualified', { rank: advancementHint.rank })
            : advancementHint.status === 'guaranteed'
            ? tPlay('advancementHintGuaranteed')
            : advancementHint.status === 'in_qualifying_spot'
            ? tPlay('advancementHintInSpot')
            : advancementHint.status === 'needs_wins'
            ? tPlay('advancementHintNeedsWins', {
                count: advancementHint.winsNeeded || 1,
                remaining: advancementHint.remainingMatchesCount,
              })
            : tPlay('advancementHintEliminated')}
        </InlineNotice>
      )}

      {tieInfo && (
        <InlineNotice
          tone={
            tieInfo.status === 'resolved'
              ? 'success'
              : tieInfo.status === 'pending'
              ? 'information'
              : 'error'
          }
          className="text-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full">
            <span>
              {tieInfo.status === 'resolved'
                ? tPlay('goldenLegDecidedHint')
                : tieInfo.status === 'pending'
                ? tieInfo.selectedForm
                  ? `${tGroup('tieBreakPendingBadge')} (${
                      tieInfo.selectedForm === 'nine_darts'
                        ? tGroup('formNineDarts')
                        : tieInfo.selectedForm === 'bull_off'
                        ? tGroup('formBullOff')
                        : tGroup('formGoldenLeg')
                    })`
                  : tPlay('goldenLegPendingHint')
                : tPlay('goldenLegNeededHint')}
            </span>

            {tieInfo.status === 'pending' && tieInfo.tiebreakMatch && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowTieBreakModal(true)}
                className="h-7 px-2.5 text-[11px] font-bold shrink-0 gap-1 border-primary/40 text-primary hover:bg-primary/10 self-start sm:self-auto"
              >
                <Swords className="size-3" />
                <span>
                  {!tieInfo.selectedForm
                    ? tGroup('chooseResolutionTitle')
                    : tGroup('playTieBreakBtn')}
                </span>
              </Button>
            )}
          </div>
        </InlineNotice>
      )}

      {/* View 1: Standings Table */}
      {viewMode === 'table' ? (
        <div className="w-full rounded-xl border border-border/40 bg-card/20 overflow-hidden divide-y divide-border/30">
          {/* Table Header Row */}
          <div className="px-3 py-1.5 bg-muted/20 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="w-5 text-center">#</span>
              <span>{tGroup('player')}</span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 font-mono text-[11px] shrink-0 text-right">
              <span className="w-6 text-center">{tGroup('playedShort')}</span>
              <span className="w-6 text-center font-bold text-foreground">{tGroup('wonShort')}</span>
              <span className="w-10 text-center">{tPlay('legsHeader')}</span>
              <span className="w-8 text-center">{tGroup('legDiffShort')}</span>
              <span className="w-8 text-center" title={tGroup('doublePctTitle')}>{tGroup('doublePctShort')}</span>
            </div>
          </div>

          {/* Standings Rows */}
          {standings.map((standing, index) => {
            const rank = index + 1;
            const isQualifying = rank <= qualifiersPerGroup;
            const isMe = standing.player.id === storedPlayerId;
            const legDiff = standing.legsFor - standing.legsAgainst;
            const isCutlineAfterThis =
              rank === qualifiersPerGroup && rank < standings.length;

            return (
              <React.Fragment key={standing.player.id}>
                <div
                  className={cn(
                    'px-3 py-2 flex items-center justify-between text-xs transition-colors',
                    isMe
                      ? 'bg-primary/10 font-bold'
                      : isQualifying
                      ? 'bg-emerald-500/[0.02]'
                      : ''
                  )}
                >
                  {/* Rank & Player Name */}
                  <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                    <span
                      className={cn(
                        'font-mono text-[11px] size-5 rounded-full flex items-center justify-center shrink-0',
                        isQualifying
                          ? 'bg-emerald-500/15 text-emerald-400 font-bold'
                          : 'text-muted-foreground'
                      )}
                    >
                      {rank}
                    </span>
                    <PlayerNameLink
                      name={standing.player.nickname}
                      fallbackId={standing.player.user_id}
                      teamPlayer1Name={standing.player.team_player1_name}
                      teamPlayer2Name={standing.player.team_player2_name}
                      teamPlayer1Id={standing.player.team_player1_user_id}
                      teamPlayer2Id={standing.player.team_player2_user_id}
                      className={cn(
                        'truncate min-w-0',
                        isMe ? 'text-primary font-bold' : 'text-foreground'
                      )}
                      linkClassName="hover:underline hover:text-primary transition-colors font-medium truncate"
                    />
                    {isMe && (
                      <span className="text-[10px] text-primary shrink-0 font-bold">
                        ({tGroup('youBadge')})
                      </span>
                    )}
                  </div>

                  {/* Numeric Stats */}
                  <div className="flex items-center gap-2 sm:gap-3 font-mono text-xs shrink-0 text-right">
                    <span className="w-6 text-center text-muted-foreground">
                      {standing.played}
                    </span>
                    <span className="w-6 text-center text-foreground font-bold">
                      {standing.wins}
                    </span>
                    <span className="w-10 text-center text-muted-foreground text-[11px]">
                      {standing.legsFor}:{standing.legsAgainst}
                    </span>
                    <span
                      className={cn(
                        'w-8 text-center font-medium',
                        legDiff > 0
                          ? 'text-emerald-400'
                          : legDiff < 0
                          ? 'text-muted-foreground'
                          : 'text-muted-foreground'
                      )}
                    >
                      {legDiff > 0 ? `+${legDiff}` : legDiff}
                    </span>
                    <span className="w-8 text-center text-muted-foreground text-[11px]">
                      {standing.doublePercentage != null ? `${standing.doublePercentage}%` : '—'}
                    </span>
                  </div>
                </div>

                {/* Qualification Cutline */}
                {isCutlineAfterThis && (
                  <div className="px-3 py-1 border-t border-dashed border-emerald-500/30 bg-emerald-500/[0.04] flex items-center justify-between text-[10px] font-semibold text-emerald-400 tracking-wide select-none">
                    <span>{tPlay('qualificationCutline', { count: qualifiersPerGroup })}</span>
                    <span className="font-mono text-[9px] uppercase">{tPlay('advancementTag')}</span>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      ) : (
        /* View 2: Group Matches List */
        <div className="flex flex-col gap-2">
          {matches.length === 0 ? (
            <EmptyState
              size="compact"
              icon={<Users />}
              title={tPlay('noGroupMatches')}
            />
          ) : (
            matches.map((m) => {
              const p1 = m.player1_id ? playerMap.get(m.player1_id) ?? null : null;
              const p2 = m.player2_id ? playerMap.get(m.player2_id) ?? null : null;
              const board = m.board_id ? boardMap.get(m.board_id) ?? null : null;
              const isSettled = m.status === 'completed' || m.status === 'walkover';
              const isWalkover = m.status === 'walkover';
              const isLive = m.status === 'in_progress' || m.status === 'calling';
              const involvesMe =
                m.player1_id === storedPlayerId || m.player2_id === storedPlayerId;
              const { player1Legs, player2Legs } = getEffectiveMatchLegs(m);

              return (
                <div
                  key={m.id}
                  role={isSettled && onSelectMatch ? 'button' : undefined}
                  tabIndex={isSettled && onSelectMatch ? 0 : undefined}
                  onClick={isSettled && onSelectMatch ? () => onSelectMatch(m.id) : undefined}
                  onKeyDown={
                    isSettled && onSelectMatch
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectMatch(m.id);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    'p-2.5 sm:p-3 rounded-xl border flex flex-col gap-1.5 text-xs transition-colors select-none',
                    isSettled &&
                      onSelectMatch &&
                      'cursor-pointer hover:border-border/60 hover:bg-muted/30 active:bg-muted/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40',
                    involvesMe
                      ? 'border-border/60 bg-muted/20'
                      : 'border-border/30 bg-card/20'
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span className="font-mono">
                      {tPlay('round', { round: m.round })}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {board?.board_number && (
                        <span className="font-mono px-1.5 py-0.2 rounded bg-muted/20 border border-border/40 text-[10px]">
                          {tPlay('boardShort', { number: board.board_number })}
                        </span>
                      )}

                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px] font-semibold px-1.5 py-0 rounded',
                          isLive
                            ? 'border-primary/40 text-primary bg-primary/10'
                            : isWalkover
                            ? 'border-amber-500/30 text-amber-700 dark:text-amber-300 bg-amber-500/10'
                            : isSettled
                            ? 'border-border/40 text-muted-foreground'
                            : 'border-border/30 text-muted-foreground/60'
                        )}
                      >
                        {isLive
                          ? tPlay('statusLive')
                          : isWalkover
                          ? tPlay('statusWalkover')
                          : isSettled
                          ? tPlay('statusCompleted')
                          : tPlay('statusPending')}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {/* Player 1 */}
                    <span
                      className={cn(
                        'truncate flex-1 min-w-0 font-medium',
                        m.player1_id === storedPlayerId
                          ? 'text-primary font-bold'
                          : 'text-foreground'
                      )}
                    >
                      {p1?.nickname || tPlay('tbd')}
                    </span>

                    {/* Legs Score */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="px-2 py-0.5 rounded-md bg-muted/30 border border-border/30 font-mono font-bold text-xs">
                        {player1Legs} : {player2Legs}
                      </div>
                      {isWalkover && (
                        <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400">
                          W.O.
                        </span>
                      )}
                    </div>

                    {/* Player 2 */}
                    <span
                      className={cn(
                        'truncate flex-1 min-w-0 text-right font-medium',
                        m.player2_id === storedPlayerId
                          ? 'text-primary font-bold'
                          : 'text-foreground'
                      )}
                    >
                      {p2?.nickname || tPlay('tbd')}
                    </span>
                  </div>

                  {/* Scorer CTA if match is live and involves me */}
                  {involvesMe && isLive && (
                    <Button
                      asChild
                      size="sm"
                      className="w-full h-8 rounded-lg text-xs font-bold gap-1.5 mt-0.5 bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      <Link
                        href={`/match/${m.id}?from=/join/${encodeURIComponent(tournament.public_slug)}&player=${encodeURIComponent(storedPlayerId)}`}
                      >
                        <Target className="size-3.5" />
                        <span>{tPlay('enterMatchScorer')}</span>
                      </Link>
                    </Button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {showTieBreakModal && tieInfo?.tiebreakMatch && (
        <GroupTieBreakerModal
          open={showTieBreakModal}
          onOpenChange={setShowTieBreakModal}
          tournamentId={tournament.id}
          match={tieInfo.tiebreakMatch}
          tiedPlayers={tieInfo.tiedPlayers}
          allowedForms={tieInfo.allowedForms}
          initialSelectedForm={tieInfo.selectedForm}
        />
      )}
    </div>
  );
}
