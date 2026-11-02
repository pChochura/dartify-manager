'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Trophy, BarChart2 } from '@/components/icons';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { GroupStandingsTab } from './GroupStandingsTab';
import { PlayerStatsTab } from './PlayerStatsTab';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { PlayerInPlayState } from '@/domain/tournament/player-in-play';
import type { BoardRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { StoredPlayer } from './usePlayerLobby';

interface ConsoleDeckProps {
  inPlayState: PlayerInPlayState;
  tournament: TournamentRow;
  storedPlayer: StoredPlayer;
  playerMap: Map<string, PlayerRow>;
  boardMap: Map<string, BoardRow>;
  onOpenAllGroups: () => void;
}

export function ConsoleDeck({
  inPlayState,
  tournament,
  storedPlayer,
  playerMap,
  boardMap,
  onOpenAllGroups,
}: ConsoleDeckProps) {
  const tPlay = useTranslations('PlayerInPlay');
  const { groupContext, allGroups, stats, completedMatches } = inPlayState;

  return (
    <Tabs defaultValue="standings" className="w-full">
      {/* Tier-2 Unboxed Segmented Tabs for the Console Workspace */}
      <TabsList
        variant="default"
        size="default"
        className="grid grid-cols-2 w-full bg-transparent border-0 p-0 gap-2"
      >
        <TabsTrigger
          value="standings"
          size="default"
          className="h-9 rounded-xl font-semibold justify-center"
        >
          <Trophy className="size-4 shrink-0" />
          <span>{tPlay('consoleTabStandings')}</span>
          {groupContext && (
            <Badge
              variant="outline"
              className="ml-1 text-[10px] px-1.5 py-0 rounded font-mono border-border/50"
            >
              {formatGroupLetter(groupContext.groupNumber)}
            </Badge>
          )}
        </TabsTrigger>

        <TabsTrigger
          value="stats"
          size="default"
          className="h-9 rounded-xl font-semibold justify-center"
        >
          <BarChart2 className="size-4 shrink-0" />
          <span>{tPlay('consoleTabStats')}</span>
          <Badge
            variant="outline"
            className="ml-1 text-[10px] px-1.5 py-0 rounded font-mono border-border/50"
          >
            {stats.matchesWon}/{stats.matchesPlayed}
          </Badge>
        </TabsTrigger>
      </TabsList>

      {/* Tab 1: Standings & Group Fixtures */}
      <TabsContent value="standings" className="mt-3">
        <GroupStandingsTab
          groupContext={groupContext}
          allGroups={allGroups}
          storedPlayerId={storedPlayer.id}
          tournament={tournament}
          playerMap={playerMap}
          boardMap={boardMap}
          onOpenAllGroups={onOpenAllGroups}
        />
      </TabsContent>

      {/* Tab 2: Stats & Match History */}
      <TabsContent value="stats" className="mt-3">
        <PlayerStatsTab
          stats={stats}
          completedMatches={completedMatches}
        />
      </TabsContent>
    </Tabs>
  );
}
