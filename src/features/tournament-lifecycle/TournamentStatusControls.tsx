'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { 
  Play, 
  Settings, 
  RotateCcw, 
  Trash2, 
  AlertTriangle, 
  Loader2,
  Dices,
  CheckCircle2,
  UserCheck,
  X,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { TooltipGuide } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { useTournamentLifecycle } from '@/features/tournament-lifecycle/useTournamentLifecycle';
import { formatTournamentError } from '@/features/tournament-lifecycle/formatTournamentError';
import { computeBracketMetrics } from '@/domain/tournament/bracket-metrics';
import { applyChange } from '@/domain/tournament/live-state';
import { resolveCheckInStatus } from '@/domain/tournament/roster';
import { subscribeToPlayers } from '@/lib/supabase/realtime';
import { confirmAllPlayersAction } from '@/app/dashboard/tournaments/actions';
import type { RosterPlayer } from '@/features/roster-manager/model';

interface TournamentStatusControlsProps {
  tournamentId: string;
  tournamentName: string;
  status: string;
  playerCount: number;
  players?: RosterPlayer[];
}

export function TournamentStatusControls({
  tournamentId,
  tournamentName,
  status,
  playerCount,
  players,
}: TournamentStatusControlsProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');
  const lifecycle = useTournamentLifecycle(tournamentId);
  const {
    actionError, isStarting, showStartDialog, setShowStartDialog, shuffleSeeds, setShuffleSeeds,
    isResetting, showResetDialog, setShowResetDialog, isDeleting, showDeleteDialog, setShowDeleteDialog,
  } = lifecycle;
  const formattedActionError = formatTournamentError(actionError, (key) => t(key));
  const handleStart = lifecycle.start;
  const handleReset = lifecycle.reset;
  const handleDelete = lifecycle.remove;

  const [localPlayers, setLocalPlayers] = useState<RosterPlayer[]>(players || []);
  const localPlayersRef = useRef(localPlayers);
  const [isConfirmingAllAndStarting, setIsConfirmingAllAndStarting] = useState(false);

  const isOpen = status === 'open';
  const isInProgress = status === 'in_progress';

  useEffect(() => {
    if (players) setLocalPlayers(players);
  }, [players]);

  useEffect(() => {
    localPlayersRef.current = localPlayers;
  }, [localPlayers]);

  useEffect(() => {
    if (!isOpen) return;
    return subscribeToPlayers<RosterPlayer>(
      tournamentId,
      (id) => localPlayersRef.current.some((p) => p.id === id),
      (event) => {
        setLocalPlayers((prev) => applyChange(prev, event, () => 0));
      }
    );
  }, [tournamentId, isOpen]);

  const confirmedPlayers = useMemo(
    () => localPlayers.filter((p) => resolveCheckInStatus(p) === 'confirmed'),
    [localPlayers]
  );
  const unconfirmedPlayers = useMemo(
    () => localPlayers.filter((p) => resolveCheckInStatus(p) === 'registered'),
    [localPlayers]
  );

  const confirmedCount = players ? confirmedPlayers.length : playerCount;
  const unconfirmedCount = players ? unconfirmedPlayers.length : 0;
  const canStart = confirmedCount >= 2;

  const { bracketSize, byes, firstRoundMatches: r1Matches } = computeBracketMetrics(confirmedCount);

  const handleConfirmAllAndStart = async () => {
    setIsConfirmingAllAndStarting(true);
    try {
      await confirmAllPlayersAction(tournamentId);
      await handleStart();
    } finally {
      setIsConfirmingAllAndStarting(false);
    }
  };

  return (
    <>
      <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
        {/* Action Error Notice if any */}
        {formattedActionError && (
          <div className="text-xs text-destructive flex items-center justify-start sm:justify-end gap-1.5 py-0.5 animate-in fade-in duration-150">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="text-left sm:text-right">{formattedActionError}</span>
            <button
              type="button"
              onClick={lifecycle.clearActionError}
              className="text-destructive/70 hover:text-destructive p-0.5 rounded transition-colors ml-0.5"
              aria-label={tCommon('cancel')}
            >
              <X className="size-3" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap justify-start sm:justify-end">
          {/* When Status is OPEN: Edit Settings & Start Tournament */}
          {isOpen && (
            <>
              <Button
                asChild
                variant="outline"
                size="default"
                className="h-10 sm:h-11 rounded-xl px-4 font-semibold gap-2 border-border/70 hover:bg-muted/40 transition-all text-xs sm:text-sm enabled:active:scale-[0.96]"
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
                disabled={isStarting || !canStart}
                title={!canStart ? t('startDialog.minConfirmedNotice') || 'Wymagane co najmniej 2 potwierdzonych graczy do startu turnieju' : undefined}
                className="h-10 sm:h-11 rounded-xl px-5 font-bold shadow-md shadow-primary/20 hover:shadow-primary/30 gap-2 shrink-0 text-xs sm:text-sm enabled:active:scale-[0.96]"
              >
                <Play className="w-4 h-4 fill-current translate-x-0.5" />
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
              className="h-10 sm:h-11 rounded-xl px-4 font-semibold gap-2 border-amber-500/40 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 transition-colors text-xs sm:text-sm enabled:active:scale-[0.96]"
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
              className="h-10 sm:h-11 rounded-xl px-4 font-semibold gap-2 border-border/80 text-muted-foreground hover:text-foreground text-xs sm:text-sm enabled:active:scale-[0.96]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('reopenSetup')}</span>
            </Button>
          )}

          {/* Delete Tournament Action */}
          <TooltipGuide content={t('deleteTournament')}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={lifecycle.openDeleteDialog}
              aria-label={t('deleteTournament')}
              className="rounded-xl w-10 h-10 sm:w-11 sm:h-11 text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0 enabled:active:scale-[0.96]"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </TooltipGuide>
        </div>
      </div>

      {/* Confirmation Dialog: Start Tournament & Generate Bracket */}
      <Dialog open={showStartDialog} onOpenChange={setShowStartDialog}>
        <DialogContent
          showCloseButton={false}
          className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <Play className="size-5 text-muted-foreground fill-current shrink-0 translate-x-0.5" />
              <h3 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate">
                {t('startDialog.title')}
              </h3>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowStartDialog(false)}
              aria-label={tCommon('cancel')}
              className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
            >
              <X className="size-5" />
            </Button>
          </div>

          <div className="p-5 flex flex-col gap-3.5 overflow-y-auto overscroll-contain max-h-[70dvh] stylized-scrollbar">
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('startDialog.desc')}
            </p>

            {/* Metric overview - Unified Divided Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-border/40 rounded-xl border border-border/40 bg-card/10 overflow-hidden text-center min-w-0 w-full">
              <div className="p-2.5 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground flex items-center gap-1">
                  <UserCheck className="size-3 text-emerald-400" />
                  {t('checkIn.confirmedPlayers') || 'Potwierdzeni'}
                </span>
                <span className="font-mono font-bold text-sm text-emerald-400">{confirmedCount}</span>
              </div>
              <div className="p-2.5 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('bracketSimulation.metrics.gridSize')}
                </span>
                <span className="font-mono font-bold text-sm text-primary">{bracketSize}</span>
              </div>
              <div className="p-2.5 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('bracketSimulation.metrics.byes')}
                </span>
                <span className={`font-mono font-bold text-sm ${byes > 0 ? 'text-amber-400' : 'text-muted-foreground'}`}>
                  {byes}
                </span>
              </div>
              <div className="p-2.5 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('bracketSimulation.metrics.r1Matches')}
                </span>
                <span className="font-mono font-bold text-sm text-emerald-400">{r1Matches}</span>
              </div>
            </div>

            {/* Unconfirmed warning banner and 1-click confirm */}
            {unconfirmedCount > 0 && (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs flex flex-col gap-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="size-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold text-amber-300">
                      {t('startDialog.unconfirmedWarningTitle') || 'Niepotwierdzeni gracze w poczekalni'}
                    </span>
                    <span className="text-[11px] text-muted-foreground leading-relaxed">
                      {t('startDialog.unconfirmedWarningDesc', { count: unconfirmedCount, confirmed: confirmedCount }) ||
                        `${unconfirmedCount} graczy oczekuje na potwierdzenie obecności. Tylko potwierdzeni zawodnicy (${confirmedCount}) zostaną uwzględnieni w losowaniu.`}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isStarting || isConfirmingAllAndStarting}
                  onClick={handleConfirmAllAndStart}
                  className="w-full text-xs font-semibold h-8 border-amber-500/40 text-amber-300 hover:bg-amber-500/20 gap-1.5"
                >
                  {isConfirmingAllAndStarting ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-3.5 text-emerald-400" />
                  )}
                  <span>
                    {t('startDialog.confirmAllAndStartBtn', { count: unconfirmedCount })}
                  </span>
                </Button>
              </div>
            )}

            {!canStart && (
              <div className="p-3 rounded-xl border border-destructive/30 bg-destructive/10 text-xs text-destructive flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>
                  {t('startDialog.minConfirmedNotice')}
                </span>
              </div>
            )}

            {/* Shuffle seeds toggle */}
            <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-border/60 bg-muted/20 hover:bg-muted/30 cursor-pointer transition-colors">
              <Checkbox
                checked={shuffleSeeds}
                onCheckedChange={(checked) => setShuffleSeeds(Boolean(checked))}
                className="mt-0.5"
              />
              <div className="flex flex-col gap-0.5 select-none">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Dices className="size-3.5 text-muted-foreground" />
                  {t('startDialog.shuffleLabel')}
                </span>
                <span className="text-[11px] text-muted-foreground leading-normal">
                  {t('startDialog.shuffleDesc')}
                </span>
              </div>
            </label>
          </div>

          {formattedActionError && (
            <div className="px-5 py-2.5 bg-destructive/10 text-destructive text-xs flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>{formattedActionError}</span>
            </div>
          )}

          <div className="p-4 sm:px-5 sm:py-3.5 border-t border-border/40 bg-muted/5 flex items-center justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isStarting || isConfirmingAllAndStarting}
              onClick={() => setShowStartDialog(false)}
              className="h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isStarting || isConfirmingAllAndStarting || !canStart}
              onClick={handleStart}
              className="h-10 px-5 rounded-xl text-xs sm:text-sm gap-2 font-bold shadow-xs enabled:active:scale-[0.96]"
            >
              {isStarting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{t('startDialog.starting')}</span>
                </>
              ) : (
                <>
                  <Play className="size-4 fill-current translate-x-0.5" />
                  <span>
                    {unconfirmedCount > 0
                      ? t('startDialog.startConfirmedOnly', { count: confirmedCount }) ||
                        `Start z potwierdzonymi (${confirmedCount})`
                      : t('startDialog.startConfirm')}
                  </span>
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Cancel started tournament / Reopen Setup */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent
          showCloseButton={false}
          className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <RotateCcw className="size-5 text-muted-foreground shrink-0" />
              <h3 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate">
                {t('cancelStartedTitle')}
              </h3>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowResetDialog(false)}
              aria-label={tCommon('cancel')}
              className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
            >
              <X className="size-5" />
            </Button>
          </div>

          <div className="p-5 flex flex-col gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('cancelStartedDesc')}
            </p>

            {formattedActionError && (
              <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{formattedActionError}</span>
              </div>
            )}
          </div>

          <div className="p-4 sm:px-5 sm:py-3.5 border-t border-border/40 bg-muted/5 flex items-center justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isResetting}
              onClick={() => setShowResetDialog(false)}
              className="h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isResetting}
              onClick={handleReset}
              className="h-10 px-4 sm:px-5 rounded-xl text-xs sm:text-sm border-amber-500/40 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 font-bold gap-1.5 enabled:active:scale-[0.96]"
            >
              {isResetting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{t('cancellingTournament')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="size-3.5" />
                  <span>{t('cancelStartedConfirm')}</span>
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Delete Tournament Permanently */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent
          showCloseButton={false}
          className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <Trash2 className="size-5 text-destructive shrink-0" />
              <h3 className="font-extrabold text-base sm:text-lg text-destructive tracking-tight truncate">
                {t('deleteTitle')}
              </h3>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDeleteDialog(false)}
              aria-label={tCommon('cancel')}
              className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
            >
              <X className="size-5" />
            </Button>
          </div>

          <div className="p-5 flex flex-col gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('deleteDesc', { name: tournamentName })}
            </p>

            {formattedActionError && (
              <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{formattedActionError}</span>
              </div>
            )}
          </div>

          <div className="p-4 sm:px-5 sm:py-3.5 border-t border-border/40 bg-muted/5 flex items-center justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              onClick={() => setShowDeleteDialog(false)}
              className="h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="h-10 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{t('deletingTournament')}</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-3.5" />
                  <span>{t('deleteConfirm')}</span>
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
