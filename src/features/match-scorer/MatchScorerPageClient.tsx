'use client';

import React from 'react';
import { MatchScorerClient } from './MatchScorerClient';
import {
  MatchIntentGuardScreen,
  TournamentPasswordScreen,
  useMatchIntentGuard,
} from '@/features/match-intent-guard';
import { startMatchAction, type ThrowRow } from '@/app/match/actions';
import { forgetMatchConfirmedInSession } from '@/lib/browser/tournament-auth-storage';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

interface MatchScorerPageClientProps {
  initialMatch: MatchRow;
  tournament: TournamentRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  referee?: PlayerRow | null;
  board: BoardRow | null;
  initialThrows: ThrowRow[];
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
  backHref?: string;
  returnHref?: string;
  isInitiallyAuthorized?: boolean;
  isOrganizer?: boolean;
}

export function MatchScorerPageClient({
  initialMatch,
  tournament,
  player1,
  player2,
  referee,
  board,
  initialThrows,
  tournamentMatches,
  tournamentPlayers,
  tournamentBoards,
  backHref,
  returnHref,
  isInitiallyAuthorized = false,
  isOrganizer = false,
}: MatchScorerPageClientProps) {
  const guard = useMatchIntentGuard({
    tournamentId: tournament.id,
    tournamentPassword: tournament.password,
    isOrganizer,
    matchId: initialMatch.id,
    matchStatus: initialMatch.status,
    isInitiallyAuthorized: isOrganizer || isInitiallyAuthorized,
    hasTournamentPassword: Boolean(tournament.password),
    onStartMatch: async () => {
      await startMatchAction(initialMatch.id);
    },
  });

  const handleMatchFinalized = () => {
    forgetMatchConfirmedInSession(initialMatch.id);
  };

  if (!guard.isAuthorized) {
    return (
      <TournamentPasswordScreen
        tournament={tournament}
        boardNumber={board?.board_number}
        onAuthorized={guard.markAuthorized}
      />
    );
  }

  if (guard.needsIntentGuard) {
    return (
      <MatchIntentGuardScreen
        tournament={tournament}
        match={initialMatch}
        player1={player1}
        player2={player2}
        board={board}
        tournamentMatches={tournamentMatches}
        tournamentPlayers={tournamentPlayers}
        tournamentBoards={tournamentBoards}
        isStarting={guard.isStarting}
        onConfirmAndEnter={guard.confirmAndEnter}
        backHref={backHref}
      />
    );
  }

  return (
    <MatchScorerClient
      initialMatch={initialMatch}
      tournament={tournament}
      player1={player1}
      player2={player2}
      referee={referee}
      board={board}
      initialThrows={initialThrows}
      tournamentMatches={tournamentMatches}
      tournamentPlayers={tournamentPlayers}
      tournamentBoards={tournamentBoards}
      backHref={backHref}
      returnHref={returnHref}
      onMatchFinalized={handleMatchFinalized}
    />
  );
}
