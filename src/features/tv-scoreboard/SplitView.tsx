'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { QrCode, Trophy, Crown, CheckCircle2 } from '@/components/icons';
import { QRCodeSVG } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { AutoFitContainer } from './AutoFitContainer';
import { TVBoardCard } from './TVBoardCard';
import { parseTournamentPhases, createDefaultTournamentPhases } from '@/domain/tournament/phases';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { getGroupStandings, resolveWildcardPlayerIds } from '@/domain/tournament/phase-engine';
import type { TvViewModel } from './model';

/**
 * SplitView: Active boards on the left, live stage standings/progression on the right,
 * with mobile follow companion QR code.
 */
export function SplitView({ model }: { model: TvViewModel }) {
  const {
    t,
    tournament,
    boards,
    matches,
    players,
    playerMap,
    activeBoardsCount,
    finalMatch,
    championPlayer,
    joinUrl,
    origin,
    getRoundTitle,
  } = model;

  const tBracket = useTranslations('Tournament.bracket');
  const tGroup = useTranslations('GroupStage');

  // Strict ascending board ordering ensures Board 1, 2, 3.. maintain fixed slots
  const sortedBoards = [...boards].sort((a, b) => a.board_number - b.board_number);

  const phases = (() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length ? stored : createDefaultTournamentPhases('single_elimination', tournament.max_players);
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
      groupPhase.wildcardCount
    );
  }, [allGroupStandings, qualifiersPerGroup, groupPhase?.extraQualifierForLargerGroups, groupPhase?.wildcardCount]);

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
          <div className="flex items-center justify-between shrink-0">
            <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2.5">
              {t('boardsTitle')}
              <span className="px-2.5 py-0.5 rounded-xl bg-card border border-border/70 text-xs font-mono font-black text-foreground">
                {t('activeBoards', { active: activeBoardsCount, total: boards.length })}
              </span>
            </h2>
          </div>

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

        {/* Right 5 cols: Live Stage Information (Groups or Bracket Progression) + Mobile QR */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {hasActiveGroups ? (
            /* Group Stage Standings Overview */
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between shrink-0">
                <h2 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                  <Trophy className="size-4 text-primary shrink-0" />
                  <span>{t('views.groups')}</span>
                </h2>
                <Badge variant="outline" className="font-mono text-xs border-border/60 text-muted-foreground">
                  {tGroup('groupsCount', { count: allGroupStandings.length })}
                </Badge>
              </div>

              <div className={cn('grid gap-3 grid-cols-1', allGroupStandings.length > 2 && '2xl:grid-cols-2')}>
                {allGroupStandings.map((standings, idx) => {
                  const groupNumber = idx + 1;
                  return (
                    <div
                      key={groupNumber}
                      className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-3.5 flex flex-col gap-2 overflow-hidden"
                    >
                      <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                        <span className="font-extrabold text-sm text-foreground">
                          {tGroup('groupTitle', { letter: formatGroupLetter(groupNumber) })}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {tGroup('advancementCutoff', { count: qualifiersPerGroup })}
                        </span>
                      </div>

                      <div className="overflow-x-auto stylized-scrollbar">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-border/40 text-[9px] uppercase font-bold text-muted-foreground bg-muted/5">
                              <th className="py-1 px-1.5 text-center w-6">#</th>
                              <th className="py-1 px-2">{tGroup('player')}</th>
                              <th className="py-1 px-1 text-center w-6" title={tGroup('played')}>{tGroup('playedShort')}</th>
                              <th className="py-1 px-1 text-center w-6" title={tGroup('won')}>{tGroup('wonShort')}</th>
                              <th className="py-1 px-1.5 text-center w-8" title={tGroup('legDiff')}>{tGroup('legDiffShort')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/25">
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
                                  <td className="py-1.5 px-1.5 text-center font-mono text-[10px] font-bold">
                                    <span
                                      className={`inline-flex items-center justify-center size-4 rounded-full ${
                                        isQualifying
                                          ? 'bg-emerald-500/15 text-emerald-400 font-black'
                                          : 'text-muted-foreground'
                                      }`}
                                    >
                                      {rank}
                                    </span>
                                  </td>
                                  <td className="py-1.5 px-2 font-semibold text-foreground truncate max-w-[120px] 2xl:max-w-none">
                                    {st.player.nickname}
                                  </td>
                                  <td className="py-1.5 px-1 text-center font-mono text-muted-foreground">
                                    {st.played}
                                  </td>
                                  <td className="py-1.5 px-1 text-center font-mono font-bold text-foreground">
                                    {st.wins}
                                  </td>
                                  <td className="py-1.5 px-1.5 text-center font-mono text-[11px] font-bold">
                                    <span
                                      className={
                                        legDiff > 0
                                          ? 'text-emerald-400'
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
              <div className="flex items-center justify-between shrink-0">
                <h2 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                  <Trophy className="size-4 text-primary shrink-0" />
                  <span>{t('views.bracket')}</span>
                </h2>
                {championPlayer ? (
                  <div className="flex items-center gap-1 text-xs font-black text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-lg">
                    <Crown className="size-3" />
                    <span>{championPlayer.nickname}</span>
                  </div>
                ) : finalMatch ? (
                  <Badge variant="outline" className="text-xs border-border/60 font-bold">
                    {getRoundTitle(finalMatch.round, finalMatch.phase_index ?? 0)}
                  </Badge>
                ) : null}
              </div>

              {/* Recent Results Strip */}
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="size-3 text-emerald-400" />
                  <span>{tBracket('recentResults')}</span>
                </span>

                {recentCompletedMatches.length === 0 ? (
                  <div className="p-5 rounded-2xl border border-dashed border-border/50 bg-card/15 text-center text-muted-foreground text-xs">
                    {tBracket('noMatchesInRound')}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] divide-y divide-border/40 overflow-hidden">
                    {recentCompletedMatches.map((rcm) => {
                      const p1 = rcm.player1_id ? playerMap.get(rcm.player1_id) : null;
                      const p2 = rcm.player2_id ? playerMap.get(rcm.player2_id) : null;
                      const isP1Winner = rcm.winner_id === rcm.player1_id;
                      const isP2Winner = rcm.winner_id === rcm.player2_id;

                      return (
                        <div key={rcm.id} className="p-2.5 flex flex-col gap-1 hover:bg-card/30 transition-colors">
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span className="font-extrabold uppercase tracking-wider text-sky-400">
                              {getRoundTitle(rcm.round, rcm.phase_index ?? 0)}
                            </span>
                            <span className="font-mono">
                              {rcm.player1_legs_won} : {rcm.player2_legs_won}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs font-bold text-foreground gap-2">
                            <span className={`truncate flex-1 ${isP1Winner ? 'text-emerald-400 font-extrabold' : 'text-muted-foreground'}`}>
                              {p1?.nickname || '—'}
                            </span>
                            <span className="text-[10px] font-mono text-muted-foreground/40 uppercase">{t('vs')}</span>
                            <span className={`truncate flex-1 text-right ${isP2Winner ? 'text-emerald-400 font-extrabold' : 'text-muted-foreground'}`}>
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

          {/* Compact Mobile Follow Companion Card */}
          <div className="p-3 sm:p-3.5 rounded-2xl bg-card/25 border border-border/50 backdrop-blur-[2px] flex items-center gap-3.5 shrink-0 mt-auto">
            <div className="p-2 bg-white rounded-xl shrink-0">
              <QRCodeSVG value={joinUrl} size={76} level="M" />
            </div>

            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                <QrCode className="size-3.5" />
                {t('scanToFollow')}
              </span>
              <span className="text-xs text-muted-foreground line-clamp-1">
                {origin ? `${origin.replace(/^https?:\/\//, '')}/join/${tournament.public_slug}` : `/join/${tournament.public_slug}`}
              </span>
              <span className="text-xs font-mono font-bold text-foreground/80 truncate">
                {joinUrl}
              </span>
            </div>
          </div>
        </div>
      </div>
    </AutoFitContainer>
  );
}
