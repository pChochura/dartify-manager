'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AppHeader } from '@/components/AppHeader';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
import { subscribeToPlayers } from '@/lib/supabase/realtime';
import { calculateTournamentRemainingTime } from '@/domain/tournament/remaining-time';
import { previewNextQueue, resolveDispatchMode, type BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { evaluatePhaseProgress, evaluatePhaseRollbackEligibility } from '@/domain/tournament/phase-progression';
import { parseTournamentPhases, type TournamentPhase } from '@/domain/tournament/phases';
import { useTabQueryState } from '@/hooks/useTabQueryState';
import { useTournamentLifecycle } from '@/features/tournament-lifecycle/useTournamentLifecycle';
import { formatTournamentError } from '@/features/tournament-lifecycle/formatTournamentError';
import {
  dispatchReadyMatchesAction,
  updateBoardDispatchSettingsAction,
  addLiveBoardAction,
} from '@/app/dashboard/tournaments/actions';
import { LiveCommandBar } from '@/features/board-monitor/LiveCommandBar';
import { LiveSideNav, type LiveNavTab } from '@/features/board-monitor/LiveSideNav';
import { BoardMonitor } from '@/features/board-monitor/BoardMonitor';
import { TournamentBracket } from '@/features/tournament-bracket/TournamentBracket';
import { ManualPlayerManager } from '@/features/roster-manager/ManualPlayerManager';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import { ShareAccessDialog } from '@/features/tournament-details/ShareAccessDialog';
import { KnockoutAdvancementDialog } from '@/features/tournament-lifecycle/KnockoutAdvancementDialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RotateCcw, Trash2, AlertTriangle, Loader2, Tv } from '@/components/icons';
import type { DivisionItem } from '@/features/tournament-divisions/DivisionSwitcherBar';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

const VALID_TABS: readonly LiveNavTab[] = ['organizer', 'viewer', 'roster'] as const;

export interface LiveTournamentDashboardProps {
  tournament: TournamentRow;
  divisions: DivisionItem[];
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  initialPlayers: PlayerRow[];
  archivedPlayers?: PlayerRow[];
  configuredPhases: TournamentPhase[];
}

export function LiveTournamentDashboard({
  tournament,
  divisions,
  initialBoards,
  initialMatches,
  initialPlayers,
  archivedPlayers,
  configuredPhases,
}: LiveTournamentDashboardProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  // Navigation tab state (synced with ?tab= query parameter)
  const [currentTab, setCurrentTab] = useTabQueryState<LiveNavTab>({
    defaultValue: 'organizer',
    validTabs: VALID_TABS,
  });

  // Real-time boards and matches
  const {
    boards: liveBoards,
    matches: liveMatches,
    addBoard,
  } = useLiveBoardsAndMatches(tournament.id, initialBoards, initialMatches);

  // Real-time players synchronization
  const [livePlayers, setLivePlayers] = useState<PlayerRow[]>(initialPlayers || []);
  const livePlayersRef = useRef(livePlayers);

  useEffect(() => {
    setLivePlayers(initialPlayers || []);
  }, [initialPlayers]);

  useEffect(() => {
    livePlayersRef.current = livePlayers;
  }, [livePlayers]);

  useEffect(() => {
    return subscribeToPlayers<PlayerRow>(
      tournament.id,
      (id) => livePlayersRef.current.some((p) => p.id === id),
      (event) => {
        if (event.type === 'INSERT') {
          if (!event.row.deleted_at) {
            setLivePlayers((prev) => [...prev.filter((p) => p.id !== event.row.id), event.row]);
          }
        } else if (event.type === 'UPDATE') {
          if (event.row.deleted_at) {
            setLivePlayers((prev) => prev.filter((p) => p.id !== event.row.id));
          } else {
            setLivePlayers((prev) => {
              const exists = prev.some((p) => p.id === event.row.id);
              return exists
                ? prev.map((p) => (p.id === event.row.id ? event.row : p))
                : [...prev, event.row];
            });
          }
        } else if (event.type === 'DELETE') {
          setLivePlayers((prev) => prev.filter((p) => p.id !== event.id));
        }
      }
    );
  }, [tournament.id]);

  // Live timer for calculations
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 3000);
    return () => clearInterval(timer);
  }, []);

  // Dispatch and Auto-Assign Settings
  const [autoAssignBoards, setAutoAssignBoards] = useState(tournament.auto_assign_boards ?? true);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);

  const handleToggleAutoAssign = async () => {
    if (isUpdatingSettings) return;
    const nextVal = !autoAssignBoards;
    setAutoAssignBoards(nextVal);
    setIsUpdatingSettings(true);
    try {
      await updateBoardDispatchSettingsAction(tournament.id, { autoAssignBoards: nextVal });
    } catch {
      setAutoAssignBoards(!nextVal);
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const idleBoards = useMemo(() => liveBoards.filter((b) => b.status === 'idle'), [liveBoards]);

  const queue = useMemo(() => {
    return previewNextQueue(liveMatches, idleBoards, {
      dispatchMode: resolveDispatchMode(tournament.board_dispatch_mode as BoardDispatchMode),
      now: currentTime,
      totalBoardsCount: liveBoards.length,
      allBoardNumbers: liveBoards.map((b) => b.board_number),
      customGroupAssignments: (tournament.board_group_assignments ?? {}) as Record<number, number>,
    });
  }, [liveMatches, idleBoards, tournament.board_dispatch_mode, tournament.board_group_assignments, liveBoards, currentTime]);

  const readyMatchesCount = useMemo(() => queue.filter((q) => q.status === 'ready').length, [queue]);
  const dispatchCount = idleBoards.length > 0 && readyMatchesCount > 0 ? Math.min(idleBoards.length, readyMatchesCount) : 0;

  const handleDispatchReady = async () => {
    if (isDispatching || dispatchCount === 0) return;
    setIsDispatching(true);
    try {
      await dispatchReadyMatchesAction(tournament.id);
    } finally {
      setIsDispatching(false);
    }
  };

  // Remaining time estimate
  const estimate = useMemo(() => {
    return calculateTournamentRemainingTime({
      tournamentStatus: tournament.status || 'in_progress',
      gameMode: tournament.game_mode || '501',
      legsToWin: tournament.legs_to_win,
      totalBoardsCount: liveBoards.length,
      playerCount: livePlayers.length,
      phases: configuredPhases || [],
      matches: liveMatches,
      now: currentTime,
    });
  }, [tournament.status, tournament.game_mode, tournament.legs_to_win, liveBoards.length, livePlayers.length, configuredPhases, liveMatches, currentTime]);

  // Phase Progression and Rollback
  const parsedPhases = useMemo(() => parseTournamentPhases(tournament.phases), [tournament.phases]);
  const rollbackEligibility = useMemo(() => evaluatePhaseRollbackEligibility(liveMatches || []), [liveMatches]);
  const phaseProgress = useMemo(() => evaluatePhaseProgress(parsedPhases, liveMatches || []), [parsedPhases, liveMatches]);
  const isReadyToAdvance = phaseProgress.status === 'advance';

  // Lifecycle dialogs state & actions
  const lifecycle = useTournamentLifecycle(tournament.id);
  const [showAdvancementDialog, setShowAdvancementDialog] = useState(false);
  const [showShareAccessDialog, setShowShareAccessDialog] = useState(false);

  // Add board handler
  const handleAddBoard = async () => {
    try {
      const res = await addLiveBoardAction(tournament.id);
      if (res?.board) {
        addBoard(res.board);
      }
    } catch {
      // ignore
    }
  };

  // Keyboard shortcut "C" to dispatch ready matches
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'c' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      if (
        showShareAccessDialog ||
        showAdvancementDialog ||
        lifecycle.showResetDialog ||
        lifecycle.showDeleteDialog ||
        lifecycle.showRollbackPhaseDialog ||
        dispatchCount === 0 ||
        isDispatching
      ) {
        return;
      }
      e.preventDefault();
      handleDispatchReady();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const formattedActionError = lifecycle.actionError ? formatTournamentError(lifecycle.actionError, t) : null;

  return (
    <div className="flex flex-col min-h-screen w-full bg-background text-foreground">
      {/* 1. Global Site Top Bar (Full Width, standard consistency) */}
      <AppHeader
        fullWidth
        context={tournament.name}
        backHref="/dashboard"
        backLabel={t('backToDashboard')}
        showPlayerNav={false}
        isAuthenticated={true}
      >
        <Button asChild variant="outline" size="sm" className="h-9 rounded-xl border-border/60 px-3 text-xs gap-1.5 shadow-2xs">
          <Link href={`/tv/${tournament.id}`} target="_blank">
            <Tv className="size-4" />
            <span className="hidden sm:inline">{t('tvView')}</span>
          </Link>
        </Button>
      </AppHeader>

      {/* 2. Live Info & Controls Bar (Underneath Top Bar, full width) */}
      <LiveCommandBar
        tournamentId={tournament.id}
        tournamentName={tournament.name}
        divisions={divisions}
        estimate={estimate}
        autoAssignBoards={autoAssignBoards}
        isUpdatingSettings={isUpdatingSettings}
        onToggleAutoAssign={handleToggleAutoAssign}
        dispatchCount={dispatchCount}
        isDispatching={isDispatching}
        onDispatch={handleDispatchReady}
        isReadyToAdvance={isReadyToAdvance}
        onAdvance={() => setShowAdvancementDialog(true)}
        onOpenShareAccess={() => setShowShareAccessDialog(true)}
        onAddBoard={handleAddBoard}
        canRollback={rollbackEligibility.canRollback}
        onRollback={lifecycle.openRollbackPhaseDialog}
        onCancelTournament={lifecycle.openResetDialog}
        onDeleteTournament={lifecycle.openDeleteDialog}
      />

      {/* 3. Main Shell Layout: Left Side Navigation Rail + Active Tab View */}
      <div className="flex w-full flex-1 min-h-[calc(100vh-7rem)]">
        {/* Left Side Navigation (Desktop Sticky Rail + Mobile Bottom Bar) */}
        <LiveSideNav
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          tournamentId={tournament.id}
        />

        {/* Tab Content Canvas */}
        <main className="flex-1 min-w-0 p-3 sm:p-5 md:p-6 pb-20 sm:pb-8 flex flex-col">
          {/* TAB 1: Live Boards Monitor */}
          {currentTab === 'organizer' && (
            <div className="w-full min-w-0 animate-in fade-in duration-150">
              <BoardMonitor
                tournamentId={tournament.id}
                tournamentName={tournament.name}
                tournamentPassword={tournament.password}
                tournamentStatus={tournament.status}
                gameMode={tournament.game_mode}
                phases={configuredPhases}
                initialBoards={initialBoards}
                matches={initialMatches}
                players={livePlayers}
                legsToWin={tournament.legs_to_win}
                initialAutoAssignBoards={tournament.auto_assign_boards ?? true}
                initialBoardDispatchMode={tournament.board_dispatch_mode}
                initialGroupAssignments={(tournament.board_group_assignments ?? {}) as Record<number, number>}
                boards={liveBoards}
                matchesList={liveMatches}
                onAddBoardExternal={handleAddBoard}
              />
            </div>
          )}

          {/* TAB 2: Live Bracket & Matches */}
          {currentTab === 'viewer' && (
            <div className="w-full min-w-0 animate-in fade-in duration-150">
              <TournamentBracket
                tournamentId={tournament.id}
                tournamentStatus={tournament.status}
                legsToWin={tournament.legs_to_win}
                gameMode={tournament.game_mode}
                initialMatches={liveMatches}
                phases={configuredPhases}
                players={livePlayers}
                boards={liveBoards}
                isVisible={true}
              />
            </div>
          )}

          {/* TAB 3: Player Roster & Attendance */}
          {currentTab === 'roster' && (
            <div className="w-full min-w-0 animate-in fade-in duration-150">
              <ManualPlayerManager
                tournamentId={tournament.id}
                players={livePlayers}
                archivedPlayers={archivedPlayers}
                maxPlayers={tournament.max_players}
                isOpen={false}
                tournamentStatus={tournament.status}
                requiresFee={tournament.requires_fee ?? true}
                entryFeeAmount={tournament.entry_fee_amount}
                registrationFields={parseRegistrationFieldsJson(tournament.registration_fields)}
                teamFormat={(tournament.team_format as 'singles' | 'doubles') ?? 'singles'}
                doublesRegistrationMode={tournament.doubles_registration_mode as 'pairs_only' | 'open_individuals'}
              />
            </div>
          )}
        </main>
      </div>

      {/* 3. Overlays & Dialogs */}
      {/* Share & Access Dialog */}
      <ShareAccessDialog
        open={showShareAccessDialog}
        onOpenChange={setShowShareAccessDialog}
        tournamentId={tournament.id}
        tournamentName={tournament.name}
        tournamentPassword={tournament.password}
        publicSlug={tournament.public_slug}
        isPrivate={Boolean(tournament.is_private)}
      />

      {/* Reset Tournament Confirmation Dialog */}
      <Dialog open={lifecycle.showResetDialog} onOpenChange={lifecycle.setShowResetDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => lifecycle.setShowResetDialog(false)}>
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
              disabled={lifecycle.isResetting}
              onClick={() => lifecycle.setShowResetDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={lifecycle.isResetting}
              onClick={lifecycle.reset}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm bg-amber-600 hover:bg-amber-600/90 text-white font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {lifecycle.isResetting ? (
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

      {/* Delete Tournament Confirmation Dialog */}
      <Dialog open={lifecycle.showDeleteDialog} onOpenChange={lifecycle.setShowDeleteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => lifecycle.setShowDeleteDialog(false)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <Trash2 className="size-5 text-destructive shrink-0" />
              <span>{t('deleteTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('deleteDesc', { name: tournament.name })}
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
              disabled={lifecycle.isDeleting}
              onClick={() => lifecycle.setShowDeleteDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={lifecycle.isDeleting}
              onClick={lifecycle.remove}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {lifecycle.isDeleting ? (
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
              size="sm"
              disabled={lifecycle.isRollingBackPhase}
              onClick={lifecycle.rollbackPhase}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm bg-amber-600 hover:bg-amber-600/90 text-white font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              {lifecycle.isRollingBackPhase ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('rollbackPhase')}...</span>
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
          tournamentId={tournament.id}
          phases={parsedPhases}
          matches={liveMatches || []}
          players={livePlayers || []}
        />
      )}
    </div>
  );
}
