'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
  Crown,
  Layers,
  Trophy,
  Users,
} from '@/components/icons';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import type {
  NakkaImportedMatch,
  NakkaImportPlayer,
  PlannedNakkaImport,
} from '@/domain/integrations/nakka/types';
import { cn } from '@/lib/utils';

interface NakkaImportPreviewProps {
  preview: PlannedNakkaImport;
  mode?: 'full' | 'roster';
  className?: string;
}

interface GroupStandingRow {
  player: NakkaImportPlayer;
  matchesPlayed: number;
  wins: number;
  losses: number;
  legsWon: number;
  legsLost: number;
  legDiff: number;
  average?: number | null;
}

export function NakkaImportPreview({
  preview,
  mode = 'full',
  className,
}: NakkaImportPreviewProps) {
  const t = useTranslations('Tournament.importWholeNakka');

  // Map of Nakka IDs to Player info
  const playerMap = useMemo(() => {
    const map = new Map<string, NakkaImportPlayer>();
    preview.players.forEach((p) => {
      if (p.nakkaId) map.set(p.nakkaId, p);
    });
    return map;
  }, [preview.players]);

  const importedMatches = useMemo(
    () => preview.importedMatches || [],
    [preview.importedMatches]
  );

  // Categorize group vs knockout matches
  const groupMatches = useMemo(() => {
    return importedMatches.filter((m) => Boolean(m.groupNumber) || m.phaseIndex === 0);
  }, [importedMatches]);

  const knockoutMatches = useMemo(() => {
    return importedMatches.filter((m) => !m.groupNumber && (groupMatches.length > 0 ? m.phaseIndex > 0 : true));
  }, [importedMatches, groupMatches.length]);

  const groupPhase = preview.phases?.find((p) => p.format === 'groups' || p.format === 'round_robin');
  const groupCount =
    groupPhase?.groupCount ||
    (groupMatches.length > 0
      ? Math.max(...groupMatches.map((m) => m.groupNumber || 1))
      : 0);

  const qualifiersPerGroup = groupPhase?.qualifiersPerGroup || 2;
  const hasGroups = groupCount > 0;
  const hasKnockout =
    knockoutMatches.length > 0 ||
    preview.phases?.some((p) => p.format === 'single_elimination' || p.format === 'double_elimination');

  // Compute standings per group
  const groupData = useMemo(() => {
    if (!hasGroups) return [];

    const groups: Array<{
      groupNum: number;
      letter: string;
      standings: GroupStandingRow[];
      matches: NakkaImportedMatch[];
    }> = [];

    for (let gNum = 1; gNum <= groupCount; gNum++) {
      const gLetter = String.fromCharCode(64 + gNum);
      const matches = groupMatches.filter((m) => m.groupNumber === gNum);

      // Collect players in this group
      const groupPlayerIds = new Set<string>();
      matches.forEach((m) => {
        if (m.player1NakkaId) groupPlayerIds.add(m.player1NakkaId);
        if (m.player2NakkaId) groupPlayerIds.add(m.player2NakkaId);
      });

      // If matches didn't specify, estimate from roster split
      let groupPlayers: NakkaImportPlayer[] = [];
      if (groupPlayerIds.size > 0) {
        groupPlayerIds.forEach((id) => {
          const p = playerMap.get(id);
          if (p) groupPlayers.push(p);
        });
      } else {
        const perGroup = Math.ceil(preview.players.length / groupCount);
        groupPlayers = preview.players.slice((gNum - 1) * perGroup, gNum * perGroup);
      }

      // Compute stats
      const standings: GroupStandingRow[] = groupPlayers.map((player) => {
        const pId = player.nakkaId;
        const pMatches = matches.filter(
          (m) => (m.player1NakkaId === pId || m.player2NakkaId === pId) && m.status === 'completed'
        );

        let wins = 0;
        let losses = 0;
        let legsWon = 0;
        let legsLost = 0;
        let totalAvg = 0;
        let avgCount = 0;

        pMatches.forEach((m) => {
          const isP1 = m.player1NakkaId === pId;
          const pLegs = isP1 ? m.player1LegsWon : m.player2LegsWon;
          const oppLegs = isP1 ? m.player2LegsWon : m.player1LegsWon;
          const pAvg = isP1 ? m.player1Average : m.player2Average;

          legsWon += pLegs;
          legsLost += oppLegs;

          if (m.winnerNakkaId === pId) {
            wins++;
          } else if (m.winnerNakkaId) {
            losses++;
          }

          if (typeof pAvg === 'number' && pAvg > 0) {
            totalAvg += pAvg;
            avgCount++;
          }
        });

        return {
          player,
          matchesPlayed: pMatches.length,
          wins,
          losses,
          legsWon,
          legsLost,
          legDiff: legsWon - legsLost,
          average: avgCount > 0 ? Number((totalAvg / avgCount).toFixed(1)) : null,
        };
      });

      // Sort: Wins desc -> LegDiff desc -> LegsWon desc -> Average desc
      standings.sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.legDiff !== a.legDiff) return b.legDiff - a.legDiff;
        if (b.legsWon !== a.legsWon) return b.legsWon - a.legsWon;
        return (b.average || 0) - (a.average || 0);
      });

      groups.push({
        groupNum: gNum,
        letter: gLetter,
        standings,
        matches,
      });
    }

    return groups;
  }, [hasGroups, groupCount, groupMatches, playerMap, preview.players]);

  // Compute knockout rounds
  const knockoutRounds = useMemo(() => {
    if (!hasKnockout || knockoutMatches.length === 0) return [];

    const roundsMap = new Map<number, NakkaImportedMatch[]>();
    knockoutMatches.forEach((m) => {
      const rList = roundsMap.get(m.round) || [];
      rList.push(m);
      roundsMap.set(m.round, rList);
    });

    const sortedRoundNums = Array.from(roundsMap.keys()).sort((a, b) => a - b);
    const maxRound = Math.max(...sortedRoundNums, 1);

    const getRoundTitle = (roundNum: number) => {
      const distFromFinal = maxRound - roundNum;
      if (distFromFinal === 0) return t('roundFinal');
      if (distFromFinal === 1) return t('roundSemiFinal');
      if (distFromFinal === 2) return t('roundQuarterFinal');
      if (distFromFinal === 3) return t('roundOf16');
      if (distFromFinal === 4) return t('roundOf32');
      return t('roundGeneric', { number: roundNum });
    };

    return sortedRoundNums.map((roundNum) => ({
      roundNum,
      title: getRoundTitle(roundNum),
      isFinal: roundNum === maxRound,
      matches: (roundsMap.get(roundNum) || []).sort((a, b) => a.matchOrder - b.matchOrder),
    }));
  }, [hasKnockout, knockoutMatches, t]);

  const structureLabel = useMemo(() => {
    if (preview.phases && preview.phases.length > 1) {
      return t('structureGroupsKnockout', { count: groupCount });
    }
    switch (preview.bracketType) {
      case 'double_elimination':
        return t('structureDoubleElim');
      case 'round_robin':
        return t('structureRoundRobin');
      default:
        return t('structureSingleElim');
    }
  }, [preview.phases, preview.bracketType, groupCount, t]);

  const fullStructureTooltip = useMemo(() => {
    if (preview.phases && preview.phases.length > 1) {
      return `${t('typeGroups')} (${groupCount}) + ${t('typeSingle')}`;
    }
    switch (preview.bracketType) {
      case 'double_elimination':
        return t('typeDouble');
      case 'round_robin':
        return t('typeGroups');
      default:
        return t('typeSingle');
    }
  }, [preview.phases, preview.bracketType, groupCount, t]);

  const defaultTab = hasGroups ? 'groups' : hasKnockout ? 'bracket' : 'players';

  return (
    <div className={cn('flex flex-col gap-4 min-w-0', className)}>
      {/* 1. Tournament Identity Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1">
        <div className="flex items-center gap-2 min-w-0">
          <Trophy className="size-4 text-primary shrink-0" />
          <h3 className="font-bold text-sm sm:text-base text-foreground truncate">
            {preview.name}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {preview.isCompleted ? (
            <Badge
              variant="secondary"
              className="text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
            >
              {t('statusCompleted')}
            </Badge>
          ) : preview.status === 'in_progress' ? (
            <Badge
              variant="secondary"
              className="text-[11px] font-semibold bg-primary/15 text-primary border border-primary/30"
            >
              {t('statusInProgress')}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-[11px]">
              {t('statusOpen')}
            </Badge>
          )}
        </div>
      </div>

      {/* 2. Canonical Divided Metric Strip (Dividers over nested boxes) */}
      <div className="flex items-stretch divide-x divide-border/40 border-y border-border/40 bg-muted/[0.04] text-center overflow-x-auto stylized-scrollbar py-2">
        <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center justify-center gap-0.5">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
            {t('metricFormat')}
          </span>
          <span className="font-mono font-bold text-xs sm:text-sm text-foreground">
            {preview.format} DO
          </span>
        </div>

        {mode === 'full' && (
          <div
            className="flex-1 min-w-[110px] px-2.5 flex flex-col items-center justify-center gap-0.5"
            title={fullStructureTooltip}
          >
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
              {t('metricStructure')}
            </span>
            <span className="font-semibold text-xs text-foreground whitespace-nowrap text-center">
              {structureLabel}
            </span>
          </div>
        )}

        <div className="flex-1 min-w-[95px] px-3 flex flex-col items-center justify-center gap-0.5">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
            {t('metricDistance')}
          </span>
          <span className="font-mono font-bold text-xs sm:text-sm text-foreground">
            {t('legsToWinBadge', { count: preview.legsToWin })}
          </span>
        </div>

        <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center justify-center gap-0.5">
          <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
            {t('metricPlayers')}
          </span>
          <span className="font-mono font-bold text-xs sm:text-sm text-foreground">
            {preview.players.length}
          </span>
        </div>

        {mode === 'full' && (
          <div className="flex-1 min-w-[85px] px-3 flex flex-col items-center justify-center gap-0.5">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider whitespace-nowrap">
              {t('metricMatches')}
            </span>
            <span className="font-mono font-bold text-xs sm:text-sm text-foreground">
              {importedMatches.length}
            </span>
          </div>
        )}
      </div>

      {/* 3. Preview Content */}
      {mode === 'roster' ? (
        /* Roster Only Mode - Unified scrolling without nested scroll containers */
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span className="flex items-center gap-1.5">
              <Users className="size-3.5" />
              <span>{t('tournamentRosterTitle')}</span>
            </span>
            <span className="font-mono text-[11px]">
              {preview.players.length} {t('playersCountUnit')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5 py-1">
            {preview.players.map((p, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 py-1 border-b border-border/20 text-xs"
              >
                <span className="font-mono text-[10px] text-muted-foreground w-6 text-right shrink-0">
                  #{p.seed ?? idx + 1}
                </span>
                <span className="font-medium text-foreground truncate">
                  {p.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Full Mode with Tier 2 Tabs - Unified scrolling without nested scroll containers */
        <Tabs defaultValue={defaultTab} className="w-full">
          <TabsList size="sm" className="mb-2">
            {hasGroups && (
              <TabsTrigger value="groups">
                <Layers className="size-3.5" />
                <span>{t('tabGroups', { count: groupCount })}</span>
              </TabsTrigger>
            )}
            {hasKnockout && (
              <TabsTrigger value="bracket">
                <Trophy className="size-3.5" />
                <span>{t('tabBracket')}</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="players">
              <Users className="size-3.5" />
              <span>{t('tabPlayers', { count: preview.players.length })}</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB: Groups Preview */}
          {hasGroups && (
            <TabsContent value="groups" className="mt-0 outline-none">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {groupData.map((group) => (
                  <div key={group.groupNum} className="flex flex-col gap-2">
                    {/* Group Header */}
                    <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                      <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                        <span>{t('groupTitle', { letter: group.letter })}</span>
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {t('qualifiersLabel', { count: qualifiersPerGroup })}
                      </span>
                    </div>

                    {/* Standings Table */}
                    <div className="flex flex-col divide-y divide-border/20 text-xs">
                      {/* Table Header */}
                      <div className="grid grid-cols-12 gap-1 py-1 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                        <span className="col-span-1 text-center">{t('colRank')}</span>
                        <span className="col-span-6">{t('colPlayer')}</span>
                        <span className="col-span-1 text-center">{t('colPlayed')}</span>
                        <span className="col-span-2 text-center">{t('colScore')}</span>
                        <span className="col-span-2 text-right">{t('colLegDiff')}</span>
                      </div>

                      {/* Standings Rows */}
                      {group.standings.map((row, idx) => {
                        const isQualifier = idx < qualifiersPerGroup;
                        return (
                          <div
                            key={row.player.nakkaId || idx}
                            className={cn(
                              'grid grid-cols-12 gap-1 py-1.5 items-center',
                              isQualifier && 'text-foreground font-medium'
                            )}
                          >
                            <span className="col-span-1 text-center font-mono text-[11px] flex items-center justify-center gap-1">
                              {isQualifier && (
                                <span className="size-1.5 rounded-full bg-primary shrink-0" />
                              )}
                              <span>{idx + 1}</span>
                            </span>
                            <span className="col-span-6 truncate font-medium text-xs">
                              {row.player.name}
                            </span>
                            <span className="col-span-1 text-center font-mono text-muted-foreground text-[11px]">
                              {row.matchesPlayed}
                            </span>
                            <span className="col-span-2 text-center font-mono text-xs font-semibold">
                              {row.wins}-{row.losses}
                            </span>
                            <span
                              className={cn(
                                'col-span-2 text-right font-mono text-xs font-semibold',
                                row.legDiff > 0
                                  ? 'text-emerald-400'
                                  : row.legDiff < 0
                                  ? 'text-destructive/80'
                                  : 'text-muted-foreground'
                              )}
                            >
                              {row.legDiff > 0 ? `+${row.legDiff}` : row.legDiff}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
          )}

          {/* TAB: Knockout Bracket Preview */}
          {hasKnockout && (
            <TabsContent value="bracket" className="mt-0 outline-none">
              <div className="flex flex-col gap-4">
                {knockoutRounds.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    {t('noKnockout')}
                  </div>
                ) : (
                  knockoutRounds.map((rnd) => (
                    <div key={rnd.roundNum} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between border-b border-border/40 pb-1">
                        <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                          {rnd.isFinal && <Crown className="size-3.5 text-primary" />}
                          <span>{rnd.title}</span>
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {rnd.matches.length} {rnd.matches.length === 1 ? 'mecz' : 'mecze'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {rnd.matches.map((match, mIdx) => {
                          const p1 = match.player1NakkaId
                            ? playerMap.get(match.player1NakkaId)
                            : null;
                          const p2 = match.player2NakkaId
                            ? playerMap.get(match.player2NakkaId)
                            : null;

                          const isP1Winner =
                            match.winnerNakkaId && match.winnerNakkaId === match.player1NakkaId;
                          const isP2Winner =
                            match.winnerNakkaId && match.winnerNakkaId === match.player2NakkaId;

                          return (
                            <div
                              key={match.matchKey || mIdx}
                              className="border border-border/40 rounded-xl p-2.5 bg-card/60 flex flex-col gap-1.5 shadow-2xs"
                            >
                              {/* Player 1 Row */}
                              <div className="flex items-center justify-between text-xs gap-2">
                                <span
                                  className={cn(
                                    'truncate flex items-center gap-1.5',
                                    isP1Winner
                                      ? 'font-bold text-foreground'
                                      : 'text-muted-foreground'
                                  )}
                                >
                                  {rnd.isFinal && isP1Winner && (
                                    <Trophy className="size-3 text-primary shrink-0" />
                                  )}
                                  <span className="truncate">{p1?.name || 'TBD'}</span>
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  {typeof match.player1Average === 'number' &&
                                    match.player1Average > 0 && (
                                      <span className="font-mono text-[10px] text-muted-foreground/70">
                                        {t('avgLabel')} {match.player1Average.toFixed(1)}
                                      </span>
                                    )}
                                  <span
                                    className={cn(
                                      'font-mono text-xs font-bold w-4 text-right',
                                      isP1Winner ? 'text-primary' : 'text-muted-foreground'
                                    )}
                                  >
                                    {match.player1LegsWon}
                                  </span>
                                </div>
                              </div>

                              <div className="h-px bg-border/30 w-full" />

                              {/* Player 2 Row */}
                              <div className="flex items-center justify-between text-xs gap-2">
                                <span
                                  className={cn(
                                    'truncate flex items-center gap-1.5',
                                    isP2Winner
                                      ? 'font-bold text-foreground'
                                      : 'text-muted-foreground'
                                  )}
                                >
                                  {rnd.isFinal && isP2Winner && (
                                    <Trophy className="size-3 text-primary shrink-0" />
                                  )}
                                  <span className="truncate">{p2?.name || 'TBD'}</span>
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  {typeof match.player2Average === 'number' &&
                                    match.player2Average > 0 && (
                                      <span className="font-mono text-[10px] text-muted-foreground/70">
                                        {t('avgLabel')} {match.player2Average.toFixed(1)}
                                      </span>
                                    )}
                                  <span
                                    className={cn(
                                      'font-mono text-xs font-bold w-4 text-right',
                                      isP2Winner ? 'text-primary' : 'text-muted-foreground'
                                    )}
                                  >
                                    {match.player2LegsWon}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>
          )}

          {/* TAB: Players Roster Preview */}
          <TabsContent value="players" className="mt-0 outline-none">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-1.5 py-1">
              {preview.players.map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 py-1 border-b border-border/20 text-xs"
                >
                  <span className="font-mono text-[10px] text-muted-foreground w-6 text-right shrink-0">
                    #{p.seed ?? idx + 1}
                  </span>
                  <span className="font-medium text-foreground truncate">{p.name}</span>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
