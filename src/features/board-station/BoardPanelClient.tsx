'use client';

import React, { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ThrowRow } from '@/app/match/actions';
import { revokeTournamentAccessAction } from '@/app/match/actions';
import { forgetTournamentDevice } from '@/lib/browser/tournament-auth-storage';
import { IdleStationScreen } from './IdleStationScreen';
import { StationScorerView } from './StationScorerView';
import { ScorerSkeletonScreen } from './ScorerSkeletonScreen';
import { BoardSwitcherDialog } from './BoardSwitcherDialog';
import { TournamentPasswordScreen } from '@/features/match-intent-guard';
import { useStationController } from './useStationController';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import type { Translator } from './model';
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
  tournamentMatches = [],
  tournamentPlayers = [],
  tournamentBoards = [],
  isInitiallyAuthorized = false,
  isOrganizer = false,
}: BoardPanelClientProps) {
  const t = useTranslations('Tournament.boardPanel') as unknown as Translator;
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Resolve initial fallback match if server did not link initialMatch
  const activeFallbackMatch = !initialMatch
    ? (tournamentMatches.find(
        (m) =>
          (m.id === initialBoard.current_match_id || m.board_id === initialBoard.id) &&
          (m.status === 'in_progress' || m.status === 'calling' || m.status === 'completed')
      ) ?? null)
    : null;

  const resolvedMatch = initialMatch ?? activeFallbackMatch;
  const resolvedPlayer1 =
    initialPlayer1 ??
    (resolvedMatch?.player1_id
      ? tournamentPlayers.find((p) => p.id === resolvedMatch.player1_id) ?? null
      : null);
  const resolvedPlayer2 =
    initialPlayer2 ??
    (resolvedMatch?.player2_id
      ? tournamentPlayers.find((p) => p.id === resolvedMatch.player2_id) ?? null
      : null);

  const controller = useStationController({
    initialBoard,
    tournament,
    initialMatch: resolvedMatch,
    initialPlayer1: resolvedPlayer1,
    initialPlayer2: resolvedPlayer2,
    initialReferee,
    initialThrows,
    tournamentMatches,
    tournamentPlayers,
    tournamentBoards,
    isInitiallyAuthorized,
    isOrganizer,
  });

  if (!isMounted) {
    return (
      <ScorerSkeletonScreen
        boardNumber={controller.board.board_number}
        tournamentName={tournament.name}
      />
    );
  }

  // Password guard
  if (!controller.isAuthorized) {
    return (
      <>
        <TournamentPasswordScreen
          tournament={tournament}
          boardNumber={controller.board.board_number}
          onAuthorized={() => controller.setIsAuthorized(true)}
          onOpenBoardSwitcher={() => controller.setShowBoardSwitcher(true)}
        />

        <BoardSwitcherDialog
          open={controller.showBoardSwitcher}
          onOpenChange={controller.setShowBoardSwitcher}
          currentBoardNumber={controller.board.board_number}
          tournamentId={tournament.id}
          tournamentBoards={tournamentBoards}
          totalBoardsCount={tournament.boards_count}
          authToken={
            tournament.password
              ? createTournamentAuthToken(tournament.id, tournament.password)
              : undefined
          }
        />
      </>
    );
  }

  // Active match scoring view (and match completed celebration/confirmation view)
  if (controller.phase === 'scoring' || controller.phase === 'completed') {
    return (
      <StationScorerView
        controller={controller}
        tournamentBoards={controller.tournamentBoards}
        tournamentMatches={controller.tournamentMatches}
        tournamentPlayers={controller.tournamentPlayers}
        onExitToIdle={controller.returnToIdle}
      />
    );
  }

  // Idle view: who is playing + group standings
  return (
    <>
      <IdleStationScreen
        t={t}
        board={controller.board}
        tournament={tournament}
        currentMatch={controller.currentMatch}
        tournamentMatches={controller.tournamentMatches}
        tournamentPlayers={controller.tournamentPlayers}
        tournamentBoards={controller.tournamentBoards}
        isStartingMatch={controller.isStartingMatch}
        onStartMatch={(matchId) => {
          void controller.startMatch(matchId);
        }}
        onOpenBoardSwitcher={() => controller.setShowBoardSwitcher(true)}
        onLock={() => {
          forgetTournamentDevice(tournament.id);
          void revokeTournamentAccessAction(tournament.id);
          controller.setIsAuthorized(false);
        }}
      />

      <BoardSwitcherDialog
        open={controller.showBoardSwitcher}
        onOpenChange={controller.setShowBoardSwitcher}
        currentBoardNumber={controller.board.board_number}
        tournamentId={tournament.id}
        tournamentBoards={controller.tournamentBoards}
        totalBoardsCount={tournament.boards_count}
        authToken={
          tournament.password
            ? createTournamentAuthToken(tournament.id, tournament.password)
            : undefined
        }
      />
    </>
  );
}
