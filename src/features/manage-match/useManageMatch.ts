'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  advanceMatchWinnerAction,
  reassignMatchBoardAction,
  resetMatchResultAction,
  reopenMatchResultAction,
  walkoverMatchAction,
  updateMatchLegsAction,
} from '@/app/dashboard/tournaments/actions';
import {
  applyLegChange,
  initialSettlement,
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
    await run(
      () => walkoverMatchAction(tournamentId, match.id, winnerId),
      t('walkoverError'),
      setIsSubmittingResult,
      () => {
        onMatchUpdated?.({
          ...match,
          winner_id: winnerId,
          status: 'walkover',
          player1_legs_won: match.player1_legs_won ?? 0,
          player2_legs_won: match.player2_legs_won ?? 0,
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

  return {
    selectedBoardId,
    selectBoard,
    isSavingBoard,
    boardSavedSuccess,
    saveBoard,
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
    actionError,
    confirmResult,
    confirmWinner,
    awardWalkover,
    resetMatch,
    reopenMatch,
  };
}
