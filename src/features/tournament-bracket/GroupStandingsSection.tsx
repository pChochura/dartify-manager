import React, { useMemo } from 'react';
import { GroupMatrixTable } from '@/features/group-stage/GroupMatrixTable';
import { resolveWildcardPlayerIds } from '@/domain/tournament/phase-engine';
import type { GroupStandingsSection as GroupStandingsData } from '@/domain/tournament/bracket-view';
import type { MatchRow, BoardRow } from '@/types/rows';
import type { Translator } from './model';

interface Props {
  section: GroupStandingsData;
  matches?: MatchRow[];
  boardMap?: Map<string, BoardRow>;
  onSelectMatch?: (match: MatchRow) => void;
  t: Translator;
}

/** Standings tables of one group-stage phase using the round-robin crosstable matrix. */
export function GroupStandingsSection({
  section: { phase, groups, phaseIndex },
  matches = [],
  boardMap,
  onSelectMatch,
}: Props) {
  const handleSelectMatchId = (matchId: string) => {
    if (!onSelectMatch) return;
    const match = matches.find((m) => m.id === matchId);
    if (match) onSelectMatch(match);
  };

  const wildcardPlayerIds = useMemo(() => {
    if (!phase.wildcardCount || phase.wildcardCount <= 0) return undefined;
    return resolveWildcardPlayerIds(
      groups,
      phase.qualifiersPerGroup,
      Boolean(phase.extraQualifierForLargerGroups),
      phase.wildcardCount,
      matches
    );
  }, [groups, phase.qualifiersPerGroup, phase.extraQualifierForLargerGroups, phase.wildcardCount, matches]);

  return (
    <section className="flex flex-col gap-6">
      {groups.map((standings, groupIndex) => {
        const groupNumber = groupIndex + 1;
        const groupMatches = matches.filter(
          (m) => (m.phase_index ?? 0) === phaseIndex && m.group_number === groupNumber
        );

        return (
          <GroupMatrixTable
            key={groupIndex}
            standings={standings}
            matches={groupMatches}
            qualifiersPerGroup={phase.qualifiersPerGroup}
            wildcardPlayerIds={wildcardPlayerIds}
            boardMap={boardMap}
            onSelectMatch={handleSelectMatchId}
          />
        );
      })}
    </section>
  );
}
