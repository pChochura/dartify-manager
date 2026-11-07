'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  advanceMatchWinnerAction,
  reassignMatchBoardAction,
  reassignMatchRefereeAction,
  resetMatchResultAction,
  reopenMatchResultAction,
  walkoverMatchAction,
  updateMatchLegsAction,
} from '@/app/dashboard/tournaments/actions';
import {
  applyLegChange,
  initialSettlement,
  isMatchSettled,
  setQuickWinner,
  type MatchSide,
  type SettlementMode,
  type SettlementState,
} from '@/domain/tournament/manage-match';
import type { MatchRow } from '@/types/rows';

interface Options {
  tournamentId: string;
  match: MatchRow | null;
  legsToWin: number;
  onClose: () => void;
  onMatchUpdated?: (updated: MatchRow) => void;
}

type ActionResult = { error?: string } | undefined | void;

/** State and server interactions for the organizer's match management dialog. */
export function useManageMatch({ tournamentId, match, legsToWin, onClose, onMatchUpdated }: Options) {
  const t = useTranslations('Tournament.manageMatchModal');
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [selectedRefereeId, setSelectedRefereeId] = useState<string | null>(match?.referee_id ?? null);
  const [isSavingBoard, setIsSavingBoard] = useState(false);
  const [boardSavedSuccess, setBoardSavedSuccess] = useState(false);
  const [currentLegsToWin, setCurrentLegsToWin] = useState(match?.legs_to_win ?? legsToWin);
  const [applyToAllPending, setApplyToAllPending] = useState(false);
  const [isSavingLegs, setIsSavingLegs] = useState(false);
  const [legsSavedSuccess, setLegsSavedSuccess] = useState(false);
  const [settlement, setSettlement] = useState<SettlementState>({ mode: 'score', p1Legs: 0, p2Legs: 0, winnerId: null });
  const [isSubmittingResult, setIsSubmittingResult] = useState(false);
  const [isResettingMatch, setIsResettingMatch] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!match) return;
    setSelectedBoardId(match.board_id || '');
    setSelectedRefereeId(match.referee_id ?? null);
    setSettlement(initialSettlement(match));
    setCurrentLegsToWin(match.legs_to_win ?? legsToWin);
    setApplyToAllPending(false);
    setActionError(null);
    setBoardSavedSuccess(false);
    setLegsSavedSuccess(false);
  }, [match, legsToWin]);

  /** Runs a server action, surfacing its error or the fallback message. */
  const run = async (
    action: () => Promise<ActionResult>,
    fallbackError: string,
    setBusy: (busy: boolean) => void,
    onSuccess: () => void
  ) => {
    setBusy(true);
    setActionError(null);
    try {
      const res = await action();
      if (res?.error) setActionError(res.error);
      else onSuccess();
    } catch {
      setActionError(fallbackError);
    } finally {
      setBusy(false);
    }
  };

  const selectBoard = (boardId: string) => {
    setSelectedBoardId(boardId);
    setBoardSavedSuccess(false);
  };

  const selectReferee = (refereeId: string | null) => {
    setSelectedRefereeId(refereeId);
  };

  const saveBoard = async () => {
    if (!match) return;
    setBoardSavedSuccess(false);
    const newBoardId = selectedBoardId || null;
    await run(
      () => reassignMatchBoardAction(tournamentId, match.id, newBoardId),
      t('updateBoardError'),
      setIsSavingBoard,
      () => {
        setBoardSavedSuccess(true);
        onMatchUpdated?.({ ...match, board_id: newBoardId });
      }
    );
  };

  const saveLegs = async () => {
    if (!match) return;
    setLegsSavedSuccess(false);
    await run(
      () => updateMatchLegsAction(tournamentId, match.id, currentLegsToWin, applyToAllPending),
      t('updateFormatError'),
      setIsSavingLegs,
      () => {
        setLegsSavedSuccess(true);
        onMatchUpdated?.({ ...match, legs_to_win: currentLegsToWin });
      }
    );
  };

  const setMode = (mode: SettlementMode) => {
    setSettlement((s) => ({ ...s, mode }));
  };

  const setLegs = (side: MatchSide, legs: number) => {
    if (!match) return;
    setSettlement((s) => applyLegChange(s, side, legs, match, currentLegsToWin));
  };

  const handleSetQuickWinner = (side: MatchSide) => {
    if (!match) return;
    setSettlement((s) => setQuickWinner(s, side, match, currentLegsToWin));
  };

  const setWinner = (winnerId: string | null) => setSettlement((s) => ({ ...s, winnerId }));

  const confirmWinner = async () => {
    if (!match) return;
    if (!settlement.winnerId) {
      setActionError(t('selectWinnerError'));
      return;
    }
    const winnerId = settlement.winnerId;
    await run(
      () =>
        advanceMatchWinnerAction(tournamentId, match.id, winnerId, {
          player1LegsWon: settlement.p1Legs,
          player2LegsWon: settlement.p2Legs,
        }),
      t('recordResultError'),
      setIsSubmittingResult,
      () => {
        onMatchUpdated?.({
          ...match,
          winner_id: winnerId,
          status: 'completed',
          player1_legs_won: settlement.p1Legs,
          player2_legs_won: settlement.p2Legs,
        });
        onClose();
      }
    );
  };

  const awardWalkover = async (winnerId: string) => {
    if (!match) return;
    const defaultWinLegs = match.legs_to_win && match.legs_to_win > 0 ? match.legs_to_win : 1;
    const p1Legs = winnerId === match.player1_id ? defaultWinLegs : 0;
    const p2Legs = winnerId === match.player2_id ? defaultWinLegs : 0;
    await run(
      () => walkoverMatchAction(tournamentId, match.id, winnerId),
      t('walkoverError'),
      setIsSubmittingResult,
      () => {
        onMatchUpdated?.({
          ...match,
          winner_id: winnerId,
          status: 'walkover',
          player1_legs_won: p1Legs,
          player2_legs_won: p2Legs,
        });
        onClose();
      }
    );
  };

  const confirmResult = async () => {
    if (!match) return;
    if (!settlement.winnerId) {
      setActionError(t('selectWinnerError'));
      return;
    }
    if (settlement.mode === 'walkover') {
      await awardWalkover(settlement.winnerId);
    } else {
      await confirmWinner();
    }
  };

  const resetMatch = async () => {
    if (!match) return;
    await run(
      () => resetMatchResultAction(tournamentId, match.id),
      t('resetMatchError'),
      setIsResettingMatch,
      () => {
        onMatchUpdated?.({
          ...match,
          winner_id: null,
          status: 'pending',
          player1_legs_won: 0,
          player2_legs_won: 0,
          player1_score: 0,
          player2_score: 0,
        });
        onClose();
      }
    );
  };

  const [isReopeningMatch, setIsReopeningMatch] = useState(false);

  const reopenMatch = async () => {
    if (!match) return;
    await run(
      () => reopenMatchResultAction(tournamentId, match.id),
      t('reopenMatchError'),
      setIsReopeningMatch,
      () => {
        onMatchUpdated?.({
          ...match,
          status: 'in_progress',
          winner_id: null,
        });
        onClose();
      }
    );
  };

  const [isSavingAll, setIsSavingAll] = useState(false);

  const saveAll = async () => {
    if (!match) return;
    setIsSavingAll(true);
    setActionError(null);
    try {
      const updatedMatch: MatchRow = { ...match };

      // 1. Board assignment change
      const targetBoardId = selectedBoardId || null;
      if (targetBoardId !== (match.board_id || null)) {
        const boardRes = await reassignMatchBoardAction(tournamentId, match.id, targetBoardId);
        if (boardRes?.error) {
          setActionError(boardRes.error);
          return;
        }
        updatedMatch.board_id = targetBoardId;
      }

      // 2. Format / Legs change
      if (currentLegsToWin !== (match.legs_to_win ?? legsToWin)) {
        const formatRes = await updateMatchLegsAction(tournamentId, match.id, currentLegsToWin, applyToAllPending);
        if (formatRes?.error) {
          setActionError(formatRes.error);
          return;
        }
        updatedMatch.legs_to_win = currentLegsToWin;
      }

      // 3. Referee change
      const targetRefereeId = selectedRefereeId || null;
      if (targetRefereeId !== (match.referee_id || null)) {
        const refRes = await reassignMatchRefereeAction(tournamentId, match.id, targetRefereeId);
        if (refRes?.error) {
          setActionError(refRes.error);
          return;
        }
        updatedMatch.referee_id = targetRefereeId;
      }

      // 4. Walkover or Score Settlement
      if (settlement.mode === 'walkover') {
        if (settlement.winnerId) {
          const woRes = await walkoverMatchAction(tournamentId, match.id, settlement.winnerId);
          if (woRes?.error) {
            setActionError(woRes.error);
            return;
          }
          const defaultWinLegs = match.legs_to_win && match.legs_to_win > 0 ? match.legs_to_win : 1;
          updatedMatch.status = 'walkover';
          updatedMatch.winner_id = settlement.winnerId;
          updatedMatch.player1_legs_won = settlement.winnerId === match.player1_id ? defaultWinLegs : 0;
          updatedMatch.player2_legs_won = settlement.winnerId === match.player2_id ? defaultWinLegs : 0;
        }
      } else if (settlement.mode === 'score') {
        const p1Won = settlement.p1Legs;
        const p2Won = settlement.p2Legs;
        const reachedWinner = p1Won >= currentLegsToWin || p2Won >= currentLegsToWin;
        const winnerId = settlement.winnerId || (p1Won >= currentLegsToWin ? match.player1_id : p2Won >= currentLegsToWin ? match.player2_id : null);

        if ((reachedWinner || isMatchSettled(match)) && winnerId) {
          const scoreRes = await advanceMatchWinnerAction(tournamentId, match.id, winnerId, {
            player1LegsWon: p1Won,
            player2LegsWon: p2Won,
          });
          if (scoreRes?.error) {
            setActionError(scoreRes.error);
            return;
          }
          updatedMatch.winner_id = winnerId;
          updatedMatch.status = 'completed';
          updatedMatch.player1_legs_won = p1Won;
          updatedMatch.player2_legs_won = p2Won;
        }
      }

      onMatchUpdated?.(updatedMatch);
      onClose();
    } catch {
      setActionError(t('recordResultError'));
    } finally {
      setIsSavingAll(false);
    }
  };

  return {
    selectedBoardId,
    selectBoard,
    isSavingBoard,
    boardSavedSuccess,
    saveBoard,
    selectedRefereeId,
    selectReferee,
    currentLegsToWin,
    setCurrentLegsToWin,
    applyToAllPending,
    setApplyToAllPending,
    isSavingLegs,
    legsSavedSuccess,
    saveLegs,
    settlement,
    setMode,
    setLegs,
    setQuickWinner: handleSetQuickWinner,
    setWinner,
    isSubmittingResult,
    isResettingMatch,
    isReopeningMatch,
    isSavingAll,
    actionError,
    saveAll,
    confirmResult,
    confirmWinner,
    awardWalkover,
    resetMatch,
    reopenMatch,
  };
}
