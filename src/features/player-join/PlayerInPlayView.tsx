'use client';

import React, { useState } from 'react';
import { GroupStandingsDialog } from '@/features/group-stage/GroupStandingsDialog';
import { buildBracketView } from '@/domain/tournament/bracket-view';
import { derivePlayerInPlayState } from '@/domain/tournament/player-in-play';
import { parseTournamentPhases, createDefaultTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { MatchdayConsoleHeader } from './MatchdayConsoleHeader';
import { MissionControlHero } from './MissionControlHero';
import { ConsoleDeck } from './ConsoleDeck';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { StoredPlayer } from './usePlayerLobby';
import type { SiblingDivisionItem } from './PlayerJoinClient';

export interface PlayerInPlayViewProps {
  tournament: TournamentRow;
  players: PlayerRow[];
  boards: BoardRow[];
  matches: MatchRow[];
  storedPlayer: StoredPlayer;
  currentUser?: { id: string; nickname?: string | null } | null;
  divisions?: SiblingDivisionItem[];
  venueName?: string | null;
  venueAddress?: string | null;
  clubName?: string | null;
  clubSlug?: string | null;
  onRefresh?: () => void;
}

export function PlayerInPlayView({
  tournament,
  players,
  boards,
  matches,
  storedPlayer,
  currentUser,
  divisions = [],
  venueName,
  venueAddress,
  clubName,
  clubSlug,
  onRefresh,
}: PlayerInPlayViewProps) {
  const [showStandingsDialog, setShowStandingsDialog] = useState(false);

  const phases = React.useMemo(() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length
      ? stored
      : createDefaultTournamentPhases(
          (tournament.bracket_type as TournamentPhaseFormat) || 'single_elimination',
          tournament.max_players || 16
        );
  }, [tournament.phases, tournament.bracket_type, tournament.max_players]);

  const inPlayState = derivePlayerInPlayState(
    storedPlayer.id,
    tournament,
    matches,
    players,
    boards,
    phases
  );

  const { championId } = React.useMemo(() => {
    return buildBracketView(matches, players, phases);
  }, [matches, players, phases]);

  const isChampion = championId === storedPlayer.id;
  const champion = React.useMemo(() => {
    return championId ? players.find((p) => p.id === championId) ?? null : null;
  }, [championId, players]);

  const playerMap = React.useMemo(() => {
    return new Map(players.map((p) => [p.id, p]));
  }, [players]);

  const boardMap = React.useMemo(() => {
    return new Map(boards.map((b) => [b.id, b]));
  }, [boards]);

  if (!inPlayState) {
    return null;
  }

  const { groupContext, allGroups } = inPlayState;

  return (
    <div className="flex flex-col gap-3 sm:gap-4 w-full max-w-full min-w-0">
      {/* 1. MATCHDAY CONSOLE HEADER */}
      <MatchdayConsoleHeader
        tournament={tournament}
        divisions={divisions}
        currentUser={currentUser}
        venueName={venueName}
        venueAddress={venueAddress}
        clubName={clubName}
        clubSlug={clubSlug}
        onRefresh={onRefresh}
        playerCount={
          tournament.team_format === 'doubles'
            ? players.filter((p) => !p.deleted_at).reduce((sum, p) => sum + (p.is_unpaired ? 1 : 2), 0)
            : players.filter((p) => !p.deleted_at).length
        }
      />

      {/* 2. MISSION CONTROL HERO (Priority Action / What to do right now) */}
      <MissionControlHero
        inPlayState={inPlayState}
        tournament={tournament}
        storedPlayer={storedPlayer}
        champion={champion}
        isChampion={isChampion}
        divisions={divisions}
      />

      {/* 3. CONSOLE DECK (Standings & Stats Workspaces) */}
      <ConsoleDeck
        inPlayState={inPlayState}
        tournament={tournament}
        storedPlayer={storedPlayer}
        playerMap={playerMap}
        boardMap={boardMap}
        matches={matches}
        players={players}
        phases={phases}
        onOpenAllGroups={() => setShowStandingsDialog(true)}
      />

      {/* 4. MODAL DIALOG FOR FULL TOURNAMENT GROUP STANDINGS & CROSS-TABLE */}
      <GroupStandingsDialog
        open={showStandingsDialog}
        onOpenChange={setShowStandingsDialog}
        groups={allGroups}
        qualifiersPerGroup={groupContext?.qualifiersPerGroup ?? 2}
        highlightPlayerId={storedPlayer.id}
        defaultGroupNumber={groupContext?.groupNumber ?? 1}
        playerMap={playerMap}
        boardMap={boardMap}
      />
    </div>
  );
}
