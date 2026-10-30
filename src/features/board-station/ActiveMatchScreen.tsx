'use client';

import React from 'react';
import { MatchScorerClient } from '@/features/match-scorer/MatchScorerClient';
import type { ThrowRow } from '@/app/match/actions';
import type { Translator } from './model';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

interface Props {
  t: Translator;
  board: BoardRow;
  tournament: TournamentRow;
  match: MatchRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  referee?: PlayerRow | null;
  throws: ThrowRow[];
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
  isStartingMatch: boolean;
  onStartMatch: () => void;
  onMatchFinalized: () => void;
}

/** Embedded scorer, with a banner to start the match while it is still being called. */
export function ActiveMatchScreen({
  board,
  tournament,
  match: currentMatch,
  player1,
  player2,
  referee,
  throws,
  tournamentMatches,
  tournamentPlayers,
  tournamentBoards,
  onMatchFinalized,
}: Props) {
  const initialMatchRef = React.useRef(currentMatch);
  const initialThrowsRef = React.useRef(throws);

  if (currentMatch.id !== initialMatchRef.current.id) {
    initialMatchRef.current = currentMatch;
    initialThrowsRef.current = throws;
  }

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-transparent text-foreground z-10">
      {/* Render standard MatchScorerClient embedded with back to this station */}
      <div className="flex-1">
        <MatchScorerClient
          key={initialMatchRef.current.id}
          initialMatch={initialMatchRef.current}
          tournament={tournament}
          player1={player1}
          player2={player2}
          referee={referee}
          board={board}
          initialThrows={initialThrowsRef.current}
          tournamentMatches={tournamentMatches}
          tournamentPlayers={tournamentPlayers}
          tournamentBoards={tournamentBoards}
          backHref={`/board/${board.id}`}
          returnHref={`/board/${board.id}`}
          onMatchFinalized={onMatchFinalized}
        />
      </div>
    </div>
  );
}
