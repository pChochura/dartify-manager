'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { buildGroupMatrix } from '@/domain/tournament/group-matrix';
import { getGroupStandingsForGroup } from '@/domain/tournament/phase-engine';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { parseTournamentPhases } from '@/domain/tournament/phases';
import { Button } from '@/components/ui/button';
import type { MatchRow, PlayerRow } from '@/types/rows';
import type { Json } from '@/types/database';

interface IdleGroupStandingsProps {
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentPhases?: Json;
  targetGroupNumber?: number | null;
  highlightPlayerIds?: string[];
  className?: string;
}

export function IdleGroupStandings({
  tournamentMatches = [],
  tournamentPlayers = [],
  tournamentPhases,
  targetGroupNumber,
  highlightPlayerIds = [],
  className = '',
}: IdleGroupStandingsProps) {
  const t = useTranslations('GroupStage');

  // Discover all groups with matches in this tournament
  const distinctGroups = useMemo(() => {
    const set = new Set<number>();
    for (const m of tournamentMatches) {
      if (m.group_number != null) {
        set.add(m.group_number);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [tournamentMatches]);

  // User manual group selection override
  const [userSelectedGroup, setUserSelectedGroup] = useState<number | null>(null);
  const prevTargetGroupRef = useRef(targetGroupNumber);

  useEffect(() => {
    if (targetGroupNumber !== prevTargetGroupRef.current) {
      prevTargetGroupRef.current = targetGroupNumber;
      setUserSelectedGroup(null);
    }
  }, [targetGroupNumber]);

  const activeGroupNumber = userSelectedGroup ?? targetGroupNumber ?? distinctGroups[0] ?? 1;

  // Qualifiers cutoff for group stage
  const qualifiersPerGroup = useMemo(() => {
    const phases = parseTournamentPhases(tournamentPhases);
    const groupPhase = phases.find((p) => p.format === 'groups' || p.format === 'round_robin') || phases[0];
    return groupPhase?.qualifiersPerGroup ?? 2;
  }, [tournamentPhases]);

  // Build matrix for currently active group
  const matrix = useMemo(() => {
    if (activeGroupNumber == null) return null;

    const groupMatches = tournamentMatches.filter((m) => m.group_number === activeGroupNumber);
    const groupPlayerIds = new Set<string>();
    for (const m of groupMatches) {
      if (m.player1_id) groupPlayerIds.add(m.player1_id);
      if (m.player2_id) groupPlayerIds.add(m.player2_id);
    }

    const groupPlayers = tournamentPlayers.filter((p) => groupPlayerIds.has(p.id));
    if (groupPlayers.length === 0) return null;

    const standings = getGroupStandingsForGroup(groupMatches, groupPlayers, activeGroupNumber);
    return buildGroupMatrix(standings, groupMatches, qualifiersPerGroup);
  }, [activeGroupNumber, tournamentMatches, tournamentPlayers, qualifiersPerGroup]);

  // If no group matches exist in this tournament, do not render group standings
  if (distinctGroups.length === 0 || !matrix || matrix.rows.length === 0) {
    return null;
  }

  const groupLetter = formatGroupLetter(activeGroupNumber);

  return (
    <div className={`w-full max-w-4xl mx-auto flex flex-col gap-3 px-3.5 sm:px-6 pb-6 select-none ${className}`}>
      {/* Tier 2 Unboxed Group Switcher Chips (when multiple groups exist) */}
      {distinctGroups.length > 1 && (
        <div
          className={`grid gap-1.5 w-full py-1 sm:flex sm:items-center sm:overflow-x-auto stylized-scrollbar ${
            distinctGroups.length === 2
              ? 'grid-cols-2'
              : distinctGroups.length === 3
              ? 'grid-cols-3'
              : distinctGroups.length === 4
              ? 'grid-cols-4'
              : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {distinctGroups.map((g) => {
            const isSelected = g === activeGroupNumber;
            const letter = formatGroupLetter(g);
            return (
              <Button
                key={g}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setUserSelectedGroup(g)}
                className={`h-9 sm:h-8 px-3 rounded-xl text-xs font-semibold w-full sm:w-auto sm:shrink-0 flex items-center justify-center text-center transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-card text-foreground font-semibold border-border/60 hover:bg-card hover:text-foreground'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                }`}
              >
                {t('groupTitle', { number: g, letter })}
              </Button>
            );
          })}
        </div>
      )}

      {/* Flat Standings Table */}
      <div className="w-full rounded-2xl border border-border/40 bg-card/25 overflow-hidden">
        {/* Table Subheader */}
        <div className="h-10 px-4 sm:px-5 flex items-center justify-between border-b border-border/40 bg-muted/10">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-foreground uppercase tracking-wider">
              {t('tableHeading')} • {t('groupTitle', { number: activeGroupNumber, letter: groupLetter })}
            </span>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">
            {t('advancementCutoff', { count: qualifiersPerGroup })}
          </span>
        </div>

        {/* Responsive Table */}
        <div className="w-full overflow-x-auto stylized-scrollbar">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border/40 text-[10px] sm:text-[11px] text-muted-foreground uppercase font-mono">
                <th className="py-2.5 px-3 sm:px-4 text-center w-8">#</th>
                <th className="py-2.5 px-3 sm:px-4">{t('player')}</th>
                <th className="py-2.5 px-2.5 sm:px-4 text-center font-mono">{t('playedShort')}</th>
                <th className="py-2.5 px-2.5 sm:px-4 text-center font-mono">
                  {t('wonShort')}-{t('lostShort')}
                </th>
                <th className="py-2.5 px-2.5 sm:px-4 text-center font-mono">{t('legDiffShort')}</th>
                <th className="py-2.5 px-3 sm:px-4 text-center font-mono font-bold text-foreground">
                  {t('pointsShort')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {matrix.rows.map((row) => {
                const isMatchCompetitor = highlightPlayerIds.includes(row.player.id);
                const isQualifying = row.rank <= qualifiersPerGroup;

                return (
                  <tr
                    key={row.player.id}
                    className={`transition-colors ${
                      isMatchCompetitor
                        ? 'bg-primary/10 font-bold border-l-2 border-primary'
                        : 'hover:bg-muted/20'
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-center font-mono text-xs sm:text-sm">
                      <span className={isQualifying ? 'text-emerald-400 font-bold' : 'text-muted-foreground'}>
                        {row.rank}
                      </span>
                    </td>

                    {/* Player */}
                    <td className="py-2.5 sm:py-3 px-3 sm:px-4">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`text-xs sm:text-sm font-medium truncate min-w-0 shrink ${
                            isMatchCompetitor
                              ? 'text-primary font-black'
                              : 'text-foreground'
                          }`}
                        >
                          {row.player.nickname}
                        </span>
                        {row.threeDartAvg != null && row.threeDartAvg > 0 && (
                          <span className="font-mono text-[10px] sm:text-[11px] text-muted-foreground shrink-0 font-normal">
                            ({row.threeDartAvg.toFixed(1)})
                          </span>
                        )}
                        {row.seed != null && (
                          <span className="font-mono text-[9px] px-1 py-0 rounded bg-muted/30 text-muted-foreground shrink-0">
                            #{row.seed}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Played */}
                    <td className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-center font-mono text-muted-foreground">
                      {row.played}
                    </td>

                    {/* Won-Lost */}
                    <td className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-center font-mono text-muted-foreground">
                      {row.wins}-{row.losses}
                    </td>

                    {/* Leg Diff */}
                    <td className="py-2.5 sm:py-3 px-2.5 sm:px-4 text-center font-mono">
                      <span
                        className={
                          row.legDifference > 0
                            ? 'text-emerald-400 font-bold'
                            : row.legDifference < 0
                            ? 'text-destructive font-bold'
                            : 'text-muted-foreground'
                        }
                      >
                        {row.legDifference > 0 ? `+${row.legDifference}` : row.legDifference}
                      </span>
                    </td>

                    {/* Points */}
                    <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-center font-mono font-black text-foreground">
                      {row.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
