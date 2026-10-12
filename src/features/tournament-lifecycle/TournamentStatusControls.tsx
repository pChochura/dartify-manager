'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useLivePlayerCount } from '@/features/tournament-live/useLivePlayerCount';
import { 
  Play, 
  Settings, 
  RotateCcw, 
  Trash2, 
  AlertTriangle, 
  Loader2,
  Dices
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
import { useTournamentLifecycle } from '@/features/tournament-lifecycle/useTournamentLifecycle';
import { computeBracketMetrics } from '@/domain/tournament/bracket-metrics';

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
  const lifecycle = useTournamentLifecycle(tournamentId);
  const {
    actionError, isStarting, showStartDialog, setShowStartDialog, shuffleSeeds, setShuffleSeeds,
    isResetting, showResetDialog, setShowResetDialog, isDeleting, showDeleteDialog, setShowDeleteDialog,
  } = lifecycle;
  const handleStart = lifecycle.start;
  const handleReset = lifecycle.reset;
  const handleDelete = lifecycle.remove;
  const localPlayerCount = useLivePlayerCount(tournamentId, playerCount);

  const isOpen = status === 'open';
  const isInProgress = status === 'in_progress';

  const { bracketSize, byes, firstRoundMatches: r1Matches } = computeBracketMetrics(localPlayerCount);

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

        {/* When Status is OPEN: Edit Settings & Start Tournament */}
        {isOpen && (
          <>
            <Button
              asChild
              variant="outline"
              size="default"
              className="h-10 sm:h-11 rounded-xl px-4 font-semibold gap-2 border-border/70 hover:bg-muted/40 transition-all text-xs sm:text-sm"
            >
              <Link href={`/dashboard/tournaments/${tournamentId}/edit`}>
                <Settings className="w-4 h-4 text-muted-foreground" />
                <span>{t('editBtn')}</span>
              </Link>
            </Button>

            <Button
              type="button"
              size="default"
              onClick={lifecycle.openStartDialog}
              disabled={isStarting || localPlayerCount < 2}
              title={localPlayerCount < 2 ? 'Add at least 2 players to start tournament' : undefined}
              className="h-10 sm:h-11 rounded-xl px-5 font-bold shadow-md shadow-primary/20 hover:shadow-primary/30 gap-2 shrink-0 text-xs sm:text-sm"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t('startTournament')}</span>
            </Button>
          </>
        )}

        {/* When Status is IN_PROGRESS: Cancel & Reopen Setup */}
        {isInProgress && (
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={lifecycle.openResetDialog}
            className="h-10 sm:h-11 rounded-xl px-4 font-semibold gap-2 border-amber-500/40 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 transition-colors text-xs sm:text-sm"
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
            size="default"
            onClick={lifecycle.openResetDialog}
            className="h-10 sm:h-11 rounded-xl px-4 font-semibold gap-2 border-border/80 text-muted-foreground hover:text-foreground text-xs sm:text-sm"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('reopenSetup')}</span>
          </Button>
        )}

        {/* Delete Tournament Action (Discreet but accessible) */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={lifecycle.openDeleteDialog}
          title={t('deleteTournament')}
          className="rounded-xl w-10 h-10 sm:w-11 sm:h-11 text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      {/* Confirmation Dialog: Start Tournament & Generate Bracket */}
      <Dialog open={showStartDialog} onOpenChange={setShowStartDialog}>
        <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-primary min-w-0">
              <Play className="w-5 h-5 fill-current shrink-0" />
              <span className="truncate">{t('startDialog.title')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-1 text-muted-foreground">
              {t('startDialog.desc')}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3.5 py-2 min-w-0 w-full">
            {/* Metric overview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center min-w-0 w-full">
              <div className="p-2.5 rounded-xl bg-card/60 border border-border/50 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('bracketSimulation.metrics.players')}
                </span>
                <span className="font-mono font-bold text-sm">{localPlayerCount}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-card/60 border border-border/50 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('bracketSimulation.metrics.gridSize')}
                </span>
                <span className="font-mono font-bold text-sm text-primary">{bracketSize}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-card/60 border border-border/50 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('bracketSimulation.metrics.byes')}
                </span>
                <span className={`font-mono font-bold text-sm ${byes > 0 ? 'text-amber-400' : 'text-muted-foreground'}`}>
                  {byes}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-card/60 border border-border/50 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('bracketSimulation.metrics.r1Matches')}
                </span>
                <span className="font-mono font-bold text-sm text-emerald-400">{r1Matches}</span>
              </div>
            </div>

            {/* Shuffle seeds toggle */}
            <label className="flex items-start gap-3 p-3 rounded-xl border border-border/60 bg-muted/20 hover:bg-muted/30 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={shuffleSeeds}
                onChange={(e) => setShuffleSeeds(e.target.checked)}
                className="mt-0.5 rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"
              />
              <div className="flex flex-col gap-0.5 select-none">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Dices className="w-3.5 h-3.5 text-primary" />
                  {t('startDialog.shuffleLabel')}
                </span>
                <span className="text-[11px] text-muted-foreground leading-normal">
                  {t('startDialog.shuffleDesc')}
                </span>
              </div>
            </label>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isStarting}
              onClick={() => setShowStartDialog(false)}
              className="h-10 sm:h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isStarting}
              onClick={handleStart}
              className="h-10 sm:h-11 px-5 rounded-xl text-xs sm:text-sm gap-2 font-bold shadow-xs"
            >
              {isStarting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('startDialog.starting')}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t('startDialog.startConfirm')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Cancel started tournament / Reopen Setup */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-400 min-w-0">
              <RotateCcw className="w-5 h-5 shrink-0" />
              <span className="truncate">{t('cancelStartedTitle')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground break-words">
              {t('cancelStartedDesc')}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 mt-4 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isResetting}
              onClick={() => setShowResetDialog(false)}
              className="h-10 sm:h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isResetting}
              onClick={handleReset}
              className="h-10 sm:h-11 px-5 rounded-xl text-xs sm:text-sm gap-2 bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs"
            >
              {isResetting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('cancellingTournament')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>{t('cancelStartedConfirm')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Delete Tournament Permanently */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-destructive min-w-0">
              <Trash2 className="w-5 h-5 shrink-0" />
              <span className="truncate">{t('deleteTitle')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground break-words">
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
              className="h-10 sm:h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="h-10 sm:h-11 px-5 rounded-xl text-xs sm:text-sm gap-2 font-bold shadow-xs"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('deletingTournament')}</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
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
