'use client';

import React, { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { 
  Play, 
  Settings, 
  RotateCcw, 
  Trash2, 
  AlertTriangle, 
  Loader2 
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { 
  startTournamentAction, 
  resetTournamentAction, 
  deleteTournamentAction 
} from '@/app/dashboard/tournaments/actions';

interface TournamentStatusControlsProps {
  tournamentId: string;
  tournamentName: string;
  status: string;
  playerCount: number;
}

export function TournamentStatusControls({
  tournamentId,
  tournamentName,
  status,
  playerCount,
}: TournamentStatusControlsProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [isStarting, setIsStarting] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [localPlayerCount, setLocalPlayerCount] = useState(playerCount);

  useEffect(() => {
    setLocalPlayerCount(playerCount);
  }, [playerCount]);

  // Real-time listener for player count
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`status_controls_players_${tournamentId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'players',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        () => {
          setLocalPlayerCount((prev) => prev + 1);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'players',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        () => {
          setLocalPlayerCount((prev) => Math.max(0, prev - 1));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId]);

  const isOpen = status === 'open';
  const isInProgress = status === 'in_progress';

  // Handler to start tournament
  const handleStart = async () => {
    setActionError(null);
    setIsStarting(true);
    try {
      const res = await startTournamentAction(tournamentId);
      if (res?.error) {
        setActionError(res.error);
      } else {
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setActionError('Failed to start tournament.');
    } finally {
      setIsStarting(false);
    }
  };

  // Handler to reset/cancel started tournament to open state
  const handleReset = async () => {
    setActionError(null);
    setIsResetting(true);
    try {
      const res = await resetTournamentAction(tournamentId);
      if (res?.error) {
        setActionError(res.error);
      } else {
        setShowResetDialog(false);
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setActionError('Failed to reset tournament.');
    } finally {
      setIsResetting(false);
    }
  };

  // Handler to delete tournament permanently
  const handleDelete = async () => {
    setActionError(null);
    setIsDeleting(true);
    try {
      await deleteTournamentAction(tournamentId);
      // deleteTournamentAction calls redirect('/dashboard')
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return; // Redirect in progress
      }
      setActionError('Failed to delete tournament.');
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
        {/* Action Error Notice if any */}
        {actionError && (
          <div className="w-full text-xs text-destructive flex items-center gap-1.5 py-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Delete Tournament Action (Always available to organizer) */}
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            setActionError(null);
            setShowDeleteDialog(true);
          }}
          title={t('deleteTournament')}
          className="rounded-xl px-3.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 hover:border-destructive/30 border-border/80 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          <span className="hidden sm:inline text-xs ml-1.5 font-medium">{t('deleteTournament')}</span>
        </Button>

        {/* When Status is OPEN: Edit Settings & Start Tournament */}
        {isOpen && (
          <>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="rounded-xl px-4 sm:px-5 font-semibold gap-2 border-border/80"
            >
              <Link href={`/dashboard/tournaments/${tournamentId}/edit`}>
                <Settings className="w-4 h-4 text-muted-foreground" />
                <span>{t('editBtn')}</span>
              </Link>
            </Button>

            <Button
              type="button"
              size="lg"
              onClick={handleStart}
              disabled={isStarting || localPlayerCount < 2}
              title={localPlayerCount < 2 ? 'Add at least 2 players to start tournament' : undefined}
              className="rounded-xl px-5 sm:px-6 font-semibold shadow-md shadow-primary/20 gap-2 shrink-0"
            >
              {isStarting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('startingTournament')}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t('startTournament')}</span>
                </>
              )}
            </Button>
          </>
        )}

        {/* When Status is IN_PROGRESS: Cancel & Reopen Setup */}
        {isInProgress && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => {
              setActionError(null);
              setShowResetDialog(true);
            }}
            className="rounded-xl px-4 sm:px-5 font-semibold gap-2 border-amber-500/40 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('cancelStartedTournament')}</span>
          </Button>
        )}

        {/* When Status is COMPLETED or CANCELLED: Reopen Setup */}
        {!isOpen && !isInProgress && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => {
              setActionError(null);
              setShowResetDialog(true);
            }}
            className="rounded-xl px-4 sm:px-5 font-semibold gap-2 border-border/80 text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('reopenSetup')}</span>
          </Button>
        )}
      </div>

      {/* Confirmation Dialog: Cancel started tournament / Reopen Setup */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent className="max-w-md w-full">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-400">
              <RotateCcw className="w-5 h-5" />
              {t('cancelStartedTitle')}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground">
              {t('cancelStartedDesc')}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isResetting}
              onClick={() => setShowResetDialog(false)}
              className="rounded-xl text-xs"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isResetting}
              onClick={handleReset}
              className="rounded-xl text-xs gap-1.5 bg-amber-600 hover:bg-amber-700 text-white"
            >
              {isResetting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('cancellingTournament')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('cancelStartedConfirm')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Delete Tournament Permanently */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md w-full">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-destructive">
              <Trash2 className="w-5 h-5" />
              {t('deleteTitle')}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground">
              {t('deleteDesc', { name: tournamentName })}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              onClick={() => setShowDeleteDialog(false)}
              className="rounded-xl text-xs"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="rounded-xl text-xs gap-1.5"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('deletingTournament')}</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('deleteConfirm')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
