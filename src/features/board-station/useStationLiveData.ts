'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { startMatchAction, type ThrowRow } from '@/app/match/actions';
import { claimBoardStationAction } from '@/app/scorer/actions';
import { getStationDeviceToken, getStationDeviceName } from '@/lib/browser/station-storage';
import { fetchBoardStationSnapshotClient, subscribeToStation } from '@/lib/supabase/realtime';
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
  useEffect(() => {
    if (initialMatch) {
      setCurrentMatch(initialMatch);
    }
  }, [initialMatch]);
  useEffect(() => {
    if (initialPlayer1) setPlayer1(initialPlayer1);
  }, [initialPlayer1]);
  useEffect(() => {
    if (initialPlayer2) setPlayer2(initialPlayer2);
  }, [initialPlayer2]);
  useEffect(() => {
    if (initialReferee) setReferee(initialReferee);
  }, [initialReferee]);
  useEffect(() => {
    if (initialThrows && initialThrows.length > 0) setThrows(initialThrows);
  }, [initialThrows]);

  const boardId = board.id;
  const currentMatchId = currentMatch?.id ?? null;

  const reconcile = useCallback(async () => {
    try {
      const snap = await fetchBoardStationSnapshotClient(boardId);
      if (!snap.board) return;

      setBoard((prev) => ({ ...prev, ...snap.board!, pin: null, pin_session_token: null }));

      if (snap.match) {
        setCurrentMatch(snap.match);
        if (snap.player1) setPlayer1(snap.player1);
        if (snap.player2) setPlayer2(snap.player2);
      }
    } catch {
      // Quiet background reconcile
    }
  }, [boardId]);

  const hasConnectedRef = useRef(false);
  const handlersRef = useRef({ onBoardUpdated, currentMatchId: currentMatch?.id, reconcile });
  useEffect(() => {
    handlersRef.current = { onBoardUpdated, currentMatchId: currentMatch?.id, reconcile };
  });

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
        // Reconcile whenever the board points at a match this screen isn't showing
        if (updated.current_match_id && updated.current_match_id !== h.currentMatchId) {
          void h.reconcile();
        }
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
          void handlersRef.current.reconcile();
        }
        if (connected) hasConnectedRef.current = true;
      },
    });
  }, [boardId, currentMatchId]);

  // Safety net: resync when the tab/device wakes up, is restored from bfcache, or regains network
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !handlersRef.current.currentMatchId) {
        void handlersRef.current.reconcile();
      }
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted && !handlersRef.current.currentMatchId) {
        void handlersRef.current.reconcile();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  const startMatch = async (targetMatchId?: string) => {
    const id = targetMatchId || currentMatch?.id;
    if (!id || isStartingMatch) return;
    setIsStartingMatch(true);
    try {
      const res = await startMatchAction(id, boardId);
      if (res.success) {
        setBoard((prev) => ({ ...prev, current_match_id: id, status: 'active' }));
        const snap = await fetchBoardStationSnapshotClient(boardId);
        if (snap.match) {
          setCurrentMatch(snap.match);
          if (snap.player1) setPlayer1(snap.player1);
          if (snap.player2) setPlayer2(snap.player2);
        } else {
          setCurrentMatch((prev) =>
            prev
              ? { ...prev, id, status: 'in_progress', board_id: boardId }
              : ({
                  id,
                  board_id: boardId,
                  status: 'in_progress',
                  round: 1,
                  match_order: 1,
                  phase_index: 0,
                  tournament_id: board.tournament_id,
                  current_leg: 1,
                  player1_id: null,
                  player2_id: null,
                  player1_score: 501,
                  player2_score: 501,
                  player1_legs_won: 0,
                  player2_legs_won: 0,
                  winner_id: null,
                  game_mode: '501',
                  legs_to_win: 3,
                  max_turns_per_leg: null,
                  group_number: null,
                  referee_id: null,
                  started_at: new Date().toISOString(),
                  ended_at: null,
                  starter_player_id: null,
                  updated_at: new Date().toISOString(),
                  next_match_id: null,
                  next_match_slot: null,
                  next_loser_match_id: null,
                  next_loser_match_slot: null,
                } as MatchRow)
          );
        }
      }
    } catch (err) {
      console.error('Failed to start match:', err);
    } finally {
      setIsStartingMatch(false);
    }
  };

  const finalizeMatch = () => {
    setCurrentMatch(null);
    void reconcile();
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
