'use client';

import { useEffect, useState } from 'react';
import { applyChange } from '@/domain/tournament/live-state';
import { fetchBoardsAndMatchesClient, subscribeToBoardsAndMatches } from '@/lib/supabase/realtime';
import type { BoardRow, MatchRow } from '@/types/rows';

const byBoardNumber = (a: BoardRow, b: BoardRow) => a.board_number - b.board_number;

/**
 * Boards and matches of a tournament, kept in sync with the server props and realtime updates.
 * Updates are handled purely via local state and realtime subscriptions to prevent full-page
 * router refreshes from interrupting the organizer or stealing input focus.
 */
export function useLiveBoardsAndMatches(
  tournamentId: string,
  initialBoards: BoardRow[],
  initialMatches: MatchRow[]
) {
  const [boards, setBoards] = useState(initialBoards);
  const [matches, setMatches] = useState(initialMatches);

  useEffect(() => setBoards(initialBoards), [initialBoards]);
  useEffect(() => setMatches(initialMatches), [initialMatches]);

  useEffect(() => {
    let active = true;
    const reconcile = async () => {
      try {
        const fresh = await fetchBoardsAndMatchesClient(tournamentId);
        if (!active) return;
        if (fresh.boards) setBoards(fresh.boards);
        if (fresh.matches) setMatches(fresh.matches);
      } catch {
        // A background network blip is retried on the next tick.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') reconcile();
    };

    const unsubscribe = subscribeToBoardsAndMatches(tournamentId, {
      onBoards: (event) => {
        setBoards((prev) => applyChange(prev, event, byBoardNumber));
      },
      onMatches: (event) => {
        setMatches((prev) => applyChange(prev, event));
      },
      onSubscribed: reconcile,
    });

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', reconcile);
    // Guards against realtime frames dropped on unreliable venue networks.
    const pollTimer = setInterval(reconcile, 15000);

    return () => {
      active = false;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', reconcile);
      clearInterval(pollTimer);
    };
  }, [tournamentId]);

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

  return { boards, matches, updateBoard, updateMatch, addBoard, removeBoard };
}
