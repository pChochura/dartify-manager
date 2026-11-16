'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AppHeader } from '@/components/AppHeader';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
import { subscribeToPlayers, fetchTournamentPlayersClient } from '@/lib/supabase/realtime';
import { usePageRestorationSync } from '@/hooks/usePageRestorationSync';
import { calculateTournamentRemainingTime, formatEstimatedTimeDisplay } from '@/domain/tournament/remaining-time';
import { previewNextQueue, resolveDispatchMode, type BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { evaluatePhaseProgress, evaluatePhaseRollbackEligibility } from '@/domain/tournament/phase-progression';
import { parseTournamentPhases, type TournamentPhase } from '@/domain/tournament/phases';
import { computeBracketMetrics } from '@/domain/tournament/bracket-metrics';
import { calculateStructurePreview } from '@/domain/tournament/structure-preview';
import { type DraftGenerationMode } from '@/domain/tournament/seeding';
import { useTabQueryState } from '@/hooks/useTabQueryState';
import { useTournamentLifecycle } from '@/features/tournament-lifecycle/useTournamentLifecycle';
import { formatTournamentError } from '@/features/tournament-lifecycle/formatTournamentError';
import {
  TournamentDraftProvider,
  useTournamentDraftSafe,
} from '@/features/tournament-lifecycle/TournamentDraftContext';
import { StartTournamentDialog } from '@/features/tournament-lifecycle/StartTournamentDialog';
import { PreStartSetupView } from '@/features/tournament-details/PreStartSetupView';
import { StartTournamentDraftCanvas } from '@/features/tournament-lifecycle/StartTournamentDraftCanvas';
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
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RotateCcw, Trash2, AlertTriangle, Loader2, Tv } from '@/components/icons';
import { QuickScoreReconciliationDialog } from '@/features/manage-match/QuickScoreReconciliationDialog';
import { exportNakkaTournamentAction } from '@/app/actions/nakka';
import { isNakkaLiveTournament } from '@/domain/integrations/nakka/live-sync';
import { useNakkaLiveSync } from '@/hooks/useNakkaLiveSync';
import { NakkaLiveInfoBanner } from '@/components/NakkaLiveInfoBanner';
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
  initialDraftMode?: DraftGenerationMode;
}

export function LiveTournamentDashboard({
  tournament,
  divisions,
  initialBoards,
  initialMatches,
  initialPlayers,
  archivedPlayers,
  configuredPhases,
  initialDraftMode,
}: LiveTournamentDashboardProps) {
  return (
    <TournamentDraftProvider
      tournamentId={tournament.id}
      tournamentStatus={tournament.status}
      bracketType={tournament.bracket_type}
      phases={tournament.phases}
      initialPlayers={initialPlayers}
      teamFormat={(tournament.team_format as 'singles' | 'doubles') ?? 'singles'}
      initialDraftMode={initialDraftMode}
    >
      <LiveTournamentDashboardInner
        tournament={tournament}
        divisions={divisions}
        initialBoards={initialBoards}
        initialMatches={initialMatches}
        initialPlayers={initialPlayers}
        archivedPlayers={archivedPlayers}
        configuredPhases={configuredPhases}
      />
    </TournamentDraftProvider>
  );
}

function LiveTournamentDashboardInner({
  tournament,
  divisions,
  initialBoards,
  initialMatches,
  initialPlayers,
  archivedPlayers,
  configuredPhases,
}: Omit<LiveTournamentDashboardProps, 'initialDraftMode'>) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const isOpen = tournament.status === 'open';

  // Navigation tab state (synced with ?tab= query parameter)
  // On open: default to 'viewer' (Draw & Bracket), otherwise 'organizer' (Boards)
  const defaultTab: LiveNavTab = isOpen ? 'viewer' : 'organizer';
  const [currentTab, setCurrentTab] = useTabQueryState<LiveNavTab>({
    defaultValue: defaultTab,
    validTabs: VALID_TABS,
  });

  // Draft Context integration
  const draft = useTournamentDraftSafe();

  // Real-time boards and matches
  const {
    boards: liveBoards,
    matches: liveMatches,
    updateBoard,
    updateMatch,
    addBoard,
    reconcile,
    lanConnectedCount,
  } = useLiveBoardsAndMatches(tournament.id, initialBoards, initialMatches, true);

  const isNakkaLive = isNakkaLiveTournament(tournament, liveMatches);
  const { isSyncing } = useNakkaLiveSync({
    tournamentId: tournament.id,
    isNakkaLive,
  });

  // Real-time players synchronization
  const [livePlayers, setLivePlayers] = useState<PlayerRow[]>(initialPlayers || []);
  const livePlayersRef = useRef(livePlayers);

  const reconcilePlayers = useCallback(async () => {
    try {
      const fresh = await fetchTournamentPlayersClient(tournament.id);
      if (fresh) {
        setLivePlayers(fresh);
      }
    } catch {
      // background network blip
    }
  }, [tournament.id]);

  usePageRestorationSync({
    onRestore: reconcilePlayers,
  });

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
      },
      () => {
        void reconcilePlayers();
      }
    );
  }, [tournament.id, reconcilePlayers]);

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
  const [showQuickScoreDialog, setShowQuickScoreDialog] = useState(false);
  const [isExportingNakka, setIsExportingNakka] = useState(false);

  const handleExportNakka = async () => {
    setIsExportingNakka(true);
    try {
      const res = await exportNakkaTournamentAction(tournament.id);
      if (res.payload) {
        const jsonStr = JSON.stringify(res.payload, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = res.filename || `nakka_export_${tournament.id}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } finally {
      setIsExportingNakka(false);
    }
  };

  const handleToggleAutoAssign = async () => {
    if (isUpdatingSettings) return;
    const nextVal = !autoAssignBoards;
    setAutoAssignBoards(nextVal);
    setIsUpdatingSettings(true);
    try {
      await updateBoardDispatchSettingsAction(tournament.id, { autoAssignBoards: nextVal });
      if (nextVal) {
        await reconcile();
      }
    } catch {
      setAutoAssignBoards(!nextVal);
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const idleBoards = useMemo(
    () => liveBoards.filter((b) => b.status === 'idle' || b.status === 'available'),
    [liveBoards]
  );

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
      const res = await dispatchReadyMatchesAction(tournament.id);
      if (res?.allocations && res.allocations.length > 0) {
        for (const alloc of res.allocations) {
          updateBoard(alloc.boardId, (b) => ({
            ...b,
            status: 'calling',
            current_match_id: alloc.matchId,
          }));
          updateMatch(alloc.matchId, (m) => ({
            ...m,
            status: 'calling',
            board_id: alloc.boardId,
          }));
        }
      }
      await reconcile();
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
  const parsedPhases = useMemo(() => {
    const parsed = parseTournamentPhases(tournament.phases);
    return parsed.length > 0 ? parsed : configuredPhases;
  }, [tournament.phases, configuredPhases]);
  const rollbackEligibility = useMemo(() => evaluatePhaseRollbackEligibility(liveMatches || []), [liveMatches]);
  const phaseProgress = useMemo(() => evaluatePhaseProgress(parsedPhases, liveMatches || []), [parsedPhases, liveMatches]);
  const isReadyToAdvance = !isOpen && phaseProgress.status === 'advance';

  // Lifecycle dialogs state & actions
  const lifecycle = useTournamentLifecycle(tournament.id);
  const [showAdvancementDialog, setShowAdvancementDialog] = useState(false);
  const [showShareAccessDialog, setShowShareAccessDialog] = useState(false);

  // Pre-start Start Tournament metrics & calculations
  const confirmedCount = draft ? draft.confirmedCount : livePlayers.length;
  const unconfirmedCount = draft ? draft.unconfirmedCount : 0;
  const canStart = draft ? draft.canStart : confirmedCount >= 2;
  const isConfirmingAll = draft ? draft.isConfirmingAll : false;
  const handleConfirmAll = draft ? draft.handleConfirmAll : async () => {};

  const { bracketSize, byes, firstRoundMatches: r1Matches } = computeBracketMetrics(confirmedCount);

  const structurePreview = useMemo(() => {
    return calculateStructurePreview({
      playerCount: Math.max(2, confirmedCount),
      boardsCount: Math.max(1, liveBoards.length || 1),
      phases: configuredPhases,
      baseGameMode: tournament.game_mode || '501',
      baseLegsToWin: tournament.legs_to_win || 2,
    });
  }, [confirmedCount, liveBoards.length, configuredPhases, tournament.game_mode, tournament.legs_to_win]);

  const estimatedTimeString = confirmedCount >= 2
    ? formatEstimatedTimeDisplay(structurePreview.pacing.estimatedMinutes)
    : '—';

  const handleConfirmAndStart = async () => {
    const isGroupStage =
      configuredPhases[0]?.format === 'groups' ||
      configuredPhases[0]?.format === 'round_robin' ||
      tournament.bracket_type === 'groups' ||
      tournament.bracket_type === 'round_robin';

    if (isGroupStage && (draft?.customGroups.length ?? 0) > 0) {
      const orderedPlayerIds = draft!.customGroups.flatMap((g) => g.players.map((p) => p.id));
      const customGroupIds = draft!.customGroups.map((g) => g.players.map((p) => p.id));
      await lifecycle.start({ orderedPlayerIds, customGroups: customGroupIds });
    } else if (draft?.orderedPlayers && draft.orderedPlayers.length > 0) {
      const orderedPlayerIds = draft.orderedPlayers.map((p) => p.id);
      await lifecycle.start({ orderedPlayerIds });
    } else {
      await lifecycle.start();
    }
    await reconcile();
  };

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

  // Keyboard shortcut "C" to dispatch ready matches (live only)
  useEffect(() => {
    if (isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'c' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      if (
        showShareAccessDialog ||
        showAdvancementDialog ||
        lifecycle.showStartDialog ||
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
    <div className="flex flex-col min-h-screen w-full max-w-full min-w-0 overflow-x-clip bg-background text-foreground">
      {/* 1. Global Site Top Bar (Full Width, standard consistency) */}
      <AppHeader
        fullWidth
        context={tournament.name}
        backHref="/dashboard"
        backLabel={t('backToDashboard')}
        showPlayerNav={false}
        isAuthenticated={true}
      >
        <div className="flex items-center gap-1.5">
          <Button asChild variant="outline" size="sm" className="h-9 rounded-xl border-border/60 px-3 text-xs gap-1.5 shadow-2xs">
            <Link href={`/tv/${tournament.id}`} target="_blank">
              <Tv className="size-4" />
              <span className="hidden sm:inline">{t('tvView')}</span>
            </Link>
          </Button>
        </div>
      </AppHeader>

      {isNakkaLive && (
        <div className="px-4 sm:px-6 pt-3">
          <NakkaLiveInfoBanner isSyncing={isSyncing} />
        </div>
      )}

      {/* 2. Live Info & Controls Bar (Underneath Top Bar, full width) */}
      <LiveCommandBar
        tournamentId={tournament.id}
        tournamentName={tournament.name}
        status={tournament.status}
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
        confirmedCount={confirmedCount}
        unconfirmedCount={unconfirmedCount}
        eligibleCount={draft?.players.length ?? livePlayers.length}
        canStart={canStart}
        isStarting={lifecycle.isStarting}
        isConfirmingAll={isConfirmingAll}
        onConfirmAll={handleConfirmAll}
        onStartTournament={lifecycle.openStartDialog}
        onOpenShareAccess={() => setShowShareAccessDialog(true)}
        lanConnectedCount={lanConnectedCount}
        onAddBoard={handleAddBoard}
        onQuickScoreEntry={() => setShowQuickScoreDialog(true)}
        onExportNakka={handleExportNakka}
        isExportingNakka={isExportingNakka}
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
          unconfirmedCount={isOpen ? unconfirmedCount : undefined}
          isSettingsLocked={tournament.status === 'completed' || tournament.status === 'cancelled'}
        />

        {/* Tab Content Canvas */}
        <main className="flex-1 w-full max-w-full min-w-0 p-3 sm:p-5 md:p-6 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:pb-8 flex flex-col overflow-x-clip">
          {/* TAB 1: Boards (Setup & Venue Boards on open; Live Board Monitor on in_progress) */}
          {currentTab === 'organizer' && (
            <div className="w-full min-w-0 animate-in fade-in duration-150">
              {isOpen ? (
                <PreStartSetupView
                  tournament={tournament}
                  configuredPhases={configuredPhases}
                  initialBoards={liveBoards}
                />
              ) : (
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
                  onUpdateBoardExternal={updateBoard}
                  onUpdateMatchExternal={updateMatch}
                />
              )}
            </div>
          )}

          {/* TAB 2: Bracket & Matches (Draw & Seeding Canvas on open; Live Bracket on in_progress) */}
          {currentTab === 'viewer' && (
            <div className="w-full min-w-0 animate-in fade-in duration-150">
              {isOpen ? (
                <StartTournamentDraftCanvas
                  players={(draft?.players as PlayerRow[]) ?? livePlayers}
                  confirmedPlayers={(draft?.confirmedPlayers as PlayerRow[]) ?? []}
                  bracketType={tournament.bracket_type}
                  phases={tournament.phases}
                  orderedPlayers={draft?.orderedPlayers ?? []}
                  onOrderedPlayersChange={draft?.setOrderedPlayers ?? (() => {})}
                  draftMode={draft?.draftMode ?? 'random'}
                  onDraftModeChange={draft?.setDraftMode ?? (() => {})}
                  groups={draft?.customGroups ?? []}
                  onGroupsChange={draft?.setCustomGroups ?? (() => {})}
                  teamFormat={(tournament.team_format as 'singles' | 'doubles') ?? 'singles'}
                  maxPlayers={tournament.max_players}
                />
              ) : (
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
                  maxPlayers={tournament.max_players}
                />
              )}
            </div>
          )}

          {/* TAB 3: Player Roster & Attendance */}
          {currentTab === 'roster' && (
            <div className="w-full min-w-0 animate-in fade-in duration-150">
              <ManualPlayerManager
                tournamentId={tournament.id}
                players={(draft?.players as PlayerRow[]) ?? livePlayers}
                archivedPlayers={archivedPlayers}
                maxPlayers={tournament.max_players}
                isOpen={isOpen}
                tournamentStatus={tournament.status}
                requiresFee={tournament.requires_fee ?? true}
                entryFeeAmount={tournament.entry_fee_amount}
                registrationFields={parseRegistrationFieldsJson(tournament.registration_fields)}
                teamFormat={(tournament.team_format as 'singles' | 'doubles') ?? 'singles'}
                doublesRegistrationMode={(tournament.doubles_registration_mode as 'pairs_only' | 'open_individuals') ?? 'pairs_only'}
                matches={liveMatches || []}
                phases={configuredPhases}
              />
            </div>
          )}
        </main>
      </div>

      {/* 4. Overlays & Dialogs */}
      {/* Start Tournament Confirmation Dialog (Pre-Start) */}
      <StartTournamentDialog
        open={lifecycle.showStartDialog}
        onOpenChange={lifecycle.setShowStartDialog}
        confirmedCount={confirmedCount}
        unconfirmedCount={unconfirmedCount}
        canStart={canStart}
        isStarting={lifecycle.isStarting}
        isConfirmingAll={isConfirmingAll}
        onConfirmAll={handleConfirmAll}
        onConfirmAndStart={handleConfirmAndStart}
        actionError={formattedActionError}
        startsAt={tournament.starts_at}
        bracketSize={bracketSize}
        byes={byes}
        r1Matches={r1Matches}
        estimatedTimeString={estimatedTimeString}
      />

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
        <DialogContent size="sm">
          <DialogHeader
            icon={<RotateCcw className="size-5 text-muted-foreground shrink-0" />}
            title={t('cancelStartedTitle')}
            onClose={() => lifecycle.setShowResetDialog(false)}
          />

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
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={lifecycle.isResetting}
              onClick={lifecycle.reset}
              className="gap-1.5"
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
        <DialogContent size="sm">
          <DialogHeader
            icon={<Trash2 className="size-5 text-destructive shrink-0" />}
            title={t('deleteTitle')}
            onClose={() => lifecycle.setShowDeleteDialog(false)}
          />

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
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={lifecycle.isDeleting}
              onClick={lifecycle.remove}
              className="gap-1.5"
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
        <DialogContent size="sm">
          <DialogHeader
            icon={<RotateCcw className="size-5 text-muted-foreground shrink-0" />}
            title={t('rollbackPhaseConfirmTitle')}
            description={t('rollbackPhaseConfirmNotice')}
            onClose={() => lifecycle.setShowRollbackPhaseDialog(false)}
          />

          {formattedActionError && (
            <DialogBody className="pt-0">
              <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{formattedActionError}</span>
              </div>
            </DialogBody>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={lifecycle.isRollingBackPhase}
              onClick={() => lifecycle.setShowRollbackPhaseDialog(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={lifecycle.isRollingBackPhase}
              onClick={lifecycle.rollbackPhase}
              className="gap-1.5"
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
          onSuccess={() => void reconcilePlayers()}
        />
      )}

      {/* Quick Paper Score Reconciliation Dialog */}
      <QuickScoreReconciliationDialog
        isOpen={showQuickScoreDialog}
        onClose={() => setShowQuickScoreDialog(false)}
        tournamentId={tournament.id}
        matches={liveMatches || []}
        players={livePlayers || []}
      />
    </div>
  );
}
