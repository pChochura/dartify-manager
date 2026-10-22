'use client';

import { useCallback, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ThrowRow } from '@/app/match/actions';
import { ActiveMatchScreen } from './ActiveMatchScreen';
import { IdleStationScreen } from './IdleStationScreen';
import {
  MatchIntentGuardScreen,
  TournamentPasswordScreen,
  useMatchIntentGuard,
} from '@/features/match-intent-guard';
import type { Translator } from './model';
import { useStationLiveData } from './useStationLiveData';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

interface BoardPanelClientProps {
  initialBoard: BoardRow;
  tournament: TournamentRow;
  initialMatch: MatchRow | null;
  player1?: PlayerRow | null;
  initialPlayer1: PlayerRow | null;
  initialPlayer2: PlayerRow | null;
  initialReferee?: PlayerRow | null;
  initialThrows: ThrowRow[];
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
  isInitiallyAuthorized?: boolean;
  isOrganizer?: boolean;
}

export function BoardPanelClient({
  initialBoard,
  tournament,
  initialMatch,
  initialPlayer1,
  initialPlayer2,
  initialReferee,
  initialThrows,
  tournamentMatches,
  tournamentPlayers,
  tournamentBoards,
  isInitiallyAuthorized = false,
  isOrganizer = false,
}: BoardPanelClientProps) {
  const t = useTranslations('Tournament.boardPanel') as unknown as Translator;

  const live = useStationLiveData({
    initialBoard,
    initialMatch,
    initialPlayer1,
    initialPlayer2,
    initialReferee,
    initialThrows,
  });

  const { currentMatch } = live;

  const [isFinalizedInSession, setIsFinalizedInSession] = useState(false);
  const lastMatchIdRef = useRef(currentMatch?.id);
  if (currentMatch?.id !== lastMatchIdRef.current) {
    lastMatchIdRef.current = currentMatch?.id;
    if (isFinalizedInSession) {
      setIsFinalizedInSession(false);
    }
  }

  const handleMatchFinalized = useCallback(() => {
    setIsFinalizedInSession(true);
    live.finalizeMatch();
  }, [live]);

  const guard = useMatchIntentGuard({
    tournamentId: tournament.id,
    tournamentPassword: tournament.password,
    isOrganizer,
    matchId: currentMatch?.id,
    matchStatus: currentMatch?.status,
    isInitiallyAuthorized: isOrganizer || isInitiallyAuthorized,
    hasTournamentPassword: Boolean(tournament.password),
    onStartMatch: live.startMatch,
  });

  if (!guard.isAuthorized) {
    return (
      <TournamentPasswordScreen
        tournament={tournament}
        boardNumber={live.board.board_number}
        onAuthorized={guard.markAuthorized}
      />
    );
  }

  const isMatchActiveOrCelebrating =
    Boolean(currentMatch) &&
    (currentMatch!.status === 'in_progress' ||
      currentMatch!.status === 'calling' ||
      (currentMatch!.status === 'completed' && !isFinalizedInSession));

  if (isMatchActiveOrCelebrating && currentMatch) {
    if (!guard.isMatchConfirmed && currentMatch.status !== 'completed') {
      return (
        <MatchIntentGuardScreen
          tournament={tournament}
          match={currentMatch}
          player1={live.player1}
          player2={live.player2}
          board={live.board}
          tournamentMatches={tournamentMatches}
          tournamentPlayers={tournamentPlayers}
          tournamentBoards={tournamentBoards}
          isStarting={guard.isStarting}
          onConfirmAndEnter={guard.confirmAndEnter}
        />
      );
    }

    return (
      <ActiveMatchScreen
        t={t}
        board={live.board}
        tournament={tournament}
        match={currentMatch}
        player1={live.player1}
        player2={live.player2}
        referee={live.referee}
        throws={live.throws}
        tournamentMatches={tournamentMatches}
        tournamentPlayers={tournamentPlayers}
        tournamentBoards={tournamentBoards}
        isStartingMatch={live.isStartingMatch}
        onStartMatch={live.startMatch}
        onMatchFinalized={handleMatchFinalized}
      />
    );
  }

  return (
    <IdleStationScreen
      t={t}
      board={live.board}
      tournament={tournament}
      currentMatch={currentMatch}
      tournamentMatches={tournamentMatches}
      tournamentPlayers={tournamentPlayers}
      onLock={guard.revokeAuthorization}
    />
  );
}
