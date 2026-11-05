'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Users } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { GroupMatrixTable } from './GroupMatrixTable';
import type { GroupOverview } from '@/domain/tournament/player-in-play';
import type { MatchRow, PlayerRow, BoardRow } from '@/types/rows';

interface GroupStandingsViewProps {
  groups: GroupOverview[];
  qualifiersPerGroup?: number;
  wildcardPlayerIds?: Set<string>;
  highlightPlayerId?: string | null;
  defaultGroupNumber?: number | null;
  playerMap?: Map<string, PlayerRow>;
  boardMap?: Map<string, BoardRow>;
  onSelectMatch?: (match: MatchRow) => void;
  className?: string;
  variant?: 'dialog' | 'embedded' | 'tv';
}

export function GroupStandingsView({
  groups,
  qualifiersPerGroup = 2,
  wildcardPlayerIds,
  highlightPlayerId,
  defaultGroupNumber,
  boardMap,
  onSelectMatch,
  className = '',
}: GroupStandingsViewProps) {
  const t = useTranslations('GroupStage');

  // Selected group tab (default to defaultGroupNumber or first group)
  const initialGroup =
    defaultGroupNumber && groups.some((g) => g.groupNumber === defaultGroupNumber)
      ? defaultGroupNumber
      : (groups[0]?.groupNumber ?? 1);

  const [selectedGroupNumber, setSelectedGroupNumber] = useState<number>(initialGroup);

  if (groups.length === 0) {
    return (
      <div className="p-8 text-center text-muted-foreground flex flex-col items-center gap-2">
        <Users className="size-8 text-muted-foreground/50" />
        <p className="text-sm font-medium">{t('noGroups')}</p>
      </div>
    );
  }

  const activeGroup = groups.find((g) => g.groupNumber === selectedGroupNumber) || groups[0];
  const { standings, matches } = activeGroup;

  const handleSelectMatch = (matchId: string) => {
    if (!onSelectMatch) return;
    const found = matches.find((m) => m.id === matchId);
    if (found) {
      onSelectMatch(found);
    }
  };

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      {/* 1. Group Selector Tabs (Unboxed, elevated card style when active) */}
      {groups.length > 1 && (
        <div className="flex items-center gap-1.5 p-0 bg-transparent border-0 overflow-x-auto stylized-scrollbar shrink-0">
          {groups.map((group) => {
            const isSelected = group.groupNumber === selectedGroupNumber;
            const hasHighlightedPlayer = highlightPlayerId
              ? group.standings.some((s) => s.player.id === highlightPlayerId)
              : false;

            return (
              <Button
                key={group.groupNumber}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedGroupNumber(group.groupNumber)}
                className={`h-8 px-3 rounded-control text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-card text-foreground border border-border/50'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                }`}
              >
                <span>{t('groupTitle', { letter: formatGroupLetter(group.groupNumber) })}</span>
                {hasHighlightedPlayer && (
                  <span className="size-1.5 rounded-full bg-primary" />
                )}
                <span className="text-[10px] opacity-70 font-mono">
                  ({group.standings.length})
                </span>
              </Button>
            );
          })}
        </div>
      )}

      {/* 2. Round-Robin Crosstable Matrix */}
      <GroupMatrixTable
        standings={standings}
        matches={matches}
        qualifiersPerGroup={qualifiersPerGroup}
        wildcardPlayerIds={wildcardPlayerIds}
        highlightPlayerId={highlightPlayerId}
        boardMap={boardMap}
        onSelectMatch={handleSelectMatch}
      />
    </div>
  );
}
