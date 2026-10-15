'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { startMatchAction, type ThrowRow } from '@/app/match/actions';
import { subscribeToStation } from '@/lib/supabase/realtime';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

interface Options {
  initialBoard: BoardRow;
  initialMatch: MatchRow | null;
  initialPlayer1: PlayerRow | null;
  initialPlayer2: PlayerRow | null;
  initialReferee?: PlayerRow | null;
  initialThrows: ThrowRow[];
  /** Optional handler when board update arrives (e.g. to handle lock revocation). */
  onBoardUpdated?: (board: BoardRow) => boolean;
}

/** Server-provided station data kept fresh through realtime updates. */
export function useStationLiveData({
  initialBoard,
  initialMatch,
  initialPlayer1,
  initialPlayer2,
  initialReferee = null,
  initialThrows,
  onBoardUpdated,
}: Options) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [board, setBoard] = useState(initialBoard);
  const [currentMatch, setCurrentMatch] = useState(initialMatch);
  const [player1, setPlayer1] = useState(initialPlayer1);
  const [player2, setPlayer2] = useState(initialPlayer2);
  const [referee, setReferee] = useState(initialReferee);
  const [throws, setThrows] = useState(initialThrows);
  const [isStartingMatch, setIsStartingMatch] = useState(false);

  useEffect(() => setBoard(initialBoard), [initialBoard]);
  useEffect(() => setCurrentMatch(initialMatch), [initialMatch]);
  useEffect(() => setPlayer1(initialPlayer1), [initialPlayer1]);
  useEffect(() => setPlayer2(initialPlayer2), [initialPlayer2]);
  useEffect(() => setReferee(initialReferee), [initialReferee]);
  useEffect(() => setThrows(initialThrows), [initialThrows]);

  const refresh = () => startTransition(() => router.refresh());

  const handlersRef = useRef({ onBoardUpdated, currentMatchId: currentMatch?.id, refresh });
  useEffect(() => {
    handlersRef.current = { onBoardUpdated, currentMatchId: currentMatch?.id, refresh };
  });

  const boardId = board.id;
  const currentMatchId = currentMatch?.id ?? null;

  useEffect(() => {
    return subscribeToStation(boardId, currentMatchId, {
      onBoardUpdate: (updated) => {
        setBoard(updated);
        const h = handlersRef.current;
        if (h.onBoardUpdated && h.onBoardUpdated(updated)) return;
        if (updated.current_match_id !== h.currentMatchId) h.refresh();
      },
      onMatchUpdate: (updated) => {
        setCurrentMatch(updated);
        if (updated.status === 'completed') handlersRef.current.refresh();
      },
    });
  }, [boardId, currentMatchId]);

  const startMatch = async () => {
    if (!currentMatch || isStartingMatch) return;
    setIsStartingMatch(true);
    try {
      await startMatchAction(currentMatch.id);
      setCurrentMatch((prev) => (prev ? { ...prev, status: 'in_progress' } : null));
      setBoard((prev) => ({ ...prev, status: 'active' }));
    } catch (err) {
      console.error('Failed to start match:', err);
    } finally {
      setIsStartingMatch(false);
    }
  };

  const finalizeMatch = () => {
    setCurrentMatch(null);
    refresh();
  };

  return { board, currentMatch, player1, player2, referee, throws, isStartingMatch, startMatch, finalizeMatch };
}
