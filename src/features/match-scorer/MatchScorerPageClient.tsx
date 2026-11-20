'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MatchScorerClient } from './MatchScorerClient';
import {
  TournamentPasswordScreen,
  useMatchIntentGuard,
} from '@/features/match-intent-guard';
import { IdleStationScreen } from '@/features/board-station/IdleStationScreen';
import type { Translator } from '@/features/board-station/model';
import { ScorerSkeletonScreen } from '@/features/board-station/ScorerSkeletonScreen';
import { startMatchAction, type ThrowRow } from '@/app/match/actions';
import { useLiveTournamentContext } from '@/hooks/useLiveTournamentContext';
import { fetchMatchSnapshotClient, subscribeToMatch } from '@/lib/supabase/realtime';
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
  isParticipant?: boolean;
  participantPlayerId?: string | null;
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
  isParticipant = false,
  participantPlayerId = null,
}: MatchScorerPageClientProps) {
  // Keep the match header data (status, scores) live even before the scorer mounts,
  // so a match that is called/started elsewhere is reflected immediately.
  const tBoard = useTranslations('Tournament.boardPanel') as unknown as Translator;
  const [liveMatch, setLiveMatch] = useState(initialMatch);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => setLiveMatch(initialMatch), [initialMatch]);

  const ctx = useLiveTournamentContext(tournament.id, tournamentMatches, tournamentPlayers);
  const shownMatch = ctx.withGroup(liveMatch);

  const participantPlayerIds = React.useMemo(() => {
    return [
      initialMatch.player1_id,
      initialMatch.player2_id,
      initialMatch.referee_id,
      player1?.id,
      player2?.id,
      referee?.id,
    ].filter(Boolean) as string[];
  }, [initialMatch.player1_id, initialMatch.player2_id, initialMatch.referee_id, player1?.id, player2?.id, referee?.id]);

  const guard = useMatchIntentGuard({
    tournamentId: tournament.id,
    tournamentPassword: tournament.password,
    isOrganizer,
    matchId: initialMatch.id,
    matchStatus: liveMatch.status,
    participantPlayerIds,
    isInitiallyAuthorized: isOrganizer || isInitiallyAuthorized,
    hasTournamentPassword: Boolean(tournament.password),
    onStartMatch: async () => {
      await startMatchAction(initialMatch.id);
    },
  });

  const isScorerActive = guard.isAuthorized && !guard.needsIntentGuard;
  const isScorerActiveRef = React.useRef(isScorerActive);
  isScorerActiveRef.current = isScorerActive;

  const scorerInitialMatchRef = React.useRef<MatchRow | null>(null);
  if (isScorerActive && !scorerInitialMatchRef.current) {
    scorerInitialMatchRef.current = shownMatch;
  }

  useEffect(() => {
    let hasConnected = false;
    const resync = async () => {
      // Do not overwrite liveMatch once the scorer is active, since MatchScorerClient manages live state
      if (isScorerActiveRef.current) return;
      const { match } = await fetchMatchSnapshotClient(initialMatch.id);
      if (match) setLiveMatch(match);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void resync();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    const unsubscribe = subscribeToMatch(initialMatch.id, {
      onMatchUpdate: (updated) => {
        if (!isScorerActiveRef.current) {
          setLiveMatch(updated);
        }
      },
      onThrowInserted: () => {
        if (!isScorerActiveRef.current) void resync();
      },
      onThrowDeleted: () => {
        if (!isScorerActiveRef.current) void resync();
      },
      onConnectionChange: (connected) => {
        if (connected && hasConnected) void resync();
        if (connected) hasConnected = true;
      },
    });
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [initialMatch.id]);

  const router = useRouter();

  const handleMatchFinalized = () => {
    forgetMatchConfirmedInSession(initialMatch.id);
    const destination =
      returnHref ||
      (tournament.public_slug
        ? `/join/${tournament.public_slug}`
        : `/dashboard/tournaments/${tournament.id}`);
    router.replace(destination);
  };

  if (!isMounted) {
    return (
      <ScorerSkeletonScreen
        boardNumber={board?.board_number}
        tournamentName={tournament.name}
      />
    );
  }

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
      <IdleStationScreen
        t={tBoard}
        board={board}
        tournament={tournament}
        currentMatch={shownMatch}
        tournamentMatches={ctx.matches}
        tournamentPlayers={ctx.players}
        tournamentBoards={tournamentBoards}
        isStartingMatch={guard.isStarting}
        onStartMatch={guard.confirmAndEnter}
        backHref={backHref}
      />
    );
  }

  return (
    <MatchScorerClient
      key={initialMatch.id}
      initialMatch={scorerInitialMatchRef.current || shownMatch}
      tournament={tournament}
      player1={player1}
      player2={player2}
      referee={referee}
      board={board}
      initialThrows={initialThrows}
      tournamentMatches={ctx.matches}
      tournamentPlayers={ctx.players}
      tournamentBoards={tournamentBoards}
      backHref={backHref}
      returnHref={returnHref}
      onMatchFinalized={handleMatchFinalized}
      isInitiallyAuthorized={isInitiallyAuthorized}
      isOrganizer={isOrganizer}
      isParticipant={isParticipant}
      participantPlayerId={participantPlayerId}
    />
  );
}
