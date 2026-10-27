'use client';

import { useCallback, useState } from 'react';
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
import { useLiveTournamentContext } from '@/hooks/useLiveTournamentContext';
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

  const ctx = useLiveTournamentContext(tournament.id, tournamentMatches, tournamentPlayers);
  const currentMatch = ctx.withGroup(live.currentMatch);
  const findPlayer = (id: string | null | undefined, fallback: PlayerRow | null) =>
    (id ? ctx.players?.find((p) => p.id === id) : undefined) ?? fallback;
  const player1 = findPlayer(currentMatch?.player1_id, live.player1);
  const player2 = findPlayer(currentMatch?.player2_id, live.player2);

  const [finalizedMatchId, setFinalizedMatchId] = useState<string | null>(null);

  const handleMatchFinalized = useCallback(() => {
    if (currentMatch?.id) {
      setFinalizedMatchId(currentMatch.id);
    }
    live.finalizeMatch();
  }, [live, currentMatch?.id]);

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
    currentMatch!.id !== finalizedMatchId &&
    (currentMatch!.status === 'in_progress' ||
      currentMatch!.status === 'calling' ||
      currentMatch!.status === 'completed');

  if (isMatchActiveOrCelebrating && currentMatch) {
    if (!guard.isMatchConfirmed && currentMatch.status !== 'completed') {
      return (
        <MatchIntentGuardScreen
          tournament={tournament}
          match={currentMatch}
          player1={player1}
          player2={player2}
          board={live.board}
          tournamentMatches={ctx.matches}
          tournamentPlayers={ctx.players}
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
        player1={player1}
        player2={player2}
        referee={live.referee}
        throws={live.throws}
        tournamentMatches={ctx.matches}
        tournamentPlayers={ctx.players}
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
      tournamentMatches={ctx.matches}
      tournamentPlayers={ctx.players}
      tournamentBoards={tournamentBoards}
      onLock={guard.revokeAuthorization}
    />
  );
}
