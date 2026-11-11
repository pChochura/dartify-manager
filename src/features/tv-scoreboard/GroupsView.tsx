'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Users } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { AutoFitContainer } from './AutoFitContainer';
import { parseTournamentPhases, createDefaultTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { getGroupStandings, resolveWildcardPlayerIds } from '@/domain/tournament/phase-engine';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import type { TvViewModel } from './model';

interface GroupsViewProps {
  model: TvViewModel;
}

export function GroupsView({ model }: GroupsViewProps) {
  const { tournament, players, matches } = model;
  const t = useTranslations('GroupStage');
  const tBracket = useTranslations('Tournament.bracket');

  const phases = useMemo(() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length
      ? stored
      : createDefaultTournamentPhases(
          (tournament.bracket_type as TournamentPhaseFormat) || 'single_elimination',
          tournament.max_players || 16
        );
  }, [tournament.phases, tournament.bracket_type, tournament.max_players]);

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
      phase.wildcardCount,
      phaseMatches
    );
  }, [allGroupStandings, qualifiersPerGroup, phase?.extraQualifierForLargerGroups, phase?.wildcardCount, phaseMatches]);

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

          return (
            <div
              key={groupNumber}
              className="rounded-2xl border-2 border-border/80 bg-card p-4 sm:p-5 flex flex-col gap-3 overflow-hidden select-none"
            >
              {/* Group Header - Pure and bold without subtext */}
              <div className="border-b border-border/50 pb-2">
                <h3 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                  {t('groupTitle', { letter: formatGroupLetter(groupNumber) })}
                </h3>
              </div>

              {/* Standings Table with high-contrast, large typography - strictly non-scrollable */}
              <div className="w-full overflow-hidden">
                <table className="w-full table-fixed text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border/50 text-xs sm:text-sm uppercase font-bold text-muted-foreground bg-muted/20">
                      <th className="py-2.5 px-2 text-center w-9 sm:w-11">#</th>
                      <th className="py-2.5 px-2.5 w-auto">{t('player')}</th>
                      <th className="py-2.5 px-1.5 text-center w-9 sm:w-11" title={t('played')}>{t('playedShort')}</th>
                      <th className="py-2.5 px-1.5 text-center w-9 sm:w-11" title={t('won')}>{t('wonShort')}</th>
                      <th className="py-2.5 px-2 text-center w-14 sm:w-16" title={t('legs')}>{t('legsShort')}</th>
                      <th className="py-2.5 px-1.5 text-center w-10 sm:w-12" title={t('legDiff')}>{t('legDiffShort')}</th>
                      <th className="py-2.5 px-2 text-center w-16 sm:w-20">{t('status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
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
                          } ${isLastQualifier ? 'border-b-2 border-b-emerald-500/50' : ''}`}
                        >
                          <td className="py-3 px-2 text-center font-mono">
                            <span
                              className={`inline-flex items-center justify-center size-7 sm:size-8 rounded-full text-sm sm:text-base font-black ${
                                isQualifying
                                  ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                  : 'text-muted-foreground bg-muted/30'
                              }`}
                            >
                              {rank}
                            </span>
                          </td>

                          <td className="py-3 px-2.5 truncate">
                            <PlayerNameLink
                              name={standing.player.nickname}
                              teamPlayer1Name={standing.player.team_player1_name}
                              teamPlayer2Name={standing.player.team_player2_name}
                              teamPlayer1Id={standing.player.team_player1_user_id}
                              teamPlayer2Id={standing.player.team_player2_user_id}
                              disableLink
                              className="font-bold text-sm sm:text-base md:text-lg text-foreground truncate block min-w-0"
                            />
                          </td>

                          <td className="py-3 px-1.5 text-center font-mono text-base sm:text-lg font-bold text-muted-foreground">
                            {standing.played}
                          </td>

                          <td className="py-3 px-1.5 text-center font-mono text-base sm:text-lg font-black text-foreground">
                            {standing.wins}
                          </td>

                          <td className="py-3 px-2 text-center font-mono text-sm sm:text-base font-bold text-muted-foreground truncate">
                            {standing.legsFor}:{standing.legsAgainst}
                          </td>

                          <td className="py-3 px-1.5 text-center font-mono text-base sm:text-lg font-black">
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

                          <td className="py-3 px-2 text-center truncate">
                            {isQualifying ? (
                              <Badge
                                variant="outline"
                                className="px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs font-bold border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 rounded-lg truncate max-w-full"
                              >
                                {tBracket('qualifying')}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground/40 font-mono">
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
            </div>
          );
        })}
      </div>
    </AutoFitContainer>
  );
}
