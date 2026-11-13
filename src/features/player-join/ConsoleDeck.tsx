'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Trophy, BarChart2 } from '@/components/icons';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Badge } from '@/components/ui/badge';
import { GroupStandingsTab } from './GroupStandingsTab';
import { PlayerStatsTab } from './PlayerStatsTab';
import { MatchThrowsModal } from '@/features/match-details/MatchThrowsModal';
import { TournamentStatsLeaderboard } from '@/features/tournament-stats/TournamentStatsLeaderboard';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { PlayerInPlayState } from '@/domain/tournament/player-in-play';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { TournamentPhase } from '@/domain/tournament/phases';
import type { StoredPlayer } from './usePlayerLobby';

interface ConsoleDeckProps {
  inPlayState: PlayerInPlayState;
  tournament: TournamentRow;
  storedPlayer: StoredPlayer;
  playerMap: Map<string, PlayerRow>;
  boardMap: Map<string, BoardRow>;
  matches?: MatchRow[];
  players?: PlayerRow[];
  phases?: TournamentPhase[];
  onOpenAllGroups: () => void;
}

export function ConsoleDeck({
  inPlayState,
  tournament,
  storedPlayer,
  playerMap,
  boardMap,
  matches = [],
  players = [],
  phases = [],
  onOpenAllGroups,
}: ConsoleDeckProps) {
  const tPlay = useTranslations('PlayerInPlay');
  const { groupContext, allGroups, stats, completedMatches } = inPlayState;
  const [standingsSubTab, setStandingsSubTab] = useState<'group' | 'tournament'>(
    groupContext ? 'group' : 'tournament'
  );
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const selectedMatch = matches.find((m) => m.id === selectedMatchId) ?? null;
  const boardsList = React.useMemo(() => Array.from(boardMap.values()), [boardMap]);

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
        {groupContext ? (
          <div className="flex flex-col gap-3">
            <SegmentedControl
              value={standingsSubTab}
              onChange={(val) => setStandingsSubTab(val as 'group' | 'tournament')}
              size="sm"
              options={[
                { value: 'group', label: tPlay('subTabGroup') },
                { value: 'tournament', label: tPlay('subTabAll') },
              ]}
            />

            {standingsSubTab === 'group' ? (
              <GroupStandingsTab
                groupContext={groupContext}
                allGroups={allGroups}
                storedPlayerId={storedPlayer.id}
                tournament={tournament}
                playerMap={playerMap}
                boardMap={boardMap}
                onOpenAllGroups={onOpenAllGroups}
                onSelectMatch={setSelectedMatchId}
              />
            ) : (
              <TournamentStatsLeaderboard
                matches={matches}
                players={players}
                phases={phases}
                highlightPlayerId={storedPlayer.id}
                showSummaryTiles={false}
                tournamentStatus={tournament.status}
              />
            )}
          </div>
        ) : (
          <TournamentStatsLeaderboard
            matches={matches}
            players={players}
            phases={phases}
            highlightPlayerId={storedPlayer.id}
            showSummaryTiles={false}
            tournamentStatus={tournament.status}
          />
        )}
      </TabsContent>

      {/* Tab 2: Stats & Match History */}
      <TabsContent value="stats" className="mt-3">
        <PlayerStatsTab
          stats={stats}
          completedMatches={completedMatches}
          onSelectMatch={setSelectedMatchId}
        />
      </TabsContent>

      <MatchThrowsModal
        match={selectedMatch}
        matchId={selectedMatchId}
        isOpen={Boolean(selectedMatchId)}
        onClose={() => setSelectedMatchId(null)}
        players={players}
        boards={boardsList}
      />
    </Tabs>
  );
}
