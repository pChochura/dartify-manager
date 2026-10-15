'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { applyChange } from '@/domain/tournament/live-state';
import { subscribeToBoardsAndMatches } from '@/lib/supabase/realtime';
import type { BoardRow, MatchRow } from '@/types/rows';

const byBoardNumber = (a: BoardRow, b: BoardRow) => a.board_number - b.board_number;

/**
 * Boards and matches of a tournament, kept in sync with the server props and realtime updates.
 * Every change also refreshes server components so derived data stays consistent.
 */
export function useLiveBoardsAndMatches(
  tournamentId: string,
  initialBoards: BoardRow[],
  initialMatches: MatchRow[]
) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [boards, setBoards] = useState(initialBoards);
  const [matches, setMatches] = useState(initialMatches);

  useEffect(() => setBoards(initialBoards), [initialBoards]);
  useEffect(() => setMatches(initialMatches), [initialMatches]);

  const refreshRef = useRef(() => {});
  useEffect(() => {
    refreshRef.current = () => startTransition(() => router.refresh());
  });

  useEffect(() => {
    return subscribeToBoardsAndMatches(tournamentId, {
      onBoards: (event) => {
        setBoards((prev) => applyChange(prev, event, byBoardNumber));
        refreshRef.current();
      },
      onMatches: (event) => {
        // Matches are created and removed by server-side engine runs, which refresh the page themselves
        if (event.type === 'UPDATE') setMatches((prev) => applyChange(prev, event));
        refreshRef.current();
      },
    });
  }, [tournamentId]);

  /** Optimistically patches one board until the next realtime event confirms it. */
  const updateBoard = (boardId: string, update: (board: BoardRow) => BoardRow) =>
    setBoards((prev) => prev.map((b) => (b.id === boardId ? update(b) : b)));

  /** Optimistically patches one match until the next realtime event confirms it. */
  const updateMatch = (matchId: string, update: (match: MatchRow) => MatchRow) =>
    setMatches((prev) => prev.map((m) => (m.id === matchId ? update(m) : m)));

  return { boards, matches, updateBoard, updateMatch };
}
