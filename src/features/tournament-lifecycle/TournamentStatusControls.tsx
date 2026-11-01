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
  CheckCircle2,
  UserCheck,
  Clock,
  X,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useTournamentLifecycle } from '@/features/tournament-lifecycle/useTournamentLifecycle';
import { formatTournamentError } from '@/features/tournament-lifecycle/formatTournamentError';
import { computeBracketMetrics } from '@/domain/tournament/bracket-metrics';
import { applyChange } from '@/domain/tournament/live-state';
import { resolveCheckInStatus } from '@/domain/tournament/roster';
import { subscribeToPlayers } from '@/lib/supabase/realtime';
import { confirmAllPlayersAction } from '@/app/dashboard/tournaments/actions';
import type { RosterPlayer } from '@/features/roster-manager/model';
import { useTournamentDraftSafe } from './TournamentDraftContext';
import { generateOrderedPlayers, buildGroupDraft, type DraftGenerationMode, type GroupDraft } from '@/domain/tournament/seeding';
import { parseTournamentPhases, recommendGroupCount, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { calculateStructurePreview } from '@/domain/tournament/structure-preview';
import { formatEstimatedTimeDisplay } from '@/domain/tournament/remaining-time';
import { evaluatePhaseProgress, evaluatePhaseRollbackEligibility } from '@/domain/tournament/phase-progression';
import { KnockoutAdvancementDialog } from './KnockoutAdvancementDialog';
import type { PlayerRow, MatchRow } from '@/types/rows';
import type { Json } from '@/types/database';

interface TournamentStatusControlsProps {
  tournamentId: string;
  tournamentName: string;
  status: string;
  startsAt?: string | null;
  playerCount: number;
  players?: RosterPlayer[];
  bracketType?: string;
  phases?: Json | null;
  boardsCount?: number;
  legsToWin?: number;
  gameMode?: string;
  teamFormat?: 'singles' | 'doubles';
  matches?: MatchRow[];
  children?: React.ReactNode;
}

export function TournamentStatusControls({
  tournamentId,
  tournamentName,
  status,
  startsAt,
  playerCount,
  players,
  bracketType,
  phases,
  boardsCount = 1,
  legsToWin = 2,
  gameMode = '501',
  teamFormat = 'singles',
  matches,
  children,
}: TournamentStatusControlsProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');
  const lifecycle = useTournamentLifecycle(tournamentId);
  const {
    actionError, isStarting, showStartDialog, setShowStartDialog,
    isResetting, showResetDialog, setShowResetDialog, isDeleting, showDeleteDialog, setShowDeleteDialog,
  } = lifecycle;
  const formattedActionError = formatTournamentError(actionError, (key) => t(key));
  const handleStart = lifecycle.start;
  const handleReset = lifecycle.reset;
  const handleDelete = lifecycle.remove;

  const draftContext = useTournamentDraftSafe();

  const [localPlayers, setLocalPlayers] = useState<RosterPlayer[]>(players || []);
  const localPlayersRef = useRef(localPlayers);
  const [localIsConfirmingAll, setLocalIsConfirmingAll] = useState(false);

  const isOpen = status === 'open';
  const isInProgress = status === 'in_progress';
  // Condensed control height while a tournament is in play
  const ctl = isInProgress ? 'h-9' : 'h-10 sm:h-11';
  const ctlIcon = isInProgress ? 'size-9' : 'w-10 h-10 sm:w-11 sm:h-11';

  useEffect(() => {
    if (players) setLocalPlayers(players);
  }, [players]);

  useEffect(() => {
    localPlayersRef.current = localPlayers;
  }, [localPlayers]);

  useEffect(() => {
    if (!isOpen || draftContext) return;
    return subscribeToPlayers<RosterPlayer>(
      tournamentId,
      (id) => localPlayersRef.current.some((p) => p.id === id),
      (event) => {
        setLocalPlayers((prev) => applyChange(prev, event, () => 0));
      }
    );
  }, [tournamentId, isOpen, draftContext]);

  const isDoubles = teamFormat === 'doubles';
  const eligiblePlayers = useMemo(
    () => localPlayers.filter((p) => !p.deleted_at && (!isDoubles || !p.is_unpaired)),
    [localPlayers, isDoubles]
  );

  const confirmedPlayers = useMemo(
    () => (draftContext ? draftContext.confirmedPlayers : eligiblePlayers.filter((p) => resolveCheckInStatus(p) === 'confirmed')),
    [draftContext, eligiblePlayers]
  );
  const unconfirmedPlayers = useMemo(
    () => (draftContext ? draftContext.unconfirmedPlayers : eligiblePlayers.filter((p) => resolveCheckInStatus(p) === 'registered')),
    [draftContext, eligiblePlayers]
  );

  const confirmedCount = draftContext ? draftContext.confirmedCount : (players ? confirmedPlayers.length : playerCount);
  const unconfirmedCount = draftContext ? draftContext.unconfirmedCount : (players ? unconfirmedPlayers.length : 0);
  const canStart = draftContext ? draftContext.canStart : confirmedCount >= 2;

  const isConfirmingAll = draftContext ? draftContext.isConfirmingAll : localIsConfirmingAll;

  const handleConfirmAll = async () => {
    if (draftContext) {
      await draftContext.handleConfirmAll();
      return;
    }
    setLocalIsConfirmingAll(true);
    try {
      await confirmAllPlayersAction(tournamentId);
      setLocalPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          check_in_status: 'confirmed',
          checked_in: true,
        }))
      );
    } finally {
      setLocalIsConfirmingAll(false);
    }
  };

  const startTimingWarning = useMemo(() => {
    if (!startsAt) return null;
    const scheduled = new Date(startsAt);
    if (isNaN(scheduled.getTime())) return null;
    const now = new Date();
    const diffMinutes = Math.round((scheduled.getTime() - now.getTime()) / 60000);
    const timeStr = scheduled.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (diffMinutes >= 2) {
      return {
        type: 'early' as const,
        title: t('startDialog.earlyStartTitle'),
        desc: t('startDialog.earlyStartDesc', { time: timeStr, diff: diffMinutes }),
      };
    }
    if (diffMinutes <= -10) {
      return {
        type: 'late' as const,
        title: t('startDialog.lateStartTitle'),
        desc: t('startDialog.lateStartDesc', { time: timeStr, diff: Math.abs(diffMinutes) }),
      };
    }
    return null;
  }, [startsAt, t]);

  const { bracketSize, byes, firstRoundMatches: r1Matches } = computeBracketMetrics(confirmedCount);

  const rollbackEligibility = useMemo(
    () => evaluatePhaseRollbackEligibility(matches || []),
    [matches]
  );

  const parsedPhases = parseTournamentPhases(phases);
  const phaseProgress = useMemo(
    () => evaluatePhaseProgress(parsedPhases, matches || []),
    [parsedPhases, matches]
  );
  const isReadyToAdvance = isInProgress && phaseProgress.status === 'advance';
  const [showAdvancementDialog, setShowAdvancementDialog] = useState(false);

  const firstPhase = parsedPhases[0];
  const isGroupStage = firstPhase?.format === 'groups' || firstPhase?.format === 'round_robin' || bracketType === 'groups' || bracketType === 'round_robin';

  const structurePreview = useMemo(() => {
    const fallbackFormat: TournamentPhaseFormat = bracketType === 'double_elimination'
      ? 'double_elimination'
      : bracketType === 'groups'
      ? 'groups'
      : 'single_elimination';

    const effectivePhases = parsedPhases.length > 0
      ? parsedPhases
      : [{
          id: 'default',
          name: 'Single Elimination',
          format: fallbackFormat,
          gameMode: gameMode || '501',
          legsToWin: legsToWin || 2,
          groupCount: recommendGroupCount(confirmedCount),
          qualifiersPerGroup: 2,
          hasGroupReferees: true,
        }];
    return calculateStructurePreview({
      playerCount: Math.max(2, confirmedCount),
      boardsCount: Math.max(1, boardsCount || 1),
      phases: effectivePhases,
      baseGameMode: gameMode || '501',
      baseLegsToWin: legsToWin || 2,
    });
  }, [confirmedCount, boardsCount, parsedPhases, bracketType, gameMode, legsToWin]);

  const estimatedTimeString = confirmedCount >= 2
    ? formatEstimatedTimeDisplay(structurePreview.pacing.estimatedMinutes)
    : '—';

  const [draftMode] = useState<DraftGenerationMode>('seeded');
  const [orderedPlayers, setOrderedPlayers] = useState<PlayerRow[]>([]);
  const [customGroups, setCustomGroups] = useState<GroupDraft[]>([]);

  useEffect(() => {
    if (draftContext) return;
    if (confirmedPlayers.length > 0) {
      const initial = generateOrderedPlayers(confirmedPlayers as PlayerRow[], draftMode);
      setOrderedPlayers(initial);
      if (isGroupStage) {
        const groupCount = firstPhase?.format === 'round_robin' || bracketType === 'round_robin' ? 1 : firstPhase?.groupCount || recommendGroupCount(confirmedPlayers.length);
        setCustomGroups(buildGroupDraft(groupCount, initial));
      } else {
        setCustomGroups([]);
      }
    } else {
      setOrderedPlayers([]);
      setCustomGroups([]);
    }
  }, [draftContext, confirmedPlayers, draftMode, isGroupStage, firstPhase?.format, firstPhase?.groupCount, bracketType]);

  const handleStartWithDraft = async () => {
    const effectiveOrdered = draftContext ? draftContext.orderedPlayers : orderedPlayers;
    const effectiveGroups = draftContext ? draftContext.customGroups : customGroups;

    if (isGroupStage && effectiveGroups.length > 0) {
      const orderedPlayerIds = effectiveGroups.flatMap((g) => g.players.map((p) => p.id));
      const customGroupIds = effectiveGroups.map((g) => g.players.map((p) => p.id));
      await handleStart({ orderedPlayerIds, customGroups: customGroupIds });
    } else {
      const orderedPlayerIds = effectiveOrdered.map((p) => p.id);
      await handleStart({ orderedPlayerIds });
    }
  };

  return (
    <>
      <div className="flex flex-col gap-4 w-full">
        <div className={`flex flex-col gap-4 sm:flex-row sm:justify-between w-full ${isInProgress ? 'sm:items-center' : 'sm:items-end'}`}>
          {children}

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
                    className={`${ctl} rounded-xl px-4 font-semibold gap-2 border-border/70 hover:bg-muted/40 transition-all text-xs sm:text-sm enabled:active:scale-[0.96]`}
                  >
                    <Link href={`/dashboard/tournaments/${tournamentId}/edit`}>
                      <Settings className="size-4 text-muted-foreground" />
                      <span>{t('editBtn')}</span>
                    </Link>
                  </Button>

                  <Button
                    type="button"
                    size="default"
                    onClick={lifecycle.openStartDialog}
                    disabled={isStarting || !canStart}
                    title={!canStart ? t('startDialog.minConfirmedNotice') || 'Wymagane co najmniej 2 potwierdzonych graczy do startu turnieju' : undefined}
                    className={`${ctl} rounded-xl px-5 font-bold shadow-md shadow-primary/20 hover:shadow-primary/30 gap-2 shrink-0 text-xs sm:text-sm enabled:active:scale-[0.96]`}
                  >
                    <Play className="size-4 fill-current translate-x-0.5" />
                    <span>{t('startTournament')}</span>
                  </Button>
                </>
              )}

              {/* Ready to Advance to Next Phase (e.g. Groups -> Knockout) */}
              {isReadyToAdvance && (
                <Button
                  type="button"
                  size="default"
                  onClick={() => setShowAdvancementDialog(true)}
                  className={`${ctl} rounded-xl px-5 font-bold shadow-md shadow-primary/20 hover:shadow-primary/30 gap-2 shrink-0 text-xs sm:text-sm enabled:active:scale-[0.96]`}
                >
                  <Play className="size-4 fill-current translate-x-0.5" />
                  <span>{t('advanceToNextPhase')}</span>
                </Button>
              )}

              {/* When Status is IN_PROGRESS: Cancel & Reopen Setup */}
              {isInProgress && (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={lifecycle.openResetDialog}
                  className={`${ctl} rounded-xl px-4 font-semibold gap-2 border-amber-500/40 text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 transition-colors text-xs sm:text-sm enabled:active:scale-[0.96]`}
                >
                  <RotateCcw className="size-4" />
                  <span>{t('cancelStartedTournament')}</span>
                </Button>
              )}

              {/* Phase Rollback Action (When next phase has been generated but not started) */}
              {rollbackEligibility.canRollback && (
                <TooltipGuide content={t('rollbackPhaseDesc')}>
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    onClick={lifecycle.openRollbackPhaseDialog}
                    disabled={lifecycle.isRollingBackPhase}
                    className={`${ctl} rounded-xl px-4 font-semibold gap-2 border-amber-500/40 text-amber-500 dark:text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 transition-colors text-xs sm:text-sm enabled:active:scale-[0.96]`}
                  >
                    <RotateCcw className="size-4" />
                    <span>{t('rollbackPhase')}</span>
                  </Button>
                </TooltipGuide>
              )}

              {/* When Status is COMPLETED or CANCELLED: Reopen Setup */}
              {!isOpen && !isInProgress && (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={lifecycle.openResetDialog}
                  className={`${ctl} rounded-xl px-4 font-semibold gap-2 border-border/80 text-muted-foreground hover:text-foreground text-xs sm:text-sm enabled:active:scale-[0.96]`}
                >
                  <RotateCcw className="size-4" />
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
                  className={`rounded-xl ${ctlIcon} text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0 enabled:active:scale-[0.96]`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </TooltipGuide>
            </div>
          </div>
        </div>

        {/* Rollback Snapshot Notice for Reset Recovery */}
        {isOpen && lifecycle.savedSnapshot && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-foreground w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <RotateCcw className="size-4 text-amber-500 shrink-0" />
              <span className="text-muted-foreground leading-relaxed">
                {t('resetSnapshotNotice')}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={lifecycle.dismissSnapshot}
                className="h-8 px-2.5 rounded-xl text-xs text-muted-foreground hover:text-foreground"
              >
                <span>{tCommon('cancel') || 'Odrzuć'}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={lifecycle.isRestoringSnapshot}
                onClick={lifecycle.restoreSnapshot}
                className="h-8 px-3 rounded-xl text-xs font-bold gap-1.5 enabled:active:scale-[0.96]"
              >
                {lifecycle.isRestoringSnapshot ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="size-3.5" />
                )}
                <span>{t('restoreResetSnapshot')}</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Dialog: Start Tournament & Generate Bracket */}
      <Dialog open={showStartDialog} onOpenChange={setShowStartDialog}>
        <DialogContent className="sm:max-w-3xl max-h-[92dvh]">
          <DialogHeader onClose={() => setShowStartDialog(false)}>
            <DialogTitle className="flex items-center gap-2.5">
              <Play className="size-5 text-muted-foreground fill-current shrink-0 translate-x-0.5" />
              <span>{t('startDialog.title')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t('startDialog.desc')}
            </p>

            {/* Metric overview - Unified Divided Strip */}
            <div className="shrink-0 grid grid-cols-2 sm:grid-cols-5 divide-x divide-y sm:divide-y-0 divide-border/40 rounded-2xl border border-border/40 bg-card/25 text-center min-w-0 w-full shadow-2xs">
              <div className="py-2.5 px-2 flex flex-col items-center justify-center gap-0.5">
                <span className="font-mono font-extrabold text-base sm:text-lg text-emerald-400 leading-tight">
                  {confirmedCount}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground flex items-center gap-1 tracking-wider leading-none">
                  <UserCheck className="size-3 text-emerald-400" />
                  {t('checkIn.confirmedPlayers') || 'Potwierdzeni'}
                </span>
              </div>
              <div className="py-2.5 px-2 flex flex-col items-center justify-center gap-0.5">
                <span className="font-mono font-extrabold text-base sm:text-lg text-foreground leading-tight">
                  {bracketSize}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                  {t('bracketSimulation.metrics.gridSize')}
                </span>
              </div>
              <div className="py-2.5 px-2 flex flex-col items-center justify-center gap-0.5">
                <span className={`font-mono font-extrabold text-base sm:text-lg leading-tight ${byes > 0 ? 'text-amber-400' : 'text-muted-foreground'}`}>
                  {byes}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                  {t('bracketSimulation.metrics.byes')}
                </span>
              </div>
              <div className="py-2.5 px-2 flex flex-col items-center justify-center gap-0.5">
                <span className="font-mono font-extrabold text-base sm:text-lg text-emerald-400 leading-tight">
                  {r1Matches}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                  {t('bracketSimulation.metrics.r1Matches')}
                </span>
              </div>
              <div className="py-2.5 px-2 flex flex-col items-center justify-center gap-0.5 col-span-2 sm:col-span-1">
                <span className="font-mono font-extrabold text-base sm:text-lg text-primary leading-tight">
                  {estimatedTimeString}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground flex items-center gap-1 tracking-wider leading-none">
                  <Clock className="size-3 text-primary" />
                  {t('bracketSimulation.metrics.time')}
                </span>
              </div>
            </div>

            {/* Start Timing Warning Banner (Early or Late Start) */}
            {startTimingWarning && (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs flex items-start gap-2.5">
                <AlertTriangle className="size-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold text-amber-300">{startTimingWarning.title}</span>
                  <span className="text-[11px] text-muted-foreground leading-relaxed">
                    {startTimingWarning.desc}
                  </span>
                </div>
              </div>
            )}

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
                  disabled={isStarting || isConfirmingAll}
                  onClick={handleConfirmAll}
                  className="w-full text-xs font-semibold h-8 border-amber-500/40 text-amber-300 hover:bg-amber-500/20 gap-1.5 cursor-pointer rounded-xl"
                >
                  {isConfirmingAll ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-3.5 text-emerald-400" />
                  )}
                  <span>
                    {t('startDialog.confirmAllBtn', { count: unconfirmedCount }) ||
                      `Potwierdź obecność wszystkich (${unconfirmedCount})`}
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

            {formattedActionError && (
              <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{formattedActionError}</span>
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isStarting || isConfirmingAll}
              onClick={() => setShowStartDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isStarting || isConfirmingAll || !canStart}
              onClick={handleStartWithDraft}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm gap-2 font-bold shadow-xs enabled:active:scale-[0.96]"
            >
              {isStarting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('startDialog.starting')}</span>
                </>
              ) : (
                <>
                  <Play className="size-4 fill-current shrink-0" />
                  <span>{t('startDialog.confirmAndStart')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Cancel started tournament / Reopen Setup */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setShowResetDialog(false)}>
            <DialogTitle className="flex items-center gap-2.5">
              <RotateCcw className="size-5 text-muted-foreground shrink-0" />
              <span>{t('cancelStartedTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('cancelStartedDesc')}
            </p>

            {formattedActionError && (
              <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{formattedActionError}</span>
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isResetting}
              onClick={() => setShowResetDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isResetting}
              onClick={handleReset}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm bg-amber-600 hover:bg-amber-600/90 text-white font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {isResetting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('cancellingTournament')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="size-4" />
                  <span>{t('cancelStartedConfirm')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog: Delete Tournament Permanently */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setShowDeleteDialog(false)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <Trash2 className="size-5 text-destructive shrink-0" />
              <span>{t('deleteTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('deleteDesc', { name: tournamentName })}
            </p>

            {formattedActionError && (
              <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{formattedActionError}</span>
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setShowDeleteDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('deletingTournament')}</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-4" />
                  <span>{t('deleteConfirm')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Phase Rollback Confirmation Dialog */}
      <Dialog
        open={lifecycle.showRollbackPhaseDialog}
        onOpenChange={lifecycle.setShowRollbackPhaseDialog}
      >
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => lifecycle.setShowRollbackPhaseDialog(false)}>
            <div className="flex items-center gap-2">
              <RotateCcw className="size-4 sm:size-5 text-amber-500" />
              <DialogTitle>{t('rollbackPhaseConfirmTitle')}</DialogTitle>
            </div>
            <DialogDescription className="font-sans text-xs text-muted-foreground leading-relaxed">
              {t('rollbackPhaseConfirmNotice')}
            </DialogDescription>
          </DialogHeader>

          {formattedActionError && (
            <DialogBody className="pt-0">
              <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{formattedActionError}</span>
              </div>
            </DialogBody>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lifecycle.isRollingBackPhase}
              onClick={() => lifecycle.setShowRollbackPhaseDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={lifecycle.isRollingBackPhase}
              onClick={lifecycle.rollbackPhase}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {lifecycle.isRollingBackPhase ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('rollingBackPhase')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="size-4" />
                  <span>{t('rollbackPhase')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Knockout Advancement & Wildcard Review Dialog */}
      {isReadyToAdvance && (
        <KnockoutAdvancementDialog
          open={showAdvancementDialog}
          onOpenChange={setShowAdvancementDialog}
          tournamentId={tournamentId}
          phases={parsedPhases}
          matches={matches || []}
          players={players || []}
        />
      )}
    </>
  );
}
