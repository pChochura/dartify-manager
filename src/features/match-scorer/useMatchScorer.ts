import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { subscribeToMatch } from '@/lib/supabase/realtime';
import {
  recordThrowAction,
  undoLastThrowAction,
  finalizeMatchScorerAction,
  reopenMatchScorerAction,
  startMatchAction,
  ThrowRow,
} from '@/app/match/actions';
import { resetMatchResultAction } from '@/app/dashboard/tournaments/actions';
import { appendScoreDigit } from '@/domain/match/keypad';
import { getCheckoutGuide, validateDartThrow } from '@/domain/tournament/checkouts';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import {
  calculateMatchLiveStats,
  type PlayerLiveStats,
} from '@/domain/match/stats';
import {
  loadOfflineQueue,
  enqueueOfflineThrow,
  dequeueOfflineThrow,
  clearOfflineQueue,
  type OfflineThrow,
} from './offline-queue';
import type { MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

export type { PlayerLiveStats };

export interface UseMatchScorerOptions {
  initialMatch: MatchRow;
  tournament: TournamentRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  initialThrows: ThrowRow[];
  returnHref?: string;
  onMatchFinalized?: () => void;
}

export function useMatchScorer({
  initialMatch,
  tournament,
  player1,
  player2,
  initialThrows,
  returnHref,
  onMatchFinalized,
}: UseMatchScorerOptions) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  // Match state
  const [match, setMatch] = useState<MatchRow>(initialMatch);
  const [throws, setThrows] = useState<ThrowRow[]>(initialThrows);
  const legsToWin = match.legs_to_win ?? tournament.legs_to_win;

  // Input state
  const [inputScore, setInputScore] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isStartingMatch, setIsStartingMatch] = useState(false);
  const [isReopeningMatch, setIsReopeningMatch] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineThrow[]>(() => loadOfflineQueue(initialMatch.id));
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fixed floating bust alert (zero layout shift)
  const [bustAlert, setBustAlert] = useState<{
    restoredScore: number;
    playerNickname: string;
  } | null>(null);

  // Leg Won overlay
  const [legWonData, setLegWonData] = useState<{
    winnerName: string;
    legNumber: number;
    checkoutScore: number;
  } | null>(null);

  // Match Victory celebration overlay
  const [matchWonData, setMatchWonData] = useState<{
    winnerName: string;
    winnerId: string;
    p1Legs: number;
    p2Legs: number;
  } | null>(() => {
    if (initialMatch.status === 'completed' && initialMatch.winner_id) {
      const winP = initialMatch.winner_id === player1?.id ? player1 : player2;
      return {
        winnerName: winP?.nickname || 'Champion',
        winnerId: initialMatch.winner_id,
        p1Legs: initialMatch.player1_legs_won,
        p2Legs: initialMatch.player2_legs_won,
      };
    }
    return null;
  });

  // History sheet state
  const [showHistory, setShowHistory] = useState(false);

  // Match stats drawer state
  const [showStats, setShowStats] = useState(false);

  // Live match statistics for both players
  const matchStats = useMemo(() => {
    return calculateMatchLiveStats(
      player1?.id,
      player2?.id,
      throws,
      match.current_leg
    );
  }, [player1?.id, player2?.id, throws, match.current_leg]);

  const p1Stats = matchStats.player1;
  const p2Stats = matchStats.player2;

  // Active Thrower Determination
  const activePlayerId = match.current_turn_player_id || match.player1_id;
  const isP1Active = activePlayerId === match.player1_id;
  const activePlayer = isP1Active ? player1 : player2;
  const activeScore = isP1Active ? match.player1_score : match.player2_score;

  useEffect(() => {
    return subscribeToMatch(match.id, {
      onMatchUpdate: (updated) => {
        setMatch(updated);
        if (updated.status === 'completed' && updated.winner_id) {
          const winP = updated.winner_id === player1?.id ? player1 : player2;
          setMatchWonData({
            winnerName: winP?.nickname || 'Champion',
            winnerId: updated.winner_id,
            p1Legs: updated.player1_legs_won,
            p2Legs: updated.player2_legs_won,
          });
        }
      },
      onThrowInserted: (newThrow) =>
        setThrows((prev) => [
          newThrow,
          ...prev.filter(
            (th) =>
              th.id !== newThrow.id &&
              !(
                th.id.startsWith('temp-') &&
                th.player_id === newThrow.player_id &&
                th.leg_number === newThrow.leg_number &&
                th.round_number === newThrow.round_number
              )
          ),
        ]),
      onThrowDeleted: (id) => setThrows((prev) => prev.filter((th) => th.id !== id)),
    });
  }, [match.id, player1, player2]);

  // Network connectivity listener
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!navigator.onLine) setIsOffline(true);

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Flush offline queue when connection is restored
  const syncOfflineQueue = useCallback(async () => {
    if (isSyncingQueue) return;
    const currentQueue = loadOfflineQueue(match.id);
    if (currentQueue.length === 0) return;

    setIsSyncingQueue(true);
    try {
      for (const item of currentQueue) {
        const res = await recordThrowAction(item.matchId, item.playerId, item.score, item.isDoubleCheckout);
        if (res.error) {
          setErrorMessage(res.error);
          break;
        }
        const updated = dequeueOfflineThrow(match.id, item.id);
        setOfflineQueue(updated);
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
      }
    } catch {
      // Retain items in queue for next sync
    } finally {
      setIsSyncingQueue(false);
    }
  }, [isSyncingQueue, match.id]);

  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0 && !isSyncingQueue) {
      syncOfflineQueue();
    }
  }, [isOffline, offlineQueue.length, isSyncingQueue, syncOfflineQueue]);

  // Haptic feedback helper
  const triggerHaptic = (duration = 10) => {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(duration);
      } catch {
        // Ignore if unsupported
      }
    }
  };

  // Live calculation of remaining score preview
  const enteredNum = inputScore === '' ? null : parseInt(inputScore, 10);
  const previewCalculation = useMemo(() => {
    if (enteredNum === null || isNaN(enteredNum)) return null;
    return validateDartThrow(activeScore, enteredNum);
  }, [activeScore, enteredNum]);

  // Checkout hints
  const p1Checkout = getCheckoutGuide(match.player1_score);
  const p2Checkout = getCheckoutGuide(match.player2_score);

  // Keypad Handlers
  const handleDigitPress = (digit: string) => {
    triggerHaptic(10);
    setErrorMessage(null);
    setInputScore(appendScoreDigit(inputScore, digit));
  };

  const handleClear = () => {
    triggerHaptic(12);
    setInputScore('');
    setErrorMessage(null);
  };

  const handleBackspace = () => {
    triggerHaptic(8);
    setInputScore((prev) => prev.slice(0, -1));
    setErrorMessage(null);
  };

  const handleQuickScore = (val: number) => {
    triggerHaptic(12);
    setErrorMessage(null);
    setInputScore(val.toString());
  };

  // Start match handler for calling matches
  const handleStartMatch = async () => {
    if (match.status !== 'calling' || isStartingMatch) return;
    setIsStartingMatch(true);
    setErrorMessage(null);
    triggerHaptic(20);

    const previousMatch = match;
    setMatch((prev) => ({ ...prev, status: 'in_progress' }));

    try {
      const res = await startMatchAction(match.id);
      if (!res.success) {
        setMatch(previousMatch);
        setErrorMessage(res.error || 'Failed to start match.');
        triggerHaptic(50);
      }
    } catch {
      setMatch(previousMatch);
      setErrorMessage('Failed to start match.');
      triggerHaptic(50);
    } finally {
      setIsStartingMatch(false);
    }
  };

  // Submit Score Handler
  const handleSubmitScore = async () => {
    if (inputScore === '' || enteredNum === null || isSubmitting) return;

    if (enteredNum < 0 || enteredNum > 180) {
      setErrorMessage('Score must be between 0 and 180.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    triggerHaptic(15);

    const targetPlayerId = activePlayerId!;
    const scoreVal = enteredNum;
    const previousMatch = match;
    const previousThrows = throws;
    const previousInputScore = inputScore;

    // Immediately clear input for instant tactile response
    setInputScore('');

    // Compute validation
    const validation = validateDartThrow(activeScore, scoreVal, false);
    const opponentId = isP1Active ? match.player2_id : match.player1_id;

    // Compute round number for current leg
    const currentLegThrows = throws.filter((th) => th.leg_number === match.current_leg);
    const roundNumber = Math.floor(currentLegThrows.length / 2) + 1;

    // Construct optimistic throw row
    const tempThrowId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticThrow: ThrowRow = {
      id: tempThrowId,
      match_id: match.id,
      player_id: targetPlayerId,
      leg_number: match.current_leg,
      round_number: roundNumber,
      score_before: activeScore,
      points_scored: validation.isBust ? 0 : scoreVal,
      score_after: validation.isBust ? activeScore : validation.scoreAfter,
      is_bust: validation.isBust,
      created_at: new Date().toISOString(),
    };

    // Construct optimistic match row
    let optimisticMatch: MatchRow = {
      ...match,
      status: match.status === 'calling' ? 'in_progress' : match.status,
    };
    if (validation.isValid) {
      if (validation.isBust) {
        optimisticMatch = {
          ...optimisticMatch,
          current_turn_player_id: opponentId,
        };
        triggerHaptic(40);
        setBustAlert({
          restoredScore: activeScore,
          playerNickname: activePlayer?.nickname || 'Player',
        });
        setTimeout(() => setBustAlert(null), 2500);
      } else if (validation.isWinningCheckout) {
        const p1LegsWon = isP1Active ? match.player1_legs_won + 1 : match.player1_legs_won;
        const p2LegsWon = !isP1Active ? match.player2_legs_won + 1 : match.player2_legs_won;
        const winnerLegs = isP1Active ? p1LegsWon : p2LegsWon;

        if (winnerLegs >= legsToWin) {
          optimisticMatch = {
            ...optimisticMatch,
            player1_legs_won: p1LegsWon,
            player2_legs_won: p2LegsWon,
            player1_score: isP1Active ? 0 : match.player1_score,
            player2_score: !isP1Active ? 0 : match.player2_score,
            status: 'completed',
            winner_id: targetPlayerId,
          };
          triggerHaptic(60);
          setMatchWonData({
            winnerName: activePlayer?.nickname || 'Champion',
            winnerId: targetPlayerId,
            p1Legs: p1LegsWon,
            p2Legs: p2LegsWon,
          });
        } else {
          const nextLeg = match.current_leg + 1;
          const startingScore = getStartingScore(match.game_mode || tournament.game_mode || '501');
          const nextTurnPlayerId = nextLeg % 2 === 1 ? match.player1_id : match.player2_id;
          optimisticMatch = {
            ...optimisticMatch,
            player1_legs_won: p1LegsWon,
            player2_legs_won: p2LegsWon,
            current_leg: nextLeg,
            player1_score: startingScore,
            player2_score: startingScore,
            current_turn_player_id: nextTurnPlayerId,
          };
          triggerHaptic(30);
          setLegWonData({
            winnerName: activePlayer?.nickname || 'Player',
            legNumber: match.current_leg,
            checkoutScore: scoreVal,
          });
        }
      } else {
        optimisticMatch = {
          ...optimisticMatch,
          player1_score: isP1Active ? validation.scoreAfter : match.player1_score,
          player2_score: !isP1Active ? validation.scoreAfter : match.player2_score,
          current_turn_player_id: opponentId,
        };
      }
    }

    // Apply optimistic updates immediately to match, throws, and stats!
    setMatch(optimisticMatch);
    setThrows((prev) => [optimisticThrow, ...prev]);

    if (isOffline) {
      const offlineItem: OfflineThrow = {
        id: tempThrowId,
        matchId: match.id,
        playerId: targetPlayerId,
        score: scoreVal,
        isDoubleCheckout: false,
        timestamp: Date.now(),
      };
      const updatedQueue = enqueueOfflineThrow(offlineItem);
      setOfflineQueue(updatedQueue);
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await recordThrowAction(match.id, targetPlayerId, scoreVal, false);

      if (res.error) {
        // Revert immediately on domain rejection!
        setMatch(previousMatch);
        setThrows(previousThrows);
        setInputScore(previousInputScore);
        setBustAlert(null);
        setLegWonData(null);
        setMatchWonData(null);
        setErrorMessage(res.error);
        triggerHaptic(50);
      } else {
        // Authoritative server state reconciliation
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.newThrow) {
          setThrows((prev) => [
            res.newThrow!,
            ...prev.filter((th) => th.id !== tempThrowId && th.id !== res.newThrow!.id),
          ]);
        }
        if (res.bust) {
          setBustAlert({
            restoredScore: res.restoredScore ?? activeScore,
            playerNickname: activePlayer?.nickname || 'Player',
          });
          setTimeout(() => setBustAlert(null), 2500);
        } else if (res.matchWon) {
          setMatchWonData({
            winnerName: activePlayer?.nickname || 'Champion',
            winnerId: targetPlayerId,
            p1Legs: res.player1LegsWon ?? optimisticMatch.player1_legs_won,
            p2Legs: res.player2LegsWon ?? optimisticMatch.player2_legs_won,
          });
        } else if (res.legWon) {
          setLegWonData({
            winnerName: activePlayer?.nickname || 'Player',
            legNumber: previousMatch.current_leg,
            checkoutScore: scoreVal,
          });
        }
      }
    } catch {
      // Network drop during request: buffer throw locally instead of reverting score!
      const offlineItem: OfflineThrow = {
        id: tempThrowId,
        matchId: match.id,
        playerId: targetPlayerId,
        score: scoreVal,
        isDoubleCheckout: false,
        timestamp: Date.now(),
      };
      const updatedQueue = enqueueOfflineThrow(offlineItem);
      setOfflineQueue(updatedQueue);
      setIsOffline(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Manual Bust Handler
  const handleManualBust = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    triggerHaptic(30);

    const targetPlayerId = activePlayerId!;
    const opponentId = isP1Active ? match.player2_id : match.player1_id;
    const previousMatch = match;
    const previousThrows = throws;
    const previousInputScore = inputScore;
    setInputScore('');

    const currentLegThrows = throws.filter((th) => th.leg_number === match.current_leg);
    const roundNumber = Math.floor(currentLegThrows.length / 2) + 1;

    const tempThrowId = `temp-bust-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticThrow: ThrowRow = {
      id: tempThrowId,
      match_id: match.id,
      player_id: targetPlayerId,
      leg_number: match.current_leg,
      round_number: roundNumber,
      score_before: activeScore,
      points_scored: 0,
      score_after: activeScore,
      is_bust: true,
      created_at: new Date().toISOString(),
    };

    // Optimistically switch turn and insert throw immediately
    setMatch((prev) => ({
      ...prev,
      status: prev.status === 'calling' ? 'in_progress' : prev.status,
      current_turn_player_id: opponentId,
    }));
    setThrows((prev) => [optimisticThrow, ...prev]);

    setBustAlert({
      restoredScore: activeScore,
      playerNickname: activePlayer?.nickname || 'Player',
    });
    setTimeout(() => setBustAlert(null), 2500);

    if (isOffline) {
      const offlineItem: OfflineThrow = {
        id: tempThrowId,
        matchId: match.id,
        playerId: targetPlayerId,
        score: 0,
        isDoubleCheckout: false,
        timestamp: Date.now(),
      };
      const updatedQueue = enqueueOfflineThrow(offlineItem);
      setOfflineQueue(updatedQueue);
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await recordThrowAction(match.id, targetPlayerId, 0, true);
      if (res.error) {
        setMatch(previousMatch);
        setThrows(previousThrows);
        setInputScore(previousInputScore);
        setBustAlert(null);
        setErrorMessage(res.error);
        triggerHaptic(50);
      } else {
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.newThrow) {
          setThrows((prev) => [
            res.newThrow!,
            ...prev.filter((th) => th.id !== tempThrowId && th.id !== res.newThrow!.id),
          ]);
        }
      }
    } catch {
      // Network drop during bust request: buffer locally
      const offlineItem: OfflineThrow = {
        id: tempThrowId,
        matchId: match.id,
        playerId: targetPlayerId,
        score: 0,
        isDoubleCheckout: false,
        timestamp: Date.now(),
      };
      const updatedQueue = enqueueOfflineThrow(offlineItem);
      setOfflineQueue(updatedQueue);
      setIsOffline(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Undo Handler
  const handleUndo = async () => {
    if (isUndoing || throws.length === 0) return;
    setIsUndoing(true);
    setErrorMessage(null);
    triggerHaptic(20);

    // If there are unsynced throws in the offline queue, dequeue the latest one locally
    if (offlineQueue.length > 0) {
      const lastItem = offlineQueue[offlineQueue.length - 1];
      const updated = dequeueOfflineThrow(match.id, lastItem.id);
      setOfflineQueue(updated);
      setThrows((prev) => prev.filter((th) => th.id !== lastItem.id));
      setLegWonData(null);
      setMatchWonData(null);
      setBustAlert(null);
      setInputScore('');
      setIsUndoing(false);
      return;
    }

    try {
      const res = await undoLastThrowAction(match.id);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.undoneThrowId) {
          setThrows((prev) => prev.filter((th) => th.id !== res.undoneThrowId));
        }
        setLegWonData(null);
        setMatchWonData(null);
        setBustAlert(null);
        setInputScore('');
      }
    } catch {
      setErrorMessage('Failed to undo last throw.');
    } finally {
      setIsUndoing(false);
    }
  };

  // Finalize Match Handler
  const handleFinalizeMatch = async () => {
    if (!matchWonData || isFinalizing) return;
    setIsFinalizing(true);
    try {
      const res = await finalizeMatchScorerAction(match.id, matchWonData.winnerId);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        if (onMatchFinalized) {
          onMatchFinalized();
        } else {
          startTransition(() => {
            if (returnHref) {
              router.push(returnHref);
            } else if (typeof window !== 'undefined' && window.history.length > 1) {
              router.back();
            } else {
              router.push(
                tournament.public_slug
                  ? `/join/${tournament.public_slug}`
                  : `/dashboard/tournaments/${tournament.id}`
              );
            }
          });
        }
      }
    } catch {
      setErrorMessage('Failed to finalize match.');
    } finally {
      setIsFinalizing(false);
    }
  };

  // Reopen Match Handler (preserves throws and leg scores, returns to in_progress)
  const handleReopenMatch = async () => {
    if (isReopeningMatch || (match.status !== 'completed' && match.status !== 'walkover')) return;
    setIsReopeningMatch(true);
    setErrorMessage(null);
    triggerHaptic(20);

    try {
      const res = await reopenMatchScorerAction(match.id);
      if (res.error) {
        setErrorMessage(res.error);
        triggerHaptic(50);
      } else {
        setMatch((prev) => ({
          ...prev,
          status: 'in_progress',
          winner_id: null,
          ended_at: null,
        }));
        setMatchWonData(null);
        triggerHaptic(20);
      }
    } catch {
      setErrorMessage('Failed to reopen match.');
      triggerHaptic(50);
    } finally {
      setIsReopeningMatch(false);
    }
  };

  const [isResettingMatch, setIsResettingMatch] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);

  const handleResetMatch = async () => {
    if (isResettingMatch) return;
    setIsResettingMatch(true);
    setErrorMessage(null);
    triggerHaptic(20);

    try {
      const res = await resetMatchResultAction(tournament.id, match.id);
      if (res?.error) {
        setErrorMessage(res.error);
        triggerHaptic(50);
      } else {
        clearOfflineQueue(match.id);
        setOfflineQueue([]);
        setThrows([]);
        const startingScore = getStartingScore(match.game_mode || tournament.game_mode || '501');
        setMatch((prev) => ({
          ...prev,
          status: 'pending',
          winner_id: null,
          player1_legs_won: 0,
          player2_legs_won: 0,
          player1_score: startingScore,
          player2_score: startingScore,
          current_leg: 1,
          board_id: null,
          ended_at: null,
        }));
        setMatchWonData(null);
        setLegWonData(null);
        setInputScore('');
        setShowResetDialog(false);
        triggerHaptic(20);
        router.refresh();
      }
    } catch {
      setErrorMessage('Failed to reset match.');
      triggerHaptic(50);
    } finally {
      setIsResettingMatch(false);
    }
  };

  return {
    match, throws, legsToWin, inputScore, isSubmitting, isUndoing, isFinalizing, isStartingMatch, isReopeningMatch, isOffline, errorMessage,
    offlineQueueCount: offlineQueue.length, isSyncingQueue, syncOfflineQueue,
    isResettingMatch, showResetDialog, setShowResetDialog, handleResetMatch,
    bustAlert, legWonData, setLegWonData, matchWonData, showHistory, setShowHistory,
    showStats, setShowStats, p1Stats, p2Stats,
    activePlayerId, isP1Active, activePlayer, activeScore, previewCalculation, enteredNum,
    p1Checkout, p2Checkout, handleDigitPress, handleClear, handleBackspace, handleQuickScore,
    handleSubmitScore, handleManualBust, handleUndo, handleStartMatch, handleFinalizeMatch, handleReopenMatch,
  };
}
