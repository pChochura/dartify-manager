import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { subscribeToMatch } from '@/lib/supabase/realtime';
import {
  recordThrowAction,
  undoLastThrowAction,
  finalizeMatchScorerAction,
  ThrowRow,
} from '@/app/match/actions';
import { appendScoreDigit } from '@/domain/match/keypad';
import { getCheckoutGuide, validateDartThrow } from '@/domain/tournament/checkouts';
import {
  calculateMatchLiveStats,
  type PlayerLiveStats,
} from '@/domain/match/stats';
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
      onThrowInserted: (newThrow) => setThrows((prev) => [newThrow, ...prev.filter((th) => th.id !== newThrow.id)]),
      onThrowDeleted: (id) => setThrows((prev) => prev.filter((th) => th.id !== id)),
    });
  }, [match.id, player1, player2]);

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
    setInputScore('');

    // Optimistic immediate UI update
    const validation = validateDartThrow(activeScore, scoreVal, false);
    const opponentId = isP1Active ? match.player2_id : match.player1_id;

    if (validation.isValid) {
      if (validation.isBust) {
        setMatch((prev) => ({
          ...prev,
          current_turn_player_id: opponentId,
        }));
      } else if (!validation.isWinningCheckout) {
        setMatch((prev) => ({
          ...prev,
          player1_score: isP1Active ? validation.scoreAfter : prev.player1_score,
          player2_score: !isP1Active ? validation.scoreAfter : prev.player2_score,
          current_turn_player_id: opponentId,
        }));
      }
    }

    try {
      const res = await recordThrowAction(match.id, targetPlayerId, scoreVal, false);

      if (res.error) {
        setErrorMessage(res.error);
        router.refresh();
      } else {
        // Authoritative server state update
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.newThrow) {
          setThrows((prev) => [res.newThrow!, ...prev.filter((th) => th.id !== res.newThrow!.id)]);
        }

        if (res.bust) {
          triggerHaptic(40);
          setBustAlert({
            restoredScore: res.restoredScore ?? activeScore,
            playerNickname: activePlayer?.nickname || 'Player',
          });
          setTimeout(() => setBustAlert(null), 2500);
        } else if (res.matchWon) {
          triggerHaptic(60);
          setMatchWonData({
            winnerName: activePlayer?.nickname || 'Champion',
            winnerId: targetPlayerId,
            p1Legs: res.player1LegsWon ?? match.player1_legs_won,
            p2Legs: res.player2LegsWon ?? match.player2_legs_won,
          });
        } else if (res.legWon) {
          triggerHaptic(30);
          setLegWonData({
            winnerName: activePlayer?.nickname || 'Player',
            legNumber: match.current_leg,
            checkoutScore: scoreVal,
          });
        }
      }
    } catch {
      setErrorMessage('Failed to record score. Please try again.');
      router.refresh();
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
    setInputScore('');

    // Optimistic turn switch
    setMatch((prev) => ({
      ...prev,
      current_turn_player_id: opponentId,
    }));

    try {
      const res = await recordThrowAction(match.id, targetPlayerId, 0, true);
      if (res.error) {
        setErrorMessage(res.error);
        router.refresh();
      } else {
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.newThrow) {
          setThrows((prev) => [res.newThrow!, ...prev.filter((th) => th.id !== res.newThrow!.id)]);
        }
        setBustAlert({
          restoredScore: activeScore,
          playerNickname: activePlayer?.nickname || 'Player',
        });
        setTimeout(() => setBustAlert(null), 2500);
      }
    } catch {
      setErrorMessage('Failed to record bust.');
      router.refresh();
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
            router.push(returnHref || `/dashboard/tournaments/${tournament.id}`);
          });
        }
      }
    } catch {
      setErrorMessage('Failed to finalize match.');
    } finally {
      setIsFinalizing(false);
    }
  };

  return {
    match, throws, legsToWin, inputScore, isSubmitting, isUndoing, isFinalizing, errorMessage,
    bustAlert, legWonData, setLegWonData, matchWonData, showHistory, setShowHistory,
    showStats, setShowStats, p1Stats, p2Stats,
    activePlayerId, isP1Active, activePlayer, activeScore, previewCalculation, enteredNum,
    p1Checkout, p2Checkout, handleDigitPress, handleClear, handleBackspace, handleQuickScore,
    handleSubmitScore, handleManualBust, handleUndo, handleFinalizeMatch,
  };
}
