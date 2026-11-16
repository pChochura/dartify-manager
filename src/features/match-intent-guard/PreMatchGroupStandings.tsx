'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Trophy } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { buildGroupMatrix } from '@/domain/tournament/group-matrix';
import { getGroupStandingsForGroup } from '@/domain/tournament/phase-engine';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { MatchRow, PlayerRow } from '@/types/rows';

interface PreMatchGroupStandingsProps {
  groupNumber: number;
  matches: MatchRow[];
  players: PlayerRow[];
  player1Id?: string | null;
  player2Id?: string | null;
  qualifiersPerGroup?: number;
  className?: string;
}

export function PreMatchGroupStandings({
  groupNumber,
  matches,
  players,
  player1Id,
  player2Id,
  qualifiersPerGroup = 2,
  className = '',
}: PreMatchGroupStandingsProps) {
  const t = useTranslations('GroupStage');
  const tBracket = useTranslations('Tournament.bracket');

  const matrix = useMemo(() => {
    const groupMatches = matches.filter((m) => m.group_number === groupNumber);
    // Find all distinct player IDs participating in this group
    const groupPlayerIds = new Set<string>();
    for (const m of groupMatches) {
      if (m.player1_id) groupPlayerIds.add(m.player1_id);
      if (m.player2_id) groupPlayerIds.add(m.player2_id);
    }

    const groupPlayers = players.filter((p) => groupPlayerIds.has(p.id));
    if (groupPlayers.length === 0) return null;

    // Build standings for this group
    const standings = getGroupStandingsForGroup(groupMatches, groupPlayers, groupNumber);

    return buildGroupMatrix(standings, groupMatches, qualifiersPerGroup);
  }, [groupNumber, matches, players, qualifiersPerGroup]);

  if (!matrix || matrix.rows.length === 0) return null;

  return (
    <div
      className={`w-full rounded-2xl border border-border/50 bg-card/30 backdrop-blur-xs p-3.5 sm:p-4.5 flex flex-col gap-2.5 ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 text-primary shrink-0" />
          <h3 className="text-xs sm:text-sm font-bold text-foreground">
            {t('groupTitle', { number: groupNumber, letter: formatGroupLetter(groupNumber) })}{' '}
            <span className="text-muted-foreground font-medium font-sans">({t('tableHeading')})</span>
          </h3>
        </div>
        <span className="text-[10px] font-mono font-medium text-muted-foreground bg-muted/20 border border-border/30 px-2 py-0.5 rounded-full">
          {t('advancementCutoff', { count: qualifiersPerGroup })}
        </span>
      </div>

      {/* Standings Table */}
      <div className="w-full overflow-x-auto stylized-scrollbar">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border/40 text-[10px] text-muted-foreground uppercase font-mono">
              <th className="py-1.5 px-2 text-center w-7">#</th>
              <th className="py-1.5 px-2">{t('player')}</th>
              <th className="py-1.5 px-2 text-center font-mono">{t('playedShort')}</th>
              <th className="py-1.5 px-2 text-center font-mono">{t('wonShort')}-{t('lostShort')}</th>
              <th className="py-1.5 px-2 text-center font-mono">{t('legDiffShort')}</th>
              <th className="py-1.5 px-2 text-center font-mono font-bold text-foreground">PTS</th>
              <th className="py-1.5 px-2 text-center">{t('status')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/30">
            {matrix.rows.map((row) => {
              const isMatchCompetitor =
                row.player.id === player1Id || row.player.id === player2Id;

              return (
                <tr
                  key={row.player.id}
                  className={`transition-colors ${
                    isMatchCompetitor
                      ? 'bg-primary/10 font-bold'
                      : 'hover:bg-muted/20'
                  }`}
                >
                  {/* Rank */}
                  <td className="py-2 px-2 text-center font-mono text-[11px] text-muted-foreground">
                    {row.rank}
                  </td>

                  {/* Player Name */}
                  <td className="py-2 px-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`truncate text-xs min-w-0 shrink ${
                          isMatchCompetitor ? 'text-primary font-black' : 'text-foreground font-medium'
                        }`}
                      >
                        {row.player.nickname}
                      </span>
                      {row.threeDartAvg != null && row.threeDartAvg > 0 && (
                        <span className="font-mono text-[10px] text-muted-foreground shrink-0 font-normal">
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
                  <td className="py-2 px-2 text-center font-mono text-muted-foreground">
                    {row.played}
                  </td>

                  {/* W - L */}
                  <td className="py-2 px-2 text-center font-mono text-muted-foreground">
                    {row.wins}-{row.losses}
                  </td>

                  {/* Leg Diff */}
                  <td className="py-2 px-2 text-center font-mono">
                    <span
                      className={
                        row.legDifference > 0
                          ? 'text-emerald-500 font-bold'
                          : row.legDifference < 0
                          ? 'text-destructive font-bold'
                          : 'text-muted-foreground'
                      }
                    >
                      {row.legDifference > 0 ? `+${row.legDifference}` : row.legDifference}
                    </span>
                  </td>

                  {/* Points */}
                  <td className="py-2 px-2 text-center font-mono font-black text-foreground">
                    {row.points}
                  </td>

                  {/* Status with reused qualified badge styling */}
                  <td className="py-2 px-2 text-center">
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
