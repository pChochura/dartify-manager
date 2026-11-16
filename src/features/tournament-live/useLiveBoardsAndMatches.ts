'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { applyChange, applyMatchChange, reconcileMatchList } from '@/domain/tournament/live-state';
import { fetchBoardsAndMatchesClient, subscribeToBoardsAndMatches } from '@/lib/supabase/realtime';
import { useOrganizerLanHub } from '@/lib/lan/useOrganizerLanHub';
import { patchMatchWithSnapshot } from '@/domain/lan/match-patch';
import { getStationSessionId } from '@/lib/browser/station-storage';
import type { BoardRow, MatchRow } from '@/types/rows';

const byBoardNumber = (a: BoardRow, b: BoardRow) => a.board_number - b.board_number;

/**
 * Boards and matches of a tournament, kept in sync with the server props and realtime updates.
 * Updates are handled purely via local state and realtime subscriptions to prevent full-page
 * router refreshes from interrupting the organizer or stealing input focus.
 *
 * Automatically activates a WebRTC LAN Hub when isOrganizerHost is true, receiving
 * throws directly from scorer devices over local Wi-Fi with < 5ms latency.
 */
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useLiveBoardsAndMatches(
  tournamentId: string,
  initialBoards: BoardRow[],
  initialMatches: MatchRow[],
  isOrganizerHost = false,
  enabled = true
) {
  const [boards, setBoards] = useState(initialBoards);
  const [matches, setMatches] = useState(initialMatches);

  const isSupabaseEntity = useMemo(
    () => enabled && Boolean(tournamentId) && UUID_REGEX.test(tournamentId),
    [enabled, tournamentId]
  );

  const hostSessionId = useMemo(() => getStationSessionId(), []);

  // WebRTC Local-first direct Wi-Fi mesh hub for organizer devices
  const lanHub = useOrganizerLanHub({
    tournamentId,
    hostSessionId,
    enabled: isOrganizerHost && isSupabaseEntity,
    onSnapshotReceived: (snapshot) => {
      setMatches((prev) =>
        prev.map((m) => (m.id === snapshot.matchId ? patchMatchWithSnapshot(m, snapshot) : m))
      );
    },
  });

  useEffect(() => setBoards(initialBoards), [initialBoards]);
  useEffect(() => setMatches(initialMatches), [initialMatches]);

  const reconcile = useCallback(async () => {
    if (!isSupabaseEntity) return;
    try {
      const fresh = await fetchBoardsAndMatchesClient(tournamentId);
      if (fresh.boards) setBoards(fresh.boards);
      const freshMatches = fresh.matches;
      if (freshMatches) setMatches((prev) => reconcileMatchList(prev, freshMatches));
    } catch {
      // A background network blip is retried on the next tick.
    }
  }, [tournamentId, isSupabaseEntity]);

  useEffect(() => {
    if (!isSupabaseEntity) return;

    const onVisible = () => {
      if (document.visibilityState === 'visible') reconcile();
    };

    const unsubscribe = subscribeToBoardsAndMatches(tournamentId, {
      onBoards: (event) => {
        setBoards((prev) => applyChange(prev, event, byBoardNumber));
      },
      onMatches: (event) => {
        setMatches((prev) => applyMatchChange(prev, event));
      },
      onSubscribed: reconcile,
    });

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', reconcile);
    // Guards against realtime frames dropped on unreliable venue networks.
    const pollTimer = setInterval(reconcile, 15000);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', reconcile);
      clearInterval(pollTimer);
    };
  }, [tournamentId, isSupabaseEntity, reconcile]);

  /** Optimistically patches one board until the next realtime event confirms it. */
  const updateBoard = (boardId: string, update: (board: BoardRow) => BoardRow) =>
    setBoards((prev) => prev.map((b) => (b.id === boardId ? update(b) : b)));

  /** Optimistically patches one match until the next realtime event confirms it. */
  const updateMatch = (matchId: string, update: (match: MatchRow) => MatchRow) =>
    setMatches((prev) => prev.map((m) => (m.id === matchId ? update(m) : m)));

  /** Optimistically adds or updates a board in the local list. */
  const addBoard = (board: BoardRow) =>
    setBoards((prev) => applyChange(prev, { type: 'INSERT', row: board }, byBoardNumber));

  /** Optimistically removes a board from the local list. */
  const removeBoard = (boardId: string) =>
    setBoards((prev) => applyChange(prev, { type: 'DELETE', id: boardId }, byBoardNumber));

  return {
    boards,
    matches,
    updateBoard,
    updateMatch,
    addBoard,
    removeBoard,
    reconcile,
    lanConnectedCount: lanHub.connectedCount,
    lanPeers: lanHub.peers,
  };
}
