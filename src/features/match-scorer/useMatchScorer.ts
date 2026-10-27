import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { fetchMatchSnapshotClient, subscribeToMatch } from '@/lib/supabase/realtime';
import {
  recordThrowAction,
  undoLastThrowAction,
  editThrowAction,
  finalizeMatchScorerAction,
  reopenMatchScorerAction,
  resetMatchScorerAction,
  startMatchAction,
  setMatchStarterAction,
  resolveLegDrawTiebreakerAction,
  ThrowRow,
} from '@/app/match/actions';
import { appendScoreDigit } from '@/domain/match/keypad';
import { getCheckoutGuide, validateDartThrow } from '@/domain/tournament/checkouts';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import { getDoublesActiveTurn } from '@/domain/match/doubles-rotation';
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
  const [inputScore, setInputScoreState] = useState<string>('');
  // True while the input holds a score restored by undo; the next digit replaces it
  const inputIsRestoredRef = useRef(false);
  const setInputScore: typeof setInputScoreState = (value) => {
    inputIsRestoredRef.current = false;
    setInputScoreState(value);
  };
  const isSubmitting = false;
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

  // Leg Draw Tiebreaker state (when max rounds reached with equal scores)
  const [drawTiebreakerData, setDrawTiebreakerData] = useState<{
    tiedScore: number;
    roundNumber: number;
  } | null>(null);

  const currentMatchIdRef = useRef(initialMatch.id);

  // Synchronize state ONLY when match ID changes (e.g. station gets a completely new match)
  useEffect(() => {
    if (initialMatch.id !== currentMatchIdRef.current) {
      currentMatchIdRef.current = initialMatch.id;
      setMatch(initialMatch);
      setThrows(initialThrows);
      setInputScore('');
      setErrorMessage(null);
      setBustAlert(null);
      setLegWonData(null);
      setDrawTiebreakerData(null);
      setOfflineQueue(loadOfflineQueue(initialMatch.id));

      if (initialMatch.status === 'completed' && initialMatch.winner_id) {
        const winP = initialMatch.winner_id === player1?.id ? player1 : player2;
        setMatchWonData({
          winnerName: winP?.nickname || 'Champion',
          winnerId: initialMatch.winner_id,
          p1Legs: initialMatch.player1_legs_won,
          p2Legs: initialMatch.player2_legs_won,
        });
      } else {
        setMatchWonData(null);
      }
    }
  }, [initialMatch, initialThrows, player1, player2]);
  const [isResolvingTiebreaker, setIsResolvingTiebreaker] = useState(false);
  const [isSettingStarter, setIsSettingStarter] = useState(false);

  const maxTurnsPerLeg = match.max_turns_per_leg ?? tournament.max_turns_per_leg ?? null;
  const currentRoundNumber = useMemo(() => {
    const currentLegThrows = throws.filter((th) => th.leg_number === match.current_leg);
    return Math.floor(currentLegThrows.length / 2) + 1;
  }, [throws, match.current_leg]);

  const showStarterResolver = Boolean(
    tournament.who_starts_resolver &&
    !match.starter_player_id &&
    throws.length === 0 &&
    match.status !== 'completed'
  );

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

  const isDoubles = tournament.team_format === 'doubles';
  const rotationMode = (tournament.doubles_rotation_mode as 'leg_reset' | 'continuous') || 'leg_reset';

  const doublesTurn = useMemo(() => {
    if (!isDoubles) return null;
    const throwsInLeg = throws.filter((th) => th.leg_number === match.current_leg).length;
    const currentActiveTeamId = match.current_turn_player_id || match.player1_id || '';
    const teamThrows = throws.filter((th) => th.player_id === currentActiveTeamId).length;
    const starterTeamId = match.starter_player_id || match.player1_id || '';

    const p1 = {
      player1Name: player1?.team_player1_name || player1?.nickname || 'Player 1A',
      player2Name: player1?.team_player2_name || `${player1?.nickname || 'Player 1'} (Partner)`,
    };
    const p2 = {
      player1Name: player2?.team_player1_name || player2?.nickname || 'Player 2A',
      player2Name: player2?.team_player2_name || `${player2?.nickname || 'Player 2'} (Partner)`,
    };

    return getDoublesActiveTurn({
      team1Id: match.player1_id || '',
      team2Id: match.player2_id || '',
      starterTeamId,
      legNumber: match.current_leg,
      throwsInCurrentLeg: throwsInLeg,
      cumulativeMatchThrows: teamThrows,
      rotationMode,
      pair1: p1,
      pair2: p2,
    });
  }, [isDoubles, match, player1, player2, throws, rotationMode]);

  const activeThrowerName = doublesTurn ? doublesTurn.activePlayerName : activePlayer?.nickname || 'Player';
  const activeThrowerSlot: 1 | 2 = doublesTurn ? doublesTurn.activeSlot : ((match.current_thrower_slot as 1 | 2) ?? 1);

  const hasConnectedRef = useRef(false);
  const resyncFromServer = async () => {
    // Never clobber optimistic, not-yet-synced throws.
    if (loadOfflineQueue(match.id).length > 0) return;
    const snapshot = await fetchMatchSnapshotClient(match.id);
    if (snapshot.match) setMatch(snapshot.match);
    if (snapshot.throws) setThrows(snapshot.throws as unknown as ThrowRow[]);
  };

  useEffect(() => {
    return subscribeToMatch(match.id, {
      onMatchUpdate: (updated) => {
        // If we have unsynced optimistic throws in the offline queue, don't let an older server score overwrite our optimistic UI
        const currentQueue = loadOfflineQueue(match.id);
        if (currentQueue.length > 0 && updated.status !== 'completed' && updated.status !== 'walkover') {
          return;
        }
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
      onThrowUpdated: (updated) =>
        setThrows((prev) => prev.map((th) => (th.id === updated.id ? updated : th))),
      onThrowDeleted: (id) => setThrows((prev) => prev.filter((th) => th.id !== id)),
      onConnectionChange: (connected) => {
        if (!connected) return;
        if (hasConnectedRef.current) void resyncFromServer();
        hasConnectedRef.current = true;
      },
    });
  }, [match.id, player1, player2]);

  // Reconcile with the server after realtime gaps (reconnect, tab wake-up, network back).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void resyncFromServer();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [match.id]);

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

  const isSyncingRef = useRef(false);

  // Flush queue in background sequentially
  const syncOfflineQueue = useCallback(async () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setIsSyncingQueue(true);

    try {
      while (true) {
        const currentQueue = loadOfflineQueue(match.id);
        if (currentQueue.length === 0) break;
        const item = currentQueue[0];

        try {
          const isManualBust = item.isManualBust ?? (item.score === 0 && item.isDoubleCheckout);
          const res = await recordThrowAction(item.matchId, item.playerId, item.score, isManualBust);

          if (res.error) {
            triggerHaptic(40);
            setErrorMessage(res.error);
            dequeueOfflineThrow(match.id, item.id);
            setOfflineQueue(loadOfflineQueue(match.id));
            setThrows((prev) => prev.filter((th) => th.id !== item.id));
            if (res.updatedMatch) {
              setMatch(res.updatedMatch);
              if (res.updatedMatch.status !== 'completed') {
                setMatchWonData(null);
              }
            }
            break;
          }

          if (res.legDraw) {
            setDrawTiebreakerData({
              tiedScore: res.tiedScore ?? 0,
              roundNumber: res.roundNumber ?? 1,
            });
          }

          // Dequeue the synced throw
          const remaining = dequeueOfflineThrow(match.id, item.id);
          setOfflineQueue(remaining);

          // Reconcile throw id with authoritative database record
          if (res.newThrow) {
            setThrows((prev) => [
              res.newThrow!,
              ...prev.filter((th) => th.id !== item.id && th.id !== res.newThrow!.id),
            ]);
          }

          // Only reconcile match state when the queue is completely empty
          // (otherwise, subsequent optimistic throws in the queue are ahead of the server)
          if (remaining.length === 0 && res.updatedMatch) {
            setMatch(res.updatedMatch);
          }

          setIsOffline(false);
        } catch {
          // Network failure during request: retain items in queue and pause
          setIsOffline(true);
          break;
        }
      }
    } finally {
      isSyncingRef.current = false;
      setIsSyncingQueue(false);
    }
  }, [match.id]);

  useEffect(() => {
    if (offlineQueue.length > 0 && !isSyncingQueue) {
      syncOfflineQueue();
    }
  }, [offlineQueue.length, isSyncingQueue, syncOfflineQueue]);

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
    const base = inputIsRestoredRef.current ? '' : inputScore;
    setInputScore(appendScoreDigit(base, digit));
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
    if (inputScore === '' || enteredNum === null) return;

    if (enteredNum < 0 || enteredNum > 180) {
      setErrorMessage('Score must be between 0 and 180.');
      return;
    }

    setErrorMessage(null);
    triggerHaptic(15);

    const targetPlayerId = activePlayerId!;
    const scoreVal = enteredNum;

    // Immediately clear input for instant tactile response
    setInputScore('');

    // Compute validation
    const validation = validateDartThrow(activeScore, scoreVal, false);
    if (!validation.isValid) {
      triggerHaptic(50);
      setErrorMessage(validation.reason || 'Invalid score.');
      return;
    }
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
      thrower_slot: match.current_thrower_slot ?? 1,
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
          const starterId = match.starter_player_id || match.player1_id;
          const otherId = starterId === match.player1_id ? match.player2_id : match.player1_id;
          const nextTurnPlayerId = nextLeg % 2 === 1 ? starterId : otherId;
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
        const isMaxTurnsReached = Boolean(
          maxTurnsPerLeg && (currentLegThrows.length + 1) >= maxTurnsPerLeg * 2
        );
        if (isMaxTurnsReached) {
          const currentFinalScore = validation.scoreAfter;
          const opponentScore = isP1Active ? match.player2_score : match.player1_score;

          if (currentFinalScore === opponentScore) {
            triggerHaptic(40);
            setDrawTiebreakerData({
              tiedScore: currentFinalScore,
              roundNumber: Math.floor(currentLegThrows.length / 2) + 1,
            });
            optimisticMatch = {
              ...optimisticMatch,
              player1_score: isP1Active ? currentFinalScore : match.player1_score,
              player2_score: !isP1Active ? currentFinalScore : match.player2_score,
              current_turn_player_id: opponentId,
            };
          } else {
            const legWinnerId = currentFinalScore < opponentScore ? targetPlayerId : opponentId!;
            const isWinnerP1 = legWinnerId === match.player1_id;
            const p1LegsWon = isWinnerP1 ? match.player1_legs_won + 1 : match.player1_legs_won;
            const p2LegsWon = !isWinnerP1 ? match.player2_legs_won + 1 : match.player2_legs_won;
            const winnerLegs = isWinnerP1 ? p1LegsWon : p2LegsWon;
            const winnerPlayer = legWinnerId === player1?.id ? player1 : player2;

            if (winnerLegs >= legsToWin) {
              optimisticMatch = {
                ...optimisticMatch,
                player1_legs_won: p1LegsWon,
                player2_legs_won: p2LegsWon,
                status: 'completed',
                winner_id: legWinnerId,
              };
              triggerHaptic(60);
              setMatchWonData({
                winnerName: winnerPlayer?.nickname || 'Champion',
                winnerId: legWinnerId,
                p1Legs: p1LegsWon,
                p2Legs: p2LegsWon,
              });
            } else {
              const nextLeg = match.current_leg + 1;
              const startingScore = getStartingScore(match.game_mode || tournament.game_mode || '501');
              const starterId = match.starter_player_id || match.player1_id;
              const otherId = starterId === match.player1_id ? match.player2_id : match.player1_id;
              const nextTurnPlayerId = nextLeg % 2 === 1 ? starterId : otherId;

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
                winnerName: winnerPlayer?.nickname || 'Player',
                legNumber: match.current_leg,
                checkoutScore: 0,
              });
            }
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
    }

    // Apply optimistic updates immediately to match, throws, and stats!
    setMatch(optimisticMatch);
    setThrows((prev) => [optimisticThrow, ...prev]);

    // Enqueue throw right away into persistent queue for background sync
    const queueItem: OfflineThrow = {
      id: tempThrowId,
      matchId: match.id,
      playerId: targetPlayerId,
      score: scoreVal,
      isDoubleCheckout: false,
      isManualBust: false,
      timestamp: Date.now(),
    };
    const updatedQueue = enqueueOfflineThrow(queueItem);
    setOfflineQueue(updatedQueue);
  };

  // Manual Bust Handler
  const handleManualBust = async () => {
    setErrorMessage(null);
    triggerHaptic(30);

    const targetPlayerId = activePlayerId!;
    const opponentId = isP1Active ? match.player2_id : match.player1_id;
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
      thrower_slot: match.current_thrower_slot ?? 1,
      created_at: new Date().toISOString(),
    };

    const isMaxTurnsReached = Boolean(
      maxTurnsPerLeg && (currentLegThrows.length + 1) >= maxTurnsPerLeg * 2
    );

    if (isMaxTurnsReached) {
      const currentFinalScore = activeScore;
      const opponentScore = isP1Active ? match.player2_score : match.player1_score;

      if (currentFinalScore === opponentScore) {
        triggerHaptic(40);
        setDrawTiebreakerData({
          tiedScore: currentFinalScore,
          roundNumber,
        });
        setMatch((prev) => ({
          ...prev,
          status: prev.status === 'calling' ? 'in_progress' : prev.status,
          current_turn_player_id: opponentId,
        }));
      } else {
        const legWinnerId = currentFinalScore < opponentScore ? targetPlayerId : opponentId!;
        const isWinnerP1 = legWinnerId === match.player1_id;
        const p1LegsWon = isWinnerP1 ? match.player1_legs_won + 1 : match.player1_legs_won;
        const p2LegsWon = !isWinnerP1 ? match.player2_legs_won + 1 : match.player2_legs_won;
        const winnerLegs = isWinnerP1 ? p1LegsWon : p2LegsWon;
        const winnerPlayer = legWinnerId === player1?.id ? player1 : player2;

        if (winnerLegs >= legsToWin) {
          setMatch((prev) => ({
            ...prev,
            player1_legs_won: p1LegsWon,
            player2_legs_won: p2LegsWon,
            status: 'completed',
            winner_id: legWinnerId,
          }));
          triggerHaptic(60);
          setMatchWonData({
            winnerName: winnerPlayer?.nickname || 'Champion',
            winnerId: legWinnerId,
            p1Legs: p1LegsWon,
            p2Legs: p2LegsWon,
          });
        } else {
          const nextLeg = match.current_leg + 1;
          const startingScore = getStartingScore(match.game_mode || tournament.game_mode || '501');
          const starterId = match.starter_player_id || match.player1_id;
          const otherId = starterId === match.player1_id ? match.player2_id : match.player1_id;
          const nextTurnPlayerId = nextLeg % 2 === 1 ? starterId : otherId;

          setMatch((prev) => ({
            ...prev,
            player1_legs_won: p1LegsWon,
            player2_legs_won: p2LegsWon,
            current_leg: nextLeg,
            player1_score: startingScore,
            player2_score: startingScore,
            current_turn_player_id: nextTurnPlayerId,
          }));
          triggerHaptic(30);
          setLegWonData({
            winnerName: winnerPlayer?.nickname || 'Player',
            legNumber: match.current_leg,
            checkoutScore: 0,
          });
        }
      }
    } else {
      // Optimistically switch turn and insert throw immediately
      setMatch((prev) => ({
        ...prev,
        status: prev.status === 'calling' ? 'in_progress' : prev.status,
        current_turn_player_id: opponentId,
      }));
    }
    setThrows((prev) => [optimisticThrow, ...prev]);

    setBustAlert({
      restoredScore: activeScore,
      playerNickname: activePlayer?.nickname || 'Player',
    });
    setTimeout(() => setBustAlert(null), 2500);

    // Enqueue bust right away into persistent queue for background sync
    const queueItem: OfflineThrow = {
      id: tempThrowId,
      matchId: match.id,
      playerId: targetPlayerId,
      score: 0,
      isDoubleCheckout: false,
      isManualBust: true,
      timestamp: Date.now(),
    };
    const updatedQueue = enqueueOfflineThrow(queueItem);
    setOfflineQueue(updatedQueue);
  };

  // Undo Handler
  const handleUndo = async (restoreToInput?: boolean | unknown) => {
    if (isUndoing || throws.length === 0) return;
    const applyRestoredInput = (value: string) => {
      setInputScore(value);
      inputIsRestoredRef.current = value !== '';
    };
    const restoreFor = (id: string | undefined) => {
      const undone = id ? throws.find((th) => th.id === id) : undefined;
      return restoreToInput === true && undone && !undone.is_bust && undone.points_scored > 0
        ? String(undone.points_scored)
        : '';
    };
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
      setDrawTiebreakerData(null);
      setBustAlert(null);
      applyRestoredInput(restoreFor(lastItem.id));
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
        setDrawTiebreakerData(null);
        setBustAlert(null);
        applyRestoredInput(restoreFor(res.undoneThrowId));
      }
    } catch {
      setErrorMessage('Failed to undo last throw.');
    } finally {
      setIsUndoing(false);
    }
  };

  // Edit a recorded throw in the live leg; returns true when the edit was applied
  const handleEditThrow = async (throwId: string, points: number): Promise<boolean> => {
    if (isOffline || offlineQueue.length > 0) {
      setErrorMessage('Reconnect and sync pending throws before editing.');
      return false;
    }
    setErrorMessage(null);
    try {
      const res = await editThrowAction(match.id, throwId, points);
      if (res.error || !res.throws) {
        setErrorMessage(res.error || 'Failed to edit throw.');
        triggerHaptic(50);
        return false;
      }
      if (res.updatedMatch) setMatch(res.updatedMatch);
      setThrows(res.throws);
      return true;
    } catch {
      setErrorMessage('Failed to edit throw.');
      return false;
    }
  };

  // Finalize Match Handler
  const handleFinalizeMatch = async () => {
    if (!matchWonData || isFinalizing) return;
    setIsFinalizing(true);
    try {
      if (match.status !== 'completed' && match.status !== 'walkover') {
        const res = await finalizeMatchScorerAction(match.id, matchWonData.winnerId);
        if (res.error) {
          setErrorMessage(res.error);
          return;
        }
      }
      setMatchWonData(null);
      setLegWonData(null);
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
      const res = await reopenMatchScorerAction(match.id, scorerAuthToken);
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

  const scorerAuthToken = tournament.password
    ? createTournamentAuthToken(tournament.id, tournament.password)
    : undefined;

  const handleResetMatch = async () => {
    if (isResettingMatch) return;
    setIsResettingMatch(true);
    setErrorMessage(null);
    triggerHaptic(20);

    try {
      const res = await resetMatchScorerAction(match.id, scorerAuthToken);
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

  // Starter Selection Handler (Bull-off / Cork)
  const handleSetStarter = async (starterPlayerId: string) => {
    if (isSettingStarter) return;
    setIsSettingStarter(true);
    triggerHaptic(20);

    const prevStarter = match.starter_player_id;
    const prevTurn = match.current_turn_player_id;
    const prevStatus = match.status;

    setMatch((prev) => ({
      ...prev,
      starter_player_id: starterPlayerId,
      current_turn_player_id: starterPlayerId,
      status: prev.status === 'calling' ? 'in_progress' : prev.status,
    }));

    try {
      const res = await setMatchStarterAction(match.id, starterPlayerId);
      if (!res.success) {
        setMatch((prev) => ({
          ...prev,
          starter_player_id: prevStarter,
          current_turn_player_id: prevTurn,
          status: prevStatus,
        }));
        setErrorMessage(res.error || 'Failed to set match starter.');
        triggerHaptic(50);
      }
    } catch {
      setMatch((prev) => ({
        ...prev,
        starter_player_id: prevStarter,
        current_turn_player_id: prevTurn,
        status: prevStatus,
      }));
      setErrorMessage('Failed to set match starter.');
      triggerHaptic(50);
    } finally {
      setIsSettingStarter(false);
    }
  };

  // Leg Draw Tiebreaker Resolution Handler (Single Dart Closer to Center)
  const handleResolveDraw = async (winnerPlayerId: string) => {
    if (isResolvingTiebreaker) return;
    setIsResolvingTiebreaker(true);
    triggerHaptic(30);

    const winner = winnerPlayerId === player1?.id ? player1 : player2;

    try {
      const res = await resolveLegDrawTiebreakerAction(match.id, winnerPlayerId);
      if (!res.success) {
        setErrorMessage(res.error || 'Failed to resolve tiebreaker.');
        triggerHaptic(50);
      } else {
        setDrawTiebreakerData(null);
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.matchWon) {
          triggerHaptic(60);
          setMatchWonData({
            winnerName: winner?.nickname || 'Champion',
            winnerId: winnerPlayerId,
            p1Legs: res.updatedMatch?.player1_legs_won ?? match.player1_legs_won,
            p2Legs: res.updatedMatch?.player2_legs_won ?? match.player2_legs_won,
          });
        } else {
          triggerHaptic(30);
          setLegWonData({
            winnerName: winner?.nickname || 'Player',
            legNumber: match.current_leg,
            checkoutScore: drawTiebreakerData?.tiedScore ?? 0,
          });
        }
      }
    } catch {
      setErrorMessage('Failed to resolve tiebreaker.');
      triggerHaptic(50);
    } finally {
      setIsResolvingTiebreaker(false);
    }
  };

  return {
    match, throws, legsToWin, inputScore, isSubmitting, isUndoing, isFinalizing, isStartingMatch, isReopeningMatch, isOffline, errorMessage,
    offlineQueueCount: offlineQueue.length, isSyncingQueue, syncOfflineQueue,
    isResettingMatch, showResetDialog, setShowResetDialog, handleResetMatch,
    bustAlert, legWonData, setLegWonData, matchWonData, showHistory, setShowHistory,
    showStats, setShowStats, p1Stats, p2Stats,
    isDoubles, doublesTurn, activeThrowerName, activeThrowerSlot,
    p1AStats: matchStats.player1A, p1BStats: matchStats.player1B,
    p2AStats: matchStats.player2A, p2BStats: matchStats.player2B,
    activePlayerId, isP1Active, activePlayer, activeScore, previewCalculation, enteredNum,
    p1Checkout, p2Checkout, handleDigitPress, handleClear, handleBackspace, handleQuickScore,
    handleSubmitScore, handleManualBust, handleUndo, handleEditThrow, handleStartMatch, handleFinalizeMatch, handleReopenMatch,
    maxTurnsPerLeg, currentRoundNumber, showStarterResolver, isSettingStarter, handleSetStarter,
    drawTiebreakerData, isResolvingTiebreaker, handleResolveDraw,
  };
}
