'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  startTournamentAction,
  resetTournamentAction,
  deleteTournamentAction,
} from '@/app/dashboard/tournaments/actions';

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
        setShowResetDialog(false);
        reloadPage();
      }
    } catch {
      setActionError('Failed to reset tournament.');
      setIsResetting(false);
    }
  };

  const remove = async () => {
    setActionError(null);
    setIsDeleting(true);
    try {
      await deleteTournamentAction(tournamentId);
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
    isDeleting, showDeleteDialog, setShowDeleteDialog, remove,
  };
}
