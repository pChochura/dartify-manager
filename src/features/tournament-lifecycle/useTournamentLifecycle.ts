'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  startTournamentAction,
  resetTournamentAction,
  restoreTournamentSnapshotAction,
  rollbackTournamentPhaseAction,
  deleteTournamentAction,
} from '@/app/dashboard/tournaments/actions';
import type { TournamentResetSnapshot } from '@/application/tournament/ports';

/** Dialog state and server-action calls for starting, resetting and deleting a tournament. */
export function useTournamentLifecycle(tournamentId: string) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [isStarting, setIsStarting] = useState(false);
  const [showStartDialog, setShowStartDialog] = useState(false);
  const [shuffleSeeds, setShuffleSeeds] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<TournamentResetSnapshot | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(`dartify_tournament_snapshot_${tournamentId}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [isRestoringSnapshot, setIsRestoringSnapshot] = useState(false);

  const refresh = () => startTransition(() => router.refresh());

  const reloadPage = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    } else {
      refresh();
    }
  };

  const openStartDialog = () => {
    setActionError(null);
    setShowStartDialog(true);
  };
  const openResetDialog = () => {
    setActionError(null);
    setShowResetDialog(true);
  };
  const openDeleteDialog = () => {
    setActionError(null);
    setShowDeleteDialog(true);
  };

  const start = async (options?: { shuffleSeeds?: boolean; orderedPlayerIds?: string[]; customGroups?: string[][] }) => {
    setActionError(null);
    setIsStarting(true);
    try {
      const res = await startTournamentAction(tournamentId, options ?? { shuffleSeeds });
      if (res?.error) {
        setActionError(res.error);
        setIsStarting(false);
      } else {
        setShowStartDialog(false);
        reloadPage();
      }
    } catch {
      setActionError('Failed to start tournament.');
      setIsStarting(false);
    }
  };

  const reset = async () => {
    setActionError(null);
    setIsResetting(true);
    try {
      const res = await resetTournamentAction(tournamentId);
      if (res?.error) {
        setActionError(res.error);
        setIsResetting(false);
      } else {
        if (res.snapshot && typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(
              `dartify_tournament_snapshot_${tournamentId}`,
              JSON.stringify(res.snapshot)
            );
            setSavedSnapshot(res.snapshot);
          } catch {
            // ignore
          }
        }
        setShowResetDialog(false);
        reloadPage();
      }
    } catch {
      setActionError('Failed to reset tournament.');
      setIsResetting(false);
    }
  };

  const restoreSnapshot = async () => {
    if (!savedSnapshot) return;
    setActionError(null);
    setIsRestoringSnapshot(true);
    try {
      const res = await restoreTournamentSnapshotAction(tournamentId, savedSnapshot);
      if (res?.error) {
        setActionError(res.error);
        setIsRestoringSnapshot(false);
      } else {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(`dartify_tournament_snapshot_${tournamentId}`);
        }
        setSavedSnapshot(null);
        reloadPage();
      }
    } catch {
      setActionError('Failed to restore tournament snapshot.');
      setIsRestoringSnapshot(false);
    }
  };

  const dismissSnapshot = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(`dartify_tournament_snapshot_${tournamentId}`);
    }
    setSavedSnapshot(null);
  };

  const [showRollbackPhaseDialog, setShowRollbackPhaseDialog] = useState(false);
  const [isRollingBackPhase, setIsRollingBackPhase] = useState(false);

  const openRollbackPhaseDialog = () => {
    setActionError(null);
    setShowRollbackPhaseDialog(true);
  };

  const rollbackPhase = async () => {
    setActionError(null);
    setIsRollingBackPhase(true);
    try {
      const res = await rollbackTournamentPhaseAction(tournamentId);
      if (res?.error) {
        setActionError(res.error);
        setIsRollingBackPhase(false);
      } else {
        setShowRollbackPhaseDialog(false);
        reloadPage();
      }
    } catch {
      setActionError('Failed to roll back tournament phase.');
      setIsRollingBackPhase(false);
    }
  };

  const remove = async () => {
    setActionError(null);
    setIsDeleting(true);
    try {
      const res = await deleteTournamentAction(tournamentId);
      if (res?.error) {
        setActionError(res.error);
        setIsDeleting(false);
      } else {
        router.replace('/dashboard');
      }
    } catch (err: unknown) {
      // The action redirects on success, which surfaces as a NEXT_REDIRECT error
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) return;
      setActionError('Failed to delete tournament.');
      setIsDeleting(false);
    }
  };

  const clearActionError = () => {
    setActionError(null);
  };

  return {
    actionError, clearActionError, openStartDialog, openResetDialog, openDeleteDialog,
    isStarting, showStartDialog, setShowStartDialog, shuffleSeeds, setShuffleSeeds, start,
    isResetting, showResetDialog, setShowResetDialog, reset,
    showRollbackPhaseDialog, setShowRollbackPhaseDialog, isRollingBackPhase, openRollbackPhaseDialog, rollbackPhase,
    savedSnapshot, isRestoringSnapshot, restoreSnapshot, dismissSnapshot,
    isDeleting, showDeleteDialog, setShowDeleteDialog, remove,
  };
}
