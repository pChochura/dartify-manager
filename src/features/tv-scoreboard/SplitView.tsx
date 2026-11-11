'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Swords } from '@/components/icons';
import { EmptyState } from '@/components/EmptyState';
import { cn } from '@/lib/utils';
import { AutoFitContainer } from './AutoFitContainer';
import { TVBoardCard } from './TVBoardCard';
import { parseTournamentPhases, createDefaultTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { getGroupStandings, resolveWildcardPlayerIds } from '@/domain/tournament/phase-engine';
import { getEffectiveMatchLegs } from '@/domain/tournament/match-resolution';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import type { TvViewModel } from './model';

/**
 * SplitView: Active boards on the left, live stage standings/progression on the right.
 */
export function SplitView({ model }: { model: TvViewModel }) {
  const {
    t,
    tournament,
    boards,
    matches,
    players,
    playerMap,
    getRoundTitle,
  } = model;

  const tBracket = useTranslations('Tournament.bracket');
  const tGroup = useTranslations('GroupStage');

  // Strict ascending board ordering ensures Board 1, 2, 3.. maintain fixed slots
  const sortedBoards = [...boards].sort((a, b) => a.board_number - b.board_number);

  const phases = (() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length
      ? stored
      : createDefaultTournamentPhases(
          (tournament.bracket_type as TournamentPhaseFormat) || 'single_elimination',
          tournament.max_players || 16
        );
  })();

  const groupMatches = matches.filter((m) => m.group_number != null);
  const hasActiveGroups = groupMatches.length > 0;

  // Resolve group phase data if applicable
  const groupPhaseIndex = phases.findIndex((p) => p.format === 'groups' || p.format === 'round_robin');
  const activePhaseIndex = groupPhaseIndex !== -1 ? groupPhaseIndex : (groupMatches[0]?.phase_index ?? 0);
  const groupPhase = phases[activePhaseIndex];
  const groupPhaseMatches = useMemo(
    () => matches.filter((m) => (m.phase_index ?? 0) === activePhaseIndex),
    [matches, activePhaseIndex]
  );
  const groupCount = groupPhase?.format === 'round_robin' ? 1 : (groupPhase?.groupCount ?? 1);
  const qualifiersPerGroup = groupPhase?.qualifiersPerGroup ?? 2;
  const allGroupStandings = useMemo(
    () => (hasActiveGroups ? getGroupStandings(groupPhaseMatches, players, groupCount) : []),
    [hasActiveGroups, groupPhaseMatches, players, groupCount]
  );

  const wildcardPlayerIds = useMemo(() => {
    if (!groupPhase?.wildcardCount || groupPhase.wildcardCount <= 0 || allGroupStandings.length === 0) {
      return new Set<string>();
    }
    return resolveWildcardPlayerIds(
      allGroupStandings,
      qualifiersPerGroup,
      Boolean(groupPhase.extraQualifierForLargerGroups),
      groupPhase.wildcardCount,
      groupPhaseMatches
    );
  }, [allGroupStandings, qualifiersPerGroup, groupPhase?.extraQualifierForLargerGroups, groupPhase?.wildcardCount, groupPhaseMatches]);

  // Recent completed matches for knockout progression
  const recentCompletedMatches = matches
    .filter((m) => m.status === 'completed' || m.status === 'walkover')
    .slice(-4)
    .reverse();

  return (
    <AutoFitContainer key="split" autoScroll={model.autoScroll}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full py-1 items-start">
        {/* Left 7 cols: Active Dartboards Tiles */}
        <div className="lg:col-span-7 flex flex-col gap-3.5">
          <div className={cn('grid grid-cols-1 sm:grid-cols-2 gap-3.5', sortedBoards.length > 8 && '2xl:grid-cols-3')}>
            {sortedBoards.map((board) => {
              const match = board.current_match_id
                ? matches.find((m) => m.id === board.current_match_id)
                : matches.find((m) => m.board_id === board.id && m.status !== 'completed' && m.status !== 'walkover') ||
                  matches.find((m) => m.board_id === board.id);
              const p1 = match?.player1_id ? playerMap.get(match.player1_id) : null;
              const p2 = match?.player2_id ? playerMap.get(match.player2_id) : null;
              const referee = match?.referee_id ? playerMap.get(match.referee_id) : null;

              return (
                <TVBoardCard
                  key={board.id}
                  board={board}
                  match={match}
                  p1={p1}
                  p2={p2}
                  referee={referee}
                  roundTitle={match ? getRoundTitle(match.round, match.phase_index ?? 0) : undefined}
                  variant="compact"
                  t={t}
                />
              );
            })}
          </div>
        </div>

        {/* Right 5 cols: Live Stage Information (Groups or Bracket Progression) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {hasActiveGroups ? (
            /* Group Stage Standings Overview */
            <div className="flex flex-col gap-3">
              <div className={cn('grid gap-3.5 grid-cols-1', allGroupStandings.length > 2 && '2xl:grid-cols-2')}>
                {allGroupStandings.map((standings, idx) => {
                  const groupNumber = idx + 1;
                  return (
                    <div
                      key={groupNumber}
                      className="rounded-2xl border-2 border-border/80 bg-card p-3.5 sm:p-4 flex flex-col gap-2.5 overflow-hidden select-none"
                    >
                      <div className="border-b border-border/50 pb-2">
                        <h3 className="font-black text-base sm:text-lg text-foreground tracking-tight">
                          {tGroup('groupTitle', { letter: formatGroupLetter(groupNumber) })}
                        </h3>
                      </div>

                      <div className="w-full overflow-hidden">
                        <table className="w-full table-fixed text-left border-collapse">
                          <thead>
                            <tr className="border-b border-border/50 text-[11px] sm:text-xs uppercase font-bold text-muted-foreground bg-muted/20">
                              <th className="py-2 px-1.5 text-center w-7 sm:w-8">#</th>
                              <th className="py-2 px-2 w-auto">{tGroup('player')}</th>
                              <th className="py-2 px-1 text-center w-7 sm:w-8" title={tGroup('played')}>{tGroup('playedShort')}</th>
                              <th className="py-2 px-1 text-center w-7 sm:w-8" title={tGroup('won')}>{tGroup('wonShort')}</th>
                              <th className="py-2 px-1.5 text-center w-11 sm:w-13" title={tGroup('legs')}>{tGroup('legsShort')}</th>
                              <th className="py-2 px-1 text-center w-9 sm:w-11" title={tGroup('legDiff')}>{tGroup('legDiffShort')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/40">
                            {standings.map((st, pos) => {
                              const rank = pos + 1;
                              const isQualifying = rank <= qualifiersPerGroup;
                              const isWildcard = !isQualifying && wildcardPlayerIds.has(st.player.id);
                              const legDiff = st.legsFor - st.legsAgainst;
                              return (
                                <tr
                                  key={st.player.id}
                                  className={
                                    isQualifying
                                      ? 'bg-emerald-500/[0.04]'
                                      : isWildcard
                                      ? 'bg-amber-500/[0.04]'
                                      : ''
                                  }
                                >
                                  <td className="py-2 px-1.5 text-center font-mono">
                                    <span
                                      className={`inline-flex items-center justify-center size-6 sm:size-7 rounded-full text-xs sm:text-sm font-black ${
                                        isQualifying
                                          ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                          : 'text-muted-foreground bg-muted/30'
                                      }`}
                                    >
                                      {rank}
                                    </span>
                                  </td>
                                  <td className="py-2 px-2 truncate">
                                    <PlayerNameLink
                                      name={st.player.nickname}
                                      teamPlayer1Name={st.player.team_player1_name}
                                      teamPlayer2Name={st.player.team_player2_name}
                                      teamPlayer1Id={st.player.team_player1_user_id}
                                      teamPlayer2Id={st.player.team_player2_user_id}
                                      disableLink
                                      className="font-bold text-xs sm:text-sm text-foreground truncate block min-w-0"
                                    />
                                  </td>
                                  <td className="py-2 px-1 text-center font-mono text-xs sm:text-sm font-bold text-muted-foreground">
                                    {st.played}
                                  </td>
                                  <td className="py-2 px-1 text-center font-mono text-xs sm:text-sm font-black text-foreground">
                                    {st.wins}
                                  </td>
                                  <td className="py-2 px-1.5 text-center font-mono text-xs sm:text-sm font-bold text-muted-foreground truncate">
                                    {st.legsFor}:{st.legsAgainst}
                                  </td>
                                  <td className="py-2 px-1 text-center font-mono text-xs sm:text-sm font-black">
                                    <span
                                      className={
                                        legDiff > 0
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : legDiff < 0
                                          ? 'text-destructive'
                                          : 'text-muted-foreground'
                                      }
                                    >
                                      {legDiff > 0 ? `+${legDiff}` : legDiff}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Knockout Bracket Stage Progression Overview */
            <div className="flex flex-col gap-3">
              {/* Recent Results Strip */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-emerald-400" />
                  <span>{tBracket('recentResults')}</span>
                </span>

                {recentCompletedMatches.length === 0 ? (
                  <EmptyState
                    size="compact"
                    icon={<Swords />}
                    title={tBracket('noMatchesInRound')}
                  />
                ) : (
                  <div className="rounded-2xl border-2 border-border/80 bg-card divide-y divide-border/50 overflow-hidden select-none">
                    {recentCompletedMatches.map((rcm) => {
                      const p1 = rcm.player1_id ? playerMap.get(rcm.player1_id) : null;
                      const p2 = rcm.player2_id ? playerMap.get(rcm.player2_id) : null;
                      const isP1Winner = rcm.winner_id === rcm.player1_id;
                      const isP2Winner = rcm.winner_id === rcm.player2_id;
                      const { player1Legs, player2Legs, isWalkover } = getEffectiveMatchLegs(rcm);

                      return (
                        <div key={rcm.id} className="p-3 flex flex-col gap-1.5 hover:bg-muted/10 transition-colors">
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-extrabold uppercase tracking-wider text-sky-400">
                              {getRoundTitle(rcm.round, rcm.phase_index ?? 0)}
                            </span>
                            <span className="font-mono font-bold flex items-center gap-1.5">
                              <span>{player1Legs} : {player2Legs}</span>
                              {isWalkover && (
                                <span className="text-[10px] text-amber-500 font-bold uppercase">W.O.</span>
                              )}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-sm font-bold text-foreground gap-2">
                            <span className={`truncate flex-1 ${isP1Winner ? 'text-emerald-500 dark:text-emerald-400 font-extrabold' : 'text-muted-foreground'}`}>
                              {p1?.nickname || '—'}
                            </span>
                            <span className="text-xs font-mono text-muted-foreground/40 uppercase">{t('vs')}</span>
                            <span className={`truncate flex-1 text-right ${isP2Winner ? 'text-emerald-500 dark:text-emerald-400 font-extrabold' : 'text-muted-foreground'}`}>
                              {p2?.nickname || '—'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AutoFitContainer>
  );
}
