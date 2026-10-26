'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Users, Trophy } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { AutoFitContainer } from './AutoFitContainer';
import { parseTournamentPhases, createDefaultTournamentPhases } from '@/domain/tournament/phases';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { getGroupStandings, resolveWildcardPlayerIds } from '@/domain/tournament/phase-engine';
import type { TvViewModel } from './model';

interface GroupsViewProps {
  model: TvViewModel;
}

export function GroupsView({ model }: GroupsViewProps) {
  const { tournament, players, matches, playerMap, boardMap } = model;
  const t = useTranslations('GroupStage');
  const tBracket = useTranslations('Tournament.bracket');

  const phases = useMemo(() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length ? stored : createDefaultTournamentPhases('single_elimination', tournament.max_players);
  }, [tournament.phases, tournament.max_players]);

  const groupMatches = useMemo(() => matches.filter((m) => m.group_number != null), [matches]);

  // Resolve target group phase index predictably
  const groupPhaseIndex = phases.findIndex((p) => p.format === 'groups' || p.format === 'round_robin');
  const activePhaseIndex = groupPhaseIndex !== -1 ? groupPhaseIndex : (groupMatches[0]?.phase_index ?? 0);
  const phase = phases[activePhaseIndex];
  const phaseMatches = useMemo(
    () => matches.filter((m) => (m.phase_index ?? 0) === activePhaseIndex),
    [matches, activePhaseIndex]
  );
  const groupCount = phase?.format === 'round_robin' ? 1 : (phase?.groupCount ?? 1);
  const qualifiersPerGroup = phase?.qualifiersPerGroup ?? 2;

  const allGroupStandings = useMemo(
    () => (groupMatches.length > 0 ? getGroupStandings(phaseMatches, players, groupCount) : []),
    [groupMatches.length, phaseMatches, players, groupCount]
  );

  const wildcardPlayerIds = useMemo(() => {
    if (!phase?.wildcardCount || phase.wildcardCount <= 0 || allGroupStandings.length === 0) {
      return new Set<string>();
    }
    return resolveWildcardPlayerIds(
      allGroupStandings,
      qualifiersPerGroup,
      Boolean(phase.extraQualifierForLargerGroups),
      phase.wildcardCount
    );
  }, [allGroupStandings, qualifiersPerGroup, phase?.extraQualifierForLargerGroups, phase?.wildcardCount]);

  if (groupMatches.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <Users className="size-12 mb-3 text-muted-foreground/40" />
        <h3 className="text-xl font-bold text-foreground">{t('noGroups')}</h3>
        <p className="text-sm text-muted-foreground mt-1">{t('subtitle')}</p>
      </div>
    );
  }

  const gridColsClass =
    groupCount === 1
      ? 'grid-cols-1 max-w-2xl mx-auto'
      : groupCount === 2
      ? 'grid-cols-1 lg:grid-cols-2'
      : groupCount === 3
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';

  return (
    <AutoFitContainer className="w-full h-full" autoScroll={model.autoScroll}>
      <div className={`grid ${gridColsClass} gap-5 w-full items-start`}>
        {allGroupStandings.map((standings, idx) => {
          const groupNumber = idx + 1;
          const currentGroupMatches = phaseMatches.filter((m) => m.group_number === groupNumber);
          const activeMatch = currentGroupMatches.find((m) => m.status === 'in_progress' || m.status === 'calling');

          return (
            <div
              key={groupNumber}
              className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 shadow-xs flex flex-col gap-4 overflow-hidden"
            >
              {/* Group Header */}
              <div className="flex items-center justify-between border-b border-border/40 pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="size-5 text-muted-foreground shrink-0" />
                  <div>
                    <h3 className="text-base font-extrabold text-foreground">
                      {t('groupTitle', { letter: formatGroupLetter(groupNumber) })}
                    </h3>
                    <span className="text-[11px] text-muted-foreground">
                      {t('advancementCutoff', { count: qualifiersPerGroup })}
                    </span>
                  </div>
                </div>

                <Badge variant="outline" className="font-mono text-xs border-border/60 text-muted-foreground">
                  {standings.length} {t('playersCountShort')}
                </Badge>
              </div>

              {/* Standings Table */}
              <div className="overflow-x-auto stylized-scrollbar">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border/40 text-[10px] uppercase font-bold text-muted-foreground bg-muted/5">
                      <th className="py-2 px-2.5 text-center w-7">#</th>
                      <th className="py-2 px-2.5">{t('player')}</th>
                      <th className="py-2 px-1.5 text-center w-8" title={t('played')}>{t('playedShort')}</th>
                      <th className="py-2 px-1.5 text-center w-8" title={t('won')}>{t('wonShort')}</th>
                      <th className="py-2 px-2 text-center w-12" title={t('legs')}>{t('legsShort')}</th>
                      <th className="py-2 px-1.5 text-center w-10" title={t('legDiff')}>{t('legDiffShort')}</th>
                      <th className="py-2 px-2 text-center w-16">{t('status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/25">
                    {standings.map((standing, pos) => {
                      const rank = pos + 1;
                      const isQualifying = rank <= qualifiersPerGroup;
                      const isWildcard = !isQualifying && wildcardPlayerIds.has(standing.player.id);
                      const isLastQualifier = rank === qualifiersPerGroup && rank < standings.length;
                      const legDiff = standing.legsFor - standing.legsAgainst;

                      return (
                        <tr
                          key={standing.player.id}
                          className={`transition-colors ${
                            isQualifying
                              ? 'bg-emerald-500/[0.04]'
                              : isWildcard
                              ? 'bg-amber-500/[0.04]'
                              : ''
                          } ${isLastQualifier ? 'border-b-2 border-b-emerald-500/40' : ''}`}
                        >
                          <td className="py-2 px-2.5 text-center font-mono">
                            <span
                              className={`inline-flex items-center justify-center size-5 rounded-full text-[11px] font-bold ${
                                isQualifying
                                  ? 'bg-emerald-500/15 text-emerald-400 font-black'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              {rank}
                            </span>
                          </td>

                          <td className="py-2 px-2.5 font-semibold text-foreground truncate max-w-[140px]">
                            {standing.player.nickname}
                          </td>

                          <td className="py-2 px-1.5 text-center font-mono text-muted-foreground">
                            {standing.played}
                          </td>

                          <td className="py-2 px-1.5 text-center font-mono font-bold text-foreground">
                            {standing.wins}
                          </td>

                          <td className="py-2 px-2 text-center font-mono text-[11px]">
                            {standing.legsFor}:{standing.legsAgainst}
                          </td>

                          <td className="py-2 px-1.5 text-center font-mono font-bold">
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

                          <td className="py-2 px-2 text-center">
                            {isQualifying ? (
                              <Badge
                                variant="outline"
                                className="px-1.5 py-0 text-[9px] font-semibold border-emerald-500/30 text-emerald-400 bg-emerald-500/10 rounded"
                              >
                                {tBracket('qualifying')}
                              </Badge>
                            ) : (
                              <span className="text-[10px] text-muted-foreground/50">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Active Match Banner if present in this group */}
              {activeMatch && (
                <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-primary truncate">
                    <span className="size-2 rounded-full bg-primary shrink-0" />
                    <span className="truncate">
                      {playerMap.get(activeMatch.player1_id || '')?.nickname || tBracket('tbd')} {model.t('vs')}{' '}
                      {playerMap.get(activeMatch.player2_id || '')?.nickname || tBracket('tbd')}
                    </span>
                  </div>

                  {activeMatch.board_id && boardMap.get(activeMatch.board_id) && (
                    <Badge className="bg-primary/10 text-primary border border-primary/20 font-mono text-[10px] px-2 py-0.5 rounded-md shrink-0">
                      {model.t('board', { number: boardMap.get(activeMatch.board_id)!.board_number })}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AutoFitContainer>
  );
}
