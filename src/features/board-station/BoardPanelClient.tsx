'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ThrowRow } from '@/app/match/actions';
import { ActiveMatchScreen } from './ActiveMatchScreen';
import { IdleStationScreen } from './IdleStationScreen';
import { ScorerSkeletonScreen } from './ScorerSkeletonScreen';
import { BoardSwitcherDialog } from './BoardSwitcherDialog';
import { Button } from '@/components/ui/button';
import { Radio, RotateCcw } from '@/components/icons';
import { createTournamentAuthToken } from '@/domain/tournament/password';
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

  // Fallback to match assigned to this board in tournamentMatches if initialMatch wasn't resolved by server
  const activeFallbackMatch = !initialMatch
    ? (tournamentMatches?.find(
        (m) =>
          (m.id === initialBoard.current_match_id || m.board_id === initialBoard.id) &&
          (m.status === 'in_progress' || m.status === 'calling')
      ) ?? null)
    : null;

  const resolvedMatch = initialMatch ?? activeFallbackMatch;
  const resolvedPlayer1 =
    initialPlayer1 ??
    (resolvedMatch?.player1_id
      ? tournamentPlayers?.find((p) => p.id === resolvedMatch.player1_id) ?? null
      : null);
  const resolvedPlayer2 =
    initialPlayer2 ??
    (resolvedMatch?.player2_id
      ? tournamentPlayers?.find((p) => p.id === resolvedMatch.player2_id) ?? null
      : null);

  const live = useStationLiveData({
    initialBoard,
    initialMatch: resolvedMatch,
    initialPlayer1: resolvedPlayer1,
    initialPlayer2: resolvedPlayer2,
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

  const [showSwitcher, setShowSwitcher] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <ScorerSkeletonScreen
        boardNumber={live.board.board_number}
        tournamentName={tournament.name}
      />
    );
  }

  if (live.isEvicted) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center p-6 bg-background text-foreground">
        <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card/40 backdrop-blur-md p-8 text-center flex flex-col items-center shadow-lg">
          <div className="size-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 mb-4">
            <Radio className="size-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight mb-2 text-foreground">
            {t('evictedTitle')}
          </h1>
          <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
            {t('evictedDesc', {
              number: live.board.board_number,
              name: live.displacingDeviceName || 'Another Device',
            })}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full">
            <Button
              className="flex-1 rounded-xl h-10 font-bold"
              onClick={() => setShowSwitcher(true)}
            >
              <RotateCcw className="size-4 mr-2" />
              <span>{t('switchBoard')}</span>
            </Button>
            <Button asChild variant="outline" className="flex-1 rounded-xl h-10">
              <Link href="/scorer">{t('goToHub')}</Link>
            </Button>
          </div>
        </div>

        <BoardSwitcherDialog
          open={showSwitcher}
          onOpenChange={setShowSwitcher}
          currentBoardNumber={live.board.board_number}
          tournamentId={tournament.id}
          tournamentBoards={tournamentBoards}
          totalBoardsCount={tournament.boards_count}
          authToken={tournament.password ? createTournamentAuthToken(tournament.id, tournament.password) : undefined}
        />
      </div>
    );
  }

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
    <>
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
      <BoardSwitcherDialog
        open={showSwitcher}
        onOpenChange={setShowSwitcher}
        currentBoardNumber={live.board.board_number}
        tournamentId={tournament.id}
        tournamentBoards={tournamentBoards}
        totalBoardsCount={tournament.boards_count}
        authToken={tournament.password ? createTournamentAuthToken(tournament.id, tournament.password) : undefined}
      />
    </>
  );
}
