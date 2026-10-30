'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { startMatchAction, type ThrowRow } from '@/app/match/actions';
import { claimBoardStationAction } from '@/app/scorer/actions';
import { getStationDeviceToken, getStationDeviceName } from '@/lib/browser/station-storage';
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
  const [isEvicted, setIsEvicted] = useState(false);
  const [displacingDeviceName, setDisplacingDeviceName] = useState<string | null>(null);

  // Claim board with this physical device's token on mount
  useEffect(() => {
    const token = getStationDeviceToken();
    if (!initialBoard.active_device_token || initialBoard.active_device_token === token) {
      void claimBoardStationAction({
        boardId: initialBoard.id,
        tournamentId: initialBoard.tournament_id,
        deviceToken: token,
        deviceName: getStationDeviceName(),
      });
    } else if (initialBoard.active_device_token && initialBoard.active_device_token !== token) {
      setIsEvicted(true);
      setDisplacingDeviceName(initialBoard.active_device_name || null);
    }
  }, [initialBoard.id, initialBoard.tournament_id, initialBoard.active_device_token, initialBoard.active_device_name]);

  useEffect(() => setBoard(initialBoard), [initialBoard]);
  useEffect(() => setCurrentMatch(initialMatch), [initialMatch]);
  useEffect(() => setPlayer1(initialPlayer1), [initialPlayer1]);
  useEffect(() => setPlayer2(initialPlayer2), [initialPlayer2]);
  useEffect(() => setReferee(initialReferee), [initialReferee]);
  useEffect(() => setThrows(initialThrows), [initialThrows]);

  const refresh = () => startTransition(() => router.refresh());

  const hasConnectedRef = useRef(false);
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
        const myToken = getStationDeviceToken();
        if (updated.active_device_token && updated.active_device_token !== myToken) {
          setIsEvicted(true);
          setDisplacingDeviceName(updated.active_device_name || null);
          return;
        } else {
          setIsEvicted(false);
        }

        const h = handlersRef.current;
        if (h.onBoardUpdated && h.onBoardUpdated(updated)) return;
        // Refresh whenever the board points at a match this screen isn't showing
        // (idle station, or a stale finished match still on screen).
        if (updated.current_match_id && updated.current_match_id !== h.currentMatchId) h.refresh();
      },
      onMatchUpdate: (updated) => {
        // While a match is actively being scored on this station, the inner MatchScorerClient manages live mutations.
        // Only update currentMatch if the match changed, was completed, or was reset.
        const h = handlersRef.current;
        if (
          !h.currentMatchId ||
          updated.id !== h.currentMatchId ||
          updated.status === 'completed' ||
          updated.status === 'walkover' ||
          updated.status === 'pending'
        ) {
          setCurrentMatch(updated);
        }
      },
      onConnectionChange: (connected) => {
        // Events may have been missed while disconnected: resync on every (re)connect when idle.
        if (connected && hasConnectedRef.current && !handlersRef.current.currentMatchId) {
          handlersRef.current.refresh();
        }
        if (connected) hasConnectedRef.current = true;
      },
    });
  }, [boardId, currentMatchId]);

  // Safety net: resync when the tab/device wakes up or regains network, and poll
  // slowly while no match is active so a missed realtime event can never strand the screen.
  useEffect(() => {
    const resync = () => {
      // While a match is active, the scorer client controls match state; do not disrupt the scorer with route refreshes
      if (handlersRef.current.currentMatchId) return;
      handlersRef.current.refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') resync();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', resync);
    window.addEventListener('focus', resync);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !handlersRef.current.currentMatchId) resync();
    }, 15_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', resync);
      window.removeEventListener('focus', resync);
      window.clearInterval(interval);
    };
  }, []);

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

  return {
    board,
    currentMatch,
    player1,
    player2,
    referee,
    throws,
    isStartingMatch,
    isEvicted,
    displacingDeviceName,
    resetEviction: () => setIsEvicted(false),
    startMatch,
    finalizeMatch,
  };
}
