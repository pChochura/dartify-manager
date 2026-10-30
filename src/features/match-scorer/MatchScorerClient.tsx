'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { PlayerScoreCard } from '@/features/match-scorer/PlayerScoreCard';
import { MatchStatsPanel } from '@/features/match-scorer/MatchStatsPanel';
import { LegScoreGrid } from '@/features/match-scorer/LegScoreGrid';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import { useMatchScorer } from '@/features/match-scorer/useMatchScorer';
import { useMatchKeyboardInput } from '@/features/match-scorer/useMatchKeyboardInput';
import { SimpleScorerView } from '@/features/match-scorer/SimpleScorerView';
import { useScorerViewMode } from '@/features/match-scorer/useScorerViewMode';
import type { ThrowRow } from '@/app/match/actions';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { TooltipGuide } from '@/components/ui/tooltip';
import { useDismissOnBack } from '@/hooks/useDismissOnBack';
import { lockPageScroll } from '@/lib/browser/scroll-lock';
import { GroupStandingsDialog } from '@/features/group-stage/GroupStandingsDialog';
import { StationNextMatchStrip } from '@/features/board-station/StationNextMatchStrip';
import { derivePlayerInPlayState, type GroupOverview } from '@/domain/tournament/player-in-play';
import { cn } from '@/lib/utils';
import { getGroupStandings } from '@/domain/tournament/phase-engine';
import type { BoardDispatchMode } from '@/domain/tournament/board-allocation';
import { parseTournamentPhases, createDefaultTournamentPhases } from '@/domain/tournament/phases';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import {
  Trophy,
  ArrowLeft,
  RotateCcw,
  Delete,
  Check,
  AlertTriangle,
  History,
  ChevronRight,
  Loader2,
  Target,
  X,
  BarChart2,
  Play,
  Menu,
  LayoutGrid,
  Tv,
  Undo2,
  WifiOff,
  Eye,
} from '@/components/icons';
import { TakeOverScoringDialog } from '@/features/match-scorer/TakeOverScoringDialog';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

interface MatchScorerClientProps {
  initialMatch: MatchRow;
  tournament: TournamentRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  referee?: PlayerRow | null;
  board: BoardRow | null;
  initialThrows: ThrowRow[];
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
  backHref?: string;
  returnHref?: string;
  onMatchFinalized?: () => void;
}

export function MatchScorerClient({
  initialMatch,
  tournament,
  player1,
  player2,
  referee,
  board,
  initialThrows,
  tournamentMatches,
  tournamentPlayers,
  tournamentBoards,
  backHref,
  returnHref,
  onMatchFinalized,
}: MatchScorerClientProps) {
  const router = useRouter();
  const t = useTranslations('MatchScorer');
  const tGroup = useTranslations('GroupStage');
  const tCommon = useTranslations('Common');
  const [showGroupStandings, setShowGroupStandings] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const { mode: viewMode, isMobile, setPreference } = useScorerViewMode();
  const isSimpleView = viewMode === 'simple';

  // Close menu sheet on back button / swipe gesture
  useDismissOnBack({
    isOpen: mobileMenuOpen,
    onDismiss: () => setMobileMenuOpen(false),
  });

  // Close mobile menu on Escape and lock body scroll
  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const unlockScroll = lockPageScroll();
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unlockScroll();
    };
  }, [mobileMenuOpen]);

  const fallbackHref = React.useMemo(() => {
    if (backHref) return backHref;
    if (tournament.public_slug) return `/join/${tournament.public_slug}`;
    return `/dashboard/tournaments/${tournament.id}`;
  }, [backHref, tournament.public_slug, tournament.id]);

  const handleBack = (e: React.MouseEvent) => {
    if (backHref) return;
    if (typeof window !== 'undefined' && window.history.length > 1) {
      e.preventDefault();
      router.back();
    }
  };

  const phases = React.useMemo(() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length ? stored : createDefaultTournamentPhases('single_elimination', tournament.max_players);
  }, [tournament.phases, tournament.max_players]);

  const playerInPlayState = React.useMemo(() => {
    if (!tournamentMatches || tournamentMatches.length === 0 || !player1) return null;
    return derivePlayerInPlayState(
      player1.id,
      tournament,
      tournamentMatches,
      tournamentPlayers || [],
      tournamentBoards || [],
      phases
    );
  }, [player1, tournament, tournamentMatches, tournamentPlayers, tournamentBoards, phases]);

  const allGroupOverviews = React.useMemo<GroupOverview[]>(() => {
    if (playerInPlayState?.allGroups && playerInPlayState.allGroups.length > 0) {
      return playerInPlayState.allGroups;
    }
    if (!tournamentMatches || tournamentMatches.length === 0) return [];
    const groupMatches = tournamentMatches.filter((m) => m.group_number != null);
    if (groupMatches.length === 0) return [];

    const distinctGroups = Array.from(new Set(groupMatches.map((m) => m.group_number!))).sort((a, b) => a - b);
    const maxGroup = Math.max(...distinctGroups, 1);
    const standingsByGroup = getGroupStandings(groupMatches, tournamentPlayers || [], maxGroup);

    return distinctGroups.map((gNum) => ({
      groupNumber: gNum,
      standings: standingsByGroup[gNum - 1] ?? [],
      matches: groupMatches.filter((m) => m.group_number === gNum),
    }));
  }, [playerInPlayState, tournamentMatches, tournamentPlayers]);

  const hasGroups = allGroupOverviews.length > 0 || initialMatch.group_number != null;
  const {
    match,
    throws,
    legsToWin,
    inputScore,
    isSubmitting,
    isUndoing,
    isFinalizing,
    isStartingMatch,
    isReopeningMatch,
    isResettingMatch,
    showResetDialog,
    setShowResetDialog,
    handleResetMatch,
    isOffline,
    offlineQueueCount,
    isSyncingQueue,
    syncOfflineQueue,
    errorMessage,
    bustAlert,
    legWonData,
    setLegWonData,
    matchWonData,
    showHistory,
    setShowHistory,
    showStats,
    setShowStats,
    p1Stats,
    p2Stats,
    isDoubles,
    activeThrowerSlot,
    p1AStats,
    p1BStats,
    p2AStats,
    p2BStats,
    isP1Active,
    previewCalculation,
    p1Checkout,
    p2Checkout,
    handleDigitPress,
    handleClear,
    handleBackspace,
    handleQuickScore,
    handleSubmitScore,
    handleManualBust,
    handleUndo,
    handleEditThrow,
    handleStartMatch,
    handleFinalizeMatch,
    handleReopenMatch,
    maxTurnsPerLeg,
    currentRoundNumber,
    showStarterResolver,
    isSettingStarter,
    handleSetStarter,
    drawTiebreakerData,
    isResolvingTiebreaker,
    handleResolveDraw,
    isViewerMode,
    activeStationName,
    showTakeOverDialog,
    setShowTakeOverDialog,
    isTakingOver,
    handleTakeOverScoring,
  } = useMatchScorer({
    initialMatch,
    tournament,
    player1,
    player2,
    initialThrows,
    returnHref,
    onMatchFinalized,
  });

  // Physical keyboard input handling (digits, backspace, clear, submit, undo, bust)
  useMatchKeyboardInput({
    enabled: true,
    inputScore,
    isSubmitting,
    isUndoing,
    isFinalizing,
    isMatchCompleted: match.status === 'completed',
    canUndo: throws.length > 0,
    isModalOpen: Boolean(showGroupStandings || showStats || showHistory || matchWonData || mobileMenuOpen || showStarterResolver || drawTiebreakerData),
    hasLegWonData: Boolean(legWonData),
    onDigitPress: handleDigitPress,
    onBackspace: handleBackspace,
    onClear: handleClear,
    onSubmitScore: handleSubmitScore,
    onManualBust: handleManualBust,
    onUndo: () => handleUndo(),
    onUndoToInput: () => handleUndo(true),
    onDismissLegWon: () => setLegWonData(null),
  });

  // Selected leg for leg score grids (synced with active leg)
  const [selectedLeg, setSelectedLeg] = React.useState<number>(initialMatch.current_leg);

  React.useEffect(() => {
    setSelectedLeg(match.current_leg);
  }, [match.current_leg]);

  const startingScore = getStartingScore(match.game_mode || tournament.game_mode || '501');

  // Common dart turn score presets (organized into 5x2 grid for quick, zero-scroll access)
  const quickScorePresets = [26, 41, 45, 60, 81, 85, 100, 140, 180, 0];

  return (
    <div className="h-[100dvh] max-h-[100dvh] bg-transparent text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-hidden font-sans relative z-10 pl-safe pr-safe [&_*]:shadow-none">
      {/* FLOATING FIXED BUST NOTIFICATION (ZERO LAYOUT DISPLACEMENT) */}
      {bustAlert && (
        <div className="fixed top-[calc(0.75rem+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-50 pointer-events-none motion-safe:animate-in motion-safe:fade-in">
          <div className="px-4 py-2 rounded-full bg-destructive text-destructive-foreground text-xs sm:text-sm font-bold flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              {t('bustTitle')} {t('bustAlert', { score: bustAlert.restoredScore })}
            </span>
          </div>
        </div>
      )}

      {/* FLOATING FIXED ERROR ALERT */}
      {errorMessage && !bustAlert && (
        <div className="fixed top-[calc(0.75rem+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-50 pointer-events-none motion-safe:animate-in motion-safe:fade-in">
          <div className="px-4 py-2 rounded-full bg-destructive text-destructive-foreground text-xs sm:text-sm font-bold flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      {/* 1. FLAT INTENTIONAL HEADER */}
      <header className="min-h-[calc(3.5rem+env(safe-area-inset-top,0px))] pt-[calc(0.35rem+env(safe-area-inset-top,0px))] pb-1.5 sm:pb-2 border-b border-border/70 bg-card/40 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl text-xs sm:text-sm font-semibold hover:bg-muted/40 shrink-0 gap-1.5"
          >
            <Link href={fallbackHref} onClick={handleBack}>
              <ArrowLeft className="size-4 shrink-0 rtl:-scale-x-100" />
              <span className="truncate">
                {board ? t('board', { number: board.board_number }) : t('title')}
              </span>
            </Link>
          </Button>

          <span className="text-muted-foreground/40 text-xs sm:text-sm shrink-0">•</span>

          <span className="text-xs sm:text-sm font-mono font-semibold text-muted-foreground truncate">
            {t('leg', { current: match.current_leg })} ({t('firstToLegs', { count: legsToWin })})
          </span>

          {maxTurnsPerLeg && (
            <>
              <span className="text-muted-foreground/40 text-xs sm:text-sm shrink-0">•</span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full font-mono text-[11px] font-bold border transition-colors shrink-0",
                  currentRoundNumber >= maxTurnsPerLeg
                    ? "border-amber-500/50 bg-amber-500/10 text-amber-500 animate-pulse"
                    : "border-border/40 bg-muted/20 text-muted-foreground"
                )}
              >
                {t('roundProgress', { current: currentRoundNumber, max: maxTurnsPerLeg })}
              </span>
            </>
          )}

          {referee && (
            <>
              <span className="text-muted-foreground/40 text-xs sm:text-sm hidden md:inline shrink-0">•</span>
              <Link
                href={`/player/${referee.user_id || referee.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/10 hover:bg-primary/20 px-2.5 py-0.5 rounded-lg border border-primary/20 shrink-0 hover:underline transition-all"
                title={referee.nickname}
              >
                <span>{t('referee', { name: referee.nickname })}</span>
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Silent Offline / Background Sync Indicator */}
          {(isOffline || offlineQueueCount > 0) && (
            <TooltipGuide
              content={
                isSyncingQueue
                  ? t('syncingThrows', { count: offlineQueueCount })
                  : isOffline
                  ? t('offlineBanner')
                  : t('pendingSyncBanner', { count: offlineQueueCount })
              }
            >
              <div
                onClick={!isOffline && offlineQueueCount > 0 && !isSyncingQueue ? syncOfflineQueue : undefined}
                className={`h-9 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                  isOffline
                    ? 'border-destructive/40 bg-destructive/10 text-destructive'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                }`}
                role="status"
              >
                {isSyncingQueue ? (
                  <Loader2 className="size-3.5 animate-spin text-amber-500" />
                ) : isOffline ? (
                  <WifiOff className="size-3.5 text-destructive" />
                ) : (
                  <RotateCcw className="size-3.5 text-amber-500" />
                )}
                <span className="font-mono text-[11px] font-bold">
                  {offlineQueueCount > 0 ? offlineQueueCount : ''}
                </span>
              </div>
            </TooltipGuide>
          )}

          {/* Calling State Start CTA */}
          {match.status === 'calling' && (
            <Button
              type="button"
              size="sm"
              onClick={handleStartMatch}
              disabled={isStartingMatch}
              className="h-9 px-3 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1.5 enabled:active:scale-[0.96] transition-all shrink-0 cursor-pointer animate-pulse"
            >
              {isStartingMatch ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Play className="size-3.5 fill-current" />
              )}
              <span>{t('startMatch')}</span>
            </Button>
          )}

          {/* Quick Option 1: Match Stats */}
          <TooltipGuide content={t('matchStats')}>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setShowStats(true)}
              aria-label={t('matchStats')}
              className="h-9 w-9 rounded-xl border-border/60 bg-card/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
            >
              <BarChart2 className="size-4" />
            </Button>
          </TooltipGuide>

          {/* Quick Option 2: Group Standings Overlay Button (Always available if tournament has groups) */}
          {hasGroups && (
            <TooltipGuide content={tGroup('viewStandingsBtn')}>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setShowGroupStandings(true)}
                aria-label={tGroup('viewStandingsBtn')}
                className="h-9 w-9 rounded-xl border-border/60 bg-card/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
              >
                <Trophy className="size-4 text-primary" />
              </Button>
            </TooltipGuide>
          )}

          {/* Quick Option 3: Throw History */}
          <TooltipGuide content={t('history')}>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setShowHistory(true)}
              aria-label={t('history')}
              className="h-9 w-9 rounded-xl border-border/60 bg-card/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
            >
              <History className="size-4" />
            </Button>
          </TooltipGuide>

          {!isMobile && (
            <TooltipGuide content={isSimpleView ? t('classicView') : t('simpleView')}>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setPreference(isSimpleView ? 'classic' : 'simple')}
                aria-label={isSimpleView ? t('classicView') : t('simpleView')}
                aria-pressed={isSimpleView}
                className="h-9 w-9 rounded-xl border-border/60 bg-card/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
              >
                <LayoutGrid className="size-4" />
              </Button>
            </TooltipGuide>
          )}

          {/* Menu Button (All Screen Sizes) */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setMobileMenuOpen(true)}
            className="h-9 w-9 rounded-xl border-border/60 bg-card/30 hover:bg-card/70 text-foreground"
            aria-label={t('menu')}
          >
            <Menu className="size-4" />
          </Button>
        </div>
      </header>

      {/* Viewer / Spectator Mode Banner */}
      {isViewerMode && (
        <div className="bg-amber-500/10 border-b border-amber-500/25 px-3 sm:px-4 py-2 flex items-center justify-between gap-3 text-xs shrink-0 select-none animate-in fade-in-0 duration-150">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="size-4 text-amber-500 shrink-0" />
            <span className="text-foreground truncate font-medium">
              {t('viewerModeBanner', { stationName: activeStationName || t('anotherDevice') })}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => setShowTakeOverDialog(true)}
            className="h-7 px-3 text-xs font-bold rounded-lg shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer enabled:active:scale-[0.97]"
          >
            {t('takeOver')}
          </Button>
        </div>
      )}

      {/* 2. ALWAYS-VISIBLE STATION NEXT MATCH STRIP (RESERVED ZERO-SHIFT SLOT) */}
      <StationNextMatchStrip
        board={board}
        currentMatchId={match.id}
        allMatches={tournamentMatches}
        tournamentPlayers={tournamentPlayers}
        dispatchMode={tournament.board_dispatch_mode as BoardDispatchMode}
        totalBoardsCount={tournamentBoards?.length}
        allBoardNumbers={tournamentBoards?.map((b) => b.board_number)}
        customGroupAssignments={(tournament.board_group_assignments ?? {}) as Record<number, number>}
        isCalling={match.status === 'calling'}
        isStartingMatch={isStartingMatch}
        onStartMatch={handleStartMatch}
        onOpenGroupStandings={hasGroups ? () => setShowGroupStandings(true) : undefined}
      />

      {/* Scorer Menu Sheet (All Screen Sizes) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop Blur */}
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity animate-in fade-in-0 duration-150"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Sliding Dialog Sheet */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('menu')}
            className="fixed inset-x-3 sm:inset-x-auto sm:right-6 top-3 sm:w-[420px] max-h-[calc(100vh-1.5rem)] overflow-y-auto rounded-3xl border border-border/60 bg-card/95 p-5 backdrop-blur-2xl flex flex-col gap-4 animate-in fade-in-0 zoom-in-95 duration-150 z-50 select-none stylized-scrollbar"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-foreground truncate">
                  {board ? t('board', { number: board.board_number }) : t('title')}
                </span>
                <span className="text-xs font-mono text-muted-foreground">
                  {t('leg', { current: match.current_leg })} ({t('firstToLegs', { count: legsToWin })})
                  {maxTurnsPerLeg && ` • ${t('roundProgress', { current: currentRoundNumber, max: maxTurnsPerLeg })}`}
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileMenuOpen(false)}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0 shadow-none"
                aria-label={t('close')}
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Referee info if present */}
            {referee && (
              <div className="flex items-center justify-between p-3 rounded-2xl bg-card/40 border border-border/50">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {t('referee', { name: referee.nickname })}
                  </span>
                </div>
                <Link
                  href={`/player/${referee.user_id || referee.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-primary hover:underline"
                >
                  Profil →
                </Link>
              </div>
            )}

            {/* Match Actions List */}
            <div className="flex flex-col gap-2">
              {/* Group Standings (if group match or groups exist) */}
              {hasGroups && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowGroupStandings(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97]"
                >
                  <div className="flex items-center gap-2.5">
                    <Trophy className="size-4 text-primary" />
                    <span>
                      {match.group_number != null
                        ? tGroup('groupTitle', { letter: formatGroupLetter(match.group_number) })
                        : tGroup('title')}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {tGroup('viewStandingsBtn')}
                  </span>
                </button>
              )}

              {!isMobile && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPreference(isSimpleView ? 'classic' : 'simple');
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97]"
                >
                  <div className="flex items-center gap-2.5">
                    <LayoutGrid className="size-4 text-primary" />
                    <span>{isSimpleView ? t('classicView') : t('simpleView')}</span>
                  </div>
                </button>
              )}

              {/* Match Stats */}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowStats(true);
                }}
                className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97]"
              >
                <div className="flex items-center gap-2.5">
                  <BarChart2 className="size-4 text-primary" />
                  <span>{t('matchStats')}</span>
                </div>
              </button>

              {/* Throw History */}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowHistory(true);
                }}
                className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97]"
              >
                <div className="flex items-center gap-2.5">
                  <History className="size-4 text-primary" />
                  <span>{t('historyTitle')}</span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground font-bold">
                  ({throws.length})
                </span>
              </button>

              {/* Reopen Match (if completed) */}
              {(match.status === 'completed' || match.status === 'walkover') && (
                <button
                  type="button"
                  disabled={isReopeningMatch}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleReopenMatch();
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97]"
                >
                  <div className="flex items-center gap-2.5">
                    {isReopeningMatch ? (
                      <Loader2 className="size-4 animate-spin text-primary" />
                    ) : (
                      <Play className="size-4 text-primary fill-current" />
                    )}
                    <span>{t('reopenMatch')}</span>
                  </div>
                </button>
              )}

              {/* Reset Match (if in progress or completed) */}
              {(match.status === 'in_progress' || match.status === 'completed' || match.status === 'walkover') && (
                <button
                  type="button"
                  disabled={isResettingMatch}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowResetDialog(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10 transition-all enabled:active:scale-[0.97]"
                >
                  <div className="flex items-center gap-2.5">
                    <RotateCcw className="size-4 text-destructive" />
                    <span>{t('resetMatch')}</span>
                  </div>
                </button>
              )}

              {/* Link to TV Scoreboard */}
              <Link
                href={`/tv/${tournament.public_slug || tournament.id}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Tv className="size-4" />
                  <span>{t('tvLink')}</span>
                </div>
                <span className="text-[10px] text-muted-foreground">↗</span>
              </Link>
            </div>

            {/* Settings & Language Footer */}
            <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground font-medium truncate max-w-[160px]">
                {tournament.name}
              </span>
              <div className="flex items-center gap-2">
                <ThemeToggle />
                <LanguageSwitcher />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. MAIN SCORER LAYOUT (3-COLUMN ON WIDE SCREENS, CENTERED KEYPAD ON MOBILE) */}
      <main className={cn('flex-1 min-h-0 w-full flex flex-col lg:flex-row justify-center items-stretch mx-auto overflow-hidden', !isSimpleView && 'max-w-7xl px-0 lg:px-4 xl:px-6 py-0 lg:py-2.5 gap-0 lg:gap-3 xl:gap-4')}>
        {isSimpleView ? (
          <SimpleScorerView
            player1={player1}
            player2={player2}
            p1Score={match.player1_score}
            p2Score={match.player2_score}
            p1LegsWon={match.player1_legs_won}
            p2LegsWon={match.player2_legs_won}
            isP1Active={isP1Active}
            throws={throws}
            currentLeg={match.current_leg}
            selectedLeg={selectedLeg}
            onSelectLeg={setSelectedLeg}
            inputScore={inputScore}
            previewCalculation={previewCalculation}
            p1Checkout={p1Checkout}
            p2Checkout={p2Checkout}
            isUndoing={isUndoing}
            canUndo={throws.length > 0}
            canEdit={match.status === 'in_progress'}
            onEditThrow={handleEditThrow}
            maxTurnsPerLeg={maxTurnsPerLeg}
            onUndo={handleUndo}
            onManualBust={handleManualBust}
            isViewerMode={isViewerMode}
          />
        ) : (
        <>
        {/* Left Column: Player 1 Leg Grid */}
        <aside className="hidden lg:flex w-52 xl:w-60 shrink-0 flex-col min-h-0">
          <LegScoreGrid
            player={player1}
            opponent={player2}
            legsWon={match.player1_legs_won}
            isActive={isP1Active}
            throws={throws}
            currentLeg={match.current_leg}
            selectedLeg={selectedLeg}
            onSelectLeg={setSelectedLeg}
            startingScore={startingScore}
            inputScore={isP1Active ? inputScore : undefined}
            previewCalculation={isP1Active ? previewCalculation : undefined}
          />
        </aside>

        {/* Center Column: Scorer (Scoreboard + Input Display + Keypad + Quick Scores) */}
        <div className="flex-1 max-w-lg xl:max-w-xl w-full mx-auto flex flex-col justify-between min-h-0">
          {/* Dual Player Scoreboard */}
          <section className="px-3 sm:px-4 pt-1.5 sm:pt-3 lg:pt-0 pb-1 sm:pb-2 shrink-0 w-full">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <PlayerScoreCard
                name={player1?.nickname || 'Player 1'}
                profileId={player1?.user_id || player1?.id}
                score={match.player1_score}
                legsWon={match.player1_legs_won}
                legsToWin={legsToWin}
                isActive={isP1Active}
                checkout={p1Checkout}
                stats={p1Stats}
                isDoubles={isDoubles}
                activeSlot={isP1Active ? activeThrowerSlot : undefined}
                leadPlayerName={player1?.team_player1_name || undefined}
                secondPlayerName={player1?.team_player2_name || undefined}
                leadStats={p1AStats}
                secondStats={p1BStats}
              />
              <PlayerScoreCard
                name={player2?.nickname || 'Player 2'}
                profileId={player2?.user_id || player2?.id}
                score={match.player2_score}
                legsWon={match.player2_legs_won}
                legsToWin={legsToWin}
                isActive={!isP1Active}
                checkout={p2Checkout}
                stats={p2Stats}
                isDoubles={isDoubles}
                activeSlot={!isP1Active ? activeThrowerSlot : undefined}
                leadPlayerName={player2?.team_player1_name || undefined}
                secondPlayerName={player2?.team_player2_name || undefined}
                leadStats={p2AStats}
                secondStats={p2BStats}
              />
            </div>
          </section>

          {/* Input Display & Real-Time Projection */}
          <section className="px-3 sm:px-4 shrink-0 w-full">
            <div className="h-11 sm:h-14 md:h-16 px-3.5 sm:px-5 rounded-2xl bg-card/25 backdrop-blur-[2px] border border-border/60 flex items-center justify-between gap-3">
              {/* Current entered digits */}
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <span className="font-mono font-black text-xl sm:text-3xl md:text-4xl text-primary tracking-wide">
                  {inputScore !== '' ? inputScore : <span className="text-muted-foreground/25">0</span>}
                </span>

                {/* Live calculation preview without layout shifts */}
                {previewCalculation && (
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm md:text-base font-mono font-bold truncate">
                    {previewCalculation.isBust ? (
                      <span className="text-destructive px-2 py-0.5 rounded-lg bg-destructive/10 border border-destructive/20 font-bold">
                        {t('bustTitle')}
                      </span>
                    ) : previewCalculation.isWinningCheckout ? (
                      <span className="text-primary px-2 py-0.5 rounded-lg bg-primary/10 border border-primary/20 font-bold">
                        Checkout!
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        → <strong className="text-foreground">{previewCalculation.scoreAfter}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Quick Clear button */}
              {inputScore !== '' && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClear}
                  title={`${t('clear')} (Esc / C)`}
                  className="h-8 sm:h-9 px-2.5 sm:px-3 text-xs sm:text-sm font-semibold text-muted-foreground hover:text-foreground rounded-xl"
                >
                  {t('clear')}
                </Button>
              )}
            </div>

            {/* Inline validation error if any */}
            {errorMessage && (
              <div className="mt-1.5 px-3 py-1.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold">
                {errorMessage}
              </div>
            )}
          </section>

          {/* Quick Preset Buttons */}
          <section className="px-3 sm:px-4 py-1 sm:py-1.5 shrink-0 w-full">
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {quickScorePresets.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickScore(val)}
                  className={`h-8 sm:h-10 md:h-12 rounded-xl sm:rounded-2xl text-xs sm:text-sm md:text-base font-mono font-bold border flex items-center justify-center enabled:active:scale-[0.96] transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:border-primary ${
                    inputScore === val.toString()
                      ? 'border-primary bg-primary text-white'
                      : 'border-border/60 bg-card/25 hover:bg-card/45 text-foreground'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </section>

          {/* Tactile Numeric Keypad & Submit */}
          <section className="flex-1 px-3 sm:px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] flex flex-col justify-end gap-1.5 sm:gap-2.5 w-full">
            {/* 3x4 Keypad Grid */}
            <div className="grid grid-cols-3 gap-1 sm:gap-1.5 md:gap-2 flex-1 max-h-[220px] sm:max-h-[300px] md:max-h-[340px]">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigitPress(digit)}
                  className="h-full min-h-[38px] sm:min-h-[48px] md:min-h-[58px] rounded-xl sm:rounded-2xl bg-card/30 hover:bg-card/50 enabled:active:scale-[0.96] border border-border/60 font-mono font-bold text-lg sm:text-2xl md:text-3xl text-foreground flex items-center justify-center transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:border-primary"
                >
                  {digit}
                </button>
              ))}

              {/* Bottom row: Manual Bust, 0, Backspace */}
              <button
                type="button"
                onClick={handleManualBust}
                title={`${t('manualBust')} (B)`}
                className="h-full min-h-[38px] sm:min-h-[48px] md:min-h-[58px] rounded-xl sm:rounded-2xl bg-destructive/10 hover:bg-destructive/20 border border-destructive/20 font-bold text-xs sm:text-sm uppercase text-destructive flex items-center justify-center enabled:active:scale-[0.96] transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-destructive/40"
              >
                {t('manualBust')}
              </button>

              <button
                type="button"
                onClick={() => handleDigitPress('0')}
                className="h-full min-h-[38px] sm:min-h-[48px] md:min-h-[58px] rounded-xl sm:rounded-2xl bg-card/30 hover:bg-card/50 enabled:active:scale-[0.96] border border-border/60 font-mono font-bold text-lg sm:text-2xl md:text-3xl text-foreground flex items-center justify-center transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:border-primary"
              >
                0
              </button>

              <button
                type="button"
                disabled={inputScore === ''}
                onClick={handleBackspace}
                aria-label={t('backspace')}
                title={`${t('backspace')} (Backspace)`}
                className="h-full min-h-[38px] sm:min-h-[48px] md:min-h-[58px] rounded-xl sm:rounded-2xl bg-muted/20 hover:bg-muted/35 border border-border/60 text-foreground flex items-center justify-center enabled:active:scale-[0.96] transition-all duration-150 ease-out disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40"
              >
                <Delete className="size-4 sm:size-6 text-muted-foreground" />
              </button>
            </div>

            {/* Action Buttons: Relocated Undo + Full-width Submit */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 w-full">
              <Button
                type="button"
                variant="outline"
                disabled={isUndoing || throws.length === 0}
                onClick={handleUndo}
                aria-label={t('undo')}
                title={`${t('undo')} (U / Ctrl+Z)`}
                className="h-10 sm:h-12 md:h-14 px-3 sm:px-4 md:px-5 rounded-xl sm:rounded-2xl border-border/60 bg-card/30 hover:bg-card/50 text-foreground font-bold flex items-center justify-center gap-2 shrink-0 enabled:active:scale-[0.96] transition-all duration-150 ease-out disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 text-xs sm:text-sm"
              >
                {isUndoing ? (
                  <Loader2 className="size-4 sm:size-5 animate-spin" />
                ) : (
                  <RotateCcw className="size-4 sm:size-5" />
                )}
                <span>{t('undo')}</span>
                {throws.length > 0 && (
                  <span className="text-xs font-mono font-bold opacity-75">
                    ({throws.length})
                  </span>
                )}
              </Button>

              <Button
                type="button"
                disabled={inputScore === ''}
                onClick={handleSubmitScore}
                title={`${t('submitScore')} (Enter)`}
                className="flex-1 h-10 sm:h-12 md:h-14 rounded-xl sm:rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold text-xs sm:text-base md:text-lg uppercase tracking-wider flex items-center justify-center gap-2 enabled:active:scale-[0.96] transition-all duration-150 ease-out disabled:opacity-40"
              >
                <Check className="size-4 sm:size-5" />
                <span>{t('submitScore')}</span>
              </Button>
            </div>
          </section>
        </div>

        {/* Right Column: Player 2 Leg Grid */}
        <aside className="hidden lg:flex w-52 xl:w-60 shrink-0 flex-col min-h-0">
          <LegScoreGrid
            player={player2}
            opponent={player1}
            legsWon={match.player2_legs_won}
            isActive={!isP1Active}
            throws={throws}
            currentLeg={match.current_leg}
            selectedLeg={selectedLeg}
            onSelectLeg={setSelectedLeg}
            startingScore={startingScore}
            inputScore={!isP1Active ? inputScore : undefined}
            previewCalculation={!isP1Active ? previewCalculation : undefined}
          />
        </aside>
        </>
        )}
      </main>

      {/* 6. LEG WON MODAL (CALM & INTENTIONAL) */}
      {legWonData && !matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/50 backdrop-blur-md flex items-center justify-center p-4 overscroll-contain motion-safe:animate-in motion-safe:fade-in">
          <div className="max-w-xs w-full p-6 rounded-2xl bg-card/45 backdrop-blur-xl border border-primary/30 flex flex-col items-center text-center gap-4 max-h-[90dvh] overflow-y-auto">
            <Check className="size-10 text-muted-foreground" />

            <div className="flex flex-col gap-1">
              <h3 className="text-xl font-bold tracking-tight text-foreground">
                {t('legWonTitle')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('legWonSubtitle', {
                  player: legWonData.winnerName,
                  leg: legWonData.legNumber,
                })}
              </p>
            </div>

            <div className="px-3.5 py-1.5 rounded-xl bg-background/50 border border-border/60 font-mono font-bold text-xs text-muted-foreground">
              {player1?.nickname} {match.player1_legs_won} - {match.player2_legs_won} {player2?.nickname}
            </div>

            <Button
              type="button"
              onClick={() => setLegWonData(null)}
              className="w-full h-11 sm:h-12 rounded-xl font-bold text-sm bg-primary hover:bg-primary/90 text-white gap-2 enabled:active:scale-[0.96] transition-all"
            >
              <span>{t('nextLegBtn')}</span>
              <ChevronRight className="size-4 rtl:-scale-x-100" />
            </Button>
          </div>
        </div>
      )}

      {/* 7. MATCH VICTORY OVERLAY & FINALIZE */}
      {matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/50 backdrop-blur-md flex items-center justify-center p-4 overscroll-contain motion-safe:animate-in motion-safe:fade-in">
          <div className="max-w-md w-full p-6 sm:p-7 rounded-2xl sm:rounded-3xl bg-card/45 backdrop-blur-xl border border-primary/40 flex flex-col items-center text-center gap-4 max-h-[90dvh] overflow-y-auto">
            <Trophy className="size-14 text-muted-foreground" />

            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-primary">
                {t('victoryTitle')}
              </span>
              <h2 className="text-2xl font-black tracking-tight text-foreground">
                {matchWonData.winnerName}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t('victorySubtitle', {
                  player: matchWonData.winnerName,
                  score: `${matchWonData.p1Legs} - ${matchWonData.p2Legs}`,
                })}
              </p>
            </div>

            {/* Match Stats Comparison */}
            <div className="w-full rounded-xl border border-border/60 bg-background/40 overflow-hidden">
              <div className="grid grid-cols-[1fr_auto_1fr] gap-2 px-3 py-2 border-b border-border/40 bg-muted/5 text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                <span className="text-left truncate">{player1?.nickname ?? '—'}</span>
                <span className="font-mono text-foreground">
                  {matchWonData.p1Legs} : {matchWonData.p2Legs}
                </span>
                <span className="text-right truncate">{player2?.nickname ?? '—'}</span>
              </div>
              <div className="divide-y divide-border/30">
                {[
                  { label: t('avgPerTurn'), v1: p1Stats.threeDartAvg.toFixed(1), v2: p2Stats.threeDartAvg.toFixed(1), w1: p1Stats.threeDartAvg > p2Stats.threeDartAvg, w2: p2Stats.threeDartAvg > p1Stats.threeDartAvg },
                  { label: t('totalDarts'), v1: String(p1Stats.dartsThrown), v2: String(p2Stats.dartsThrown), w1: false, w2: false },
                  { label: t('tons'), v1: String(p1Stats.tons), v2: String(p2Stats.tons), w1: p1Stats.tons > p2Stats.tons, w2: p2Stats.tons > p1Stats.tons },
                  { label: t('highTons'), v1: String(p1Stats.highTons), v2: String(p2Stats.highTons), w1: p1Stats.highTons > p2Stats.highTons, w2: p2Stats.highTons > p1Stats.highTons },
                  { label: t('maxes'), v1: String(p1Stats.maxes), v2: String(p2Stats.maxes), w1: p1Stats.maxes > p2Stats.maxes, w2: p2Stats.maxes > p1Stats.maxes },
                  {
                    label: t('highestCheckout'),
                    v1: p1Stats.highestCheckout > 0 ? String(p1Stats.highestCheckout) : '—',
                    v2: p2Stats.highestCheckout > 0 ? String(p2Stats.highestCheckout) : '—',
                    w1: p1Stats.highestCheckout > p2Stats.highestCheckout,
                    w2: p2Stats.highestCheckout > p1Stats.highestCheckout,
                  },
                  {
                    label: t('bestLeg'),
                    v1: p1Stats.bestLegDarts !== null ? t('bestLegDarts', { count: p1Stats.bestLegDarts }) : '—',
                    v2: p2Stats.bestLegDarts !== null ? t('bestLegDarts', { count: p2Stats.bestLegDarts }) : '—',
                    w1: p1Stats.bestLegDarts !== null && (p2Stats.bestLegDarts === null || p1Stats.bestLegDarts < p2Stats.bestLegDarts),
                    w2: p2Stats.bestLegDarts !== null && (p1Stats.bestLegDarts === null || p2Stats.bestLegDarts < p1Stats.bestLegDarts),
                  },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2">
                    <span className={`text-left font-mono text-sm font-bold truncate ${row.w1 ? 'text-primary' : 'text-foreground/90'}`}>
                      {row.v1}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground/80 text-center">
                      {row.label}
                    </span>
                    <span className={`text-right font-mono text-sm font-bold truncate ${row.w2 ? 'text-primary' : 'text-foreground/90'}`}>
                      {row.v2}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons on Victory Overlay */}
            {match.status === 'completed' || match.status === 'walkover' ? (
              <div className="flex flex-col gap-2 w-full mt-1">
                <Button
                  type="button"
                  disabled={isFinalizing}
                  onClick={handleFinalizeMatch}
                  className="w-full h-12 sm:h-13 rounded-xl font-bold text-sm sm:text-base bg-primary hover:bg-primary/90 text-white flex items-center justify-center gap-2 enabled:active:scale-[0.96] transition-all"
                >
                  {isFinalizing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>{t('finalizing')}</span>
                    </>
                  ) : (
                    <>
                      <ArrowLeft className="size-4 rtl:-scale-x-100" />
                      <span>{t('returnToDashboard')}</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isReopeningMatch}
                  onClick={handleReopenMatch}
                  className="w-full h-11 rounded-xl font-bold text-xs sm:text-sm border-border/60 bg-card/40 hover:bg-card/80 text-foreground flex items-center justify-center gap-2 enabled:active:scale-[0.96] transition-all"
                >
                  {isReopeningMatch ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>{t('reopeningMatch')}</span>
                    </>
                  ) : (
                    <>
                      <Play className="size-3.5 fill-current text-primary" />
                      <span>{t('reopenMatch')}</span>
                    </>
                  )}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 w-full mt-1">
                <Button
                  type="button"
                  disabled={isFinalizing}
                  onClick={handleFinalizeMatch}
                  className="w-full h-12 sm:h-13 rounded-xl font-bold text-sm sm:text-base bg-primary hover:bg-primary/90 text-white flex items-center justify-center gap-2 enabled:active:scale-[0.96] transition-all"
                >
                  {isFinalizing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>{t('finalizing')}</span>
                    </>
                  ) : (
                    <span>{t('finalizeMatchBtn')}</span>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isUndoing || isFinalizing}
                  onClick={handleUndo}
                  className="w-full h-11 rounded-xl font-bold text-xs sm:text-sm border-border/60 bg-card/40 hover:bg-card/80 text-foreground flex items-center justify-center gap-2 enabled:active:scale-[0.96] transition-all"
                >
                  {isUndoing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>{t('undoing')}</span>
                    </>
                  ) : (
                    <>
                      <Undo2 className="size-4 text-primary" />
                      <span>{t('undoWinningThrow')}</span>
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 8. THROW HISTORY OVERLAY */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="max-w-lg">
          <DialogHeader onClose={() => setShowHistory(false)}>
            <div className="flex items-center gap-2">
              <History className="size-4 sm:size-5 text-primary" />
              <DialogTitle>
                {t('historyTitle')}
              </DialogTitle>
            </div>
            <DialogDescription className="font-mono">
              {t('totalDarts')}: {throws.length * 3} • {throws.length} {t('history')}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="p-0 gap-0 divide-y divide-border/25">
            {throws.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground font-mono">
                {t('noHistory')}
              </div>
            ) : (
              throws.map((th, idx) => {
                const thrower = th.player_id === player1?.id ? player1 : player2;
                const isTon = th.points_scored >= 100;
                const isHighTon = th.points_scored >= 140;
                const isMax = th.points_scored === 180;
                const isLegCheckout = th.score_after === 0;

                return (
                  <div
                    key={th.id || idx}
                    className="py-2.5 sm:py-3 px-5 flex items-center justify-between gap-3 first:pt-3 last:pb-3"
                  >
                    {/* Thrower nickname + Leg & Round */}
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-xs sm:text-sm text-foreground truncate">
                        {thrower?.nickname || 'Player'}
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground/70">
                        {t('leg', { current: th.leg_number })} • R{th.round_number} ({th.round_number * 3} {t('dartsShort')})
                      </span>
                    </div>

                    {/* Points scored with ton pills */}
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-center font-mono">
                        {th.is_bust ? (
                          <span className="text-[10px] font-bold text-destructive px-1.5 py-0.5 rounded bg-destructive/10 border border-destructive/20">
                            BUST
                          </span>
                        ) : isMax ? (
                          <span className="px-2 py-0.5 rounded-full border border-amber-400/60 bg-amber-400/15 text-amber-300 font-bold text-xs sm:text-sm">
                            +180
                          </span>
                        ) : isHighTon ? (
                          <span className="px-2 py-0.5 rounded-full border border-foreground/50 text-foreground font-bold text-xs sm:text-sm">
                            +{th.points_scored}
                          </span>
                        ) : isTon ? (
                          <span className="px-2 py-0.5 rounded-full border border-foreground/30 text-foreground/90 font-semibold text-xs sm:text-sm">
                            +{th.points_scored}
                          </span>
                        ) : (
                          <span className="font-bold text-xs sm:text-sm text-primary">
                            +{th.points_scored}
                          </span>
                        )}
                      </div>

                      {/* Remaining / checkout score */}
                      <div className="font-mono text-right min-w-[50px]">
                        {isLegCheckout ? (
                          <span className="text-xs sm:text-sm font-bold text-primary flex items-center justify-end gap-1">
                            <span>0</span>
                            <Target className="size-3 text-primary" />
                          </span>
                        ) : (
                          <span className="text-xs sm:text-sm font-semibold text-muted-foreground/80">
                            ({th.score_after})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* 9. HEAD-TO-HEAD MATCH STATS OVERLAY */}
      <Dialog open={showStats} onOpenChange={setShowStats}>
        <DialogContent className="max-w-lg">
          <MatchStatsPanel
            match={match}
            legsToWin={legsToWin}
            player1={player1}
            player2={player2}
            p1Stats={p1Stats}
            p2Stats={p2Stats}
            isDoubles={isDoubles}
            p1AStats={p1AStats}
            p1BStats={p1BStats}
            p2AStats={p2AStats}
            p2BStats={p2BStats}
            tournamentName={tournament.name}
            onClose={() => setShowStats(false)}
          />
        </DialogContent>
      </Dialog>

      {/* 10. GROUP STANDINGS DIALOG */}
      {hasGroups && (
        <GroupStandingsDialog
          open={showGroupStandings}
          onOpenChange={setShowGroupStandings}
          groups={allGroupOverviews}
          qualifiersPerGroup={
            playerInPlayState?.groupContext?.qualifiersPerGroup ??
            phases[match.phase_index ?? 0]?.qualifiersPerGroup ??
            2
          }
          highlightPlayerId={match.player1_id}
          defaultGroupNumber={match.group_number ?? 1}
          playerMap={new Map((tournamentPlayers || []).map((p) => [p.id, p]))}
          boardMap={new Map((tournamentBoards || []).map((b) => [b.id, b]))}
        />
      )}

      {/* 11. RESET MATCH CONFIRMATION DIALOG */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setShowResetDialog(false)}>
            <DialogTitle className="flex items-center gap-2.5 text-destructive">
              <RotateCcw className="size-5 text-destructive shrink-0" />
              <span>{t('resetMatchModalTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('resetMatchModalDesc')}
            </p>
          </DialogBody>

          <DialogFooter className="flex items-center justify-end gap-2.5 sm:gap-3 px-5 py-3.5 border-t border-border/40 bg-muted/10 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isResettingMatch}
              onClick={() => setShowResetDialog(false)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60 transition-colors"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isResettingMatch}
              onClick={handleResetMatch}
              className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 enabled:active:scale-[0.96]"
            >
              {isResettingMatch ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('resettingMatch')}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="size-4" />
                  <span>{t('resetMatch')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 12. WHO STARTS RESOLVER OVERLAY (BULL-OFF / CLOSER TO CENTER) */}
      {showStarterResolver && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4 motion-safe:animate-in motion-safe:fade-in">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 sm:p-7 rounded-2xl bg-card border border-border/70 flex flex-col items-center text-center gap-5">
            <div className="size-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Target className="size-6" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg sm:text-xl font-black text-foreground">
                {t('whoStartsTitle')}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t('whoStartsSubtitle')}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full pt-1">
              <button
                type="button"
                disabled={isSettingStarter || !player1}
                onClick={() => player1 && handleSetStarter(player1.id)}
                className="p-4 rounded-xl border border-border/60 bg-card/60 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-2 group cursor-pointer enabled:active:scale-[0.97]"
              >
                <div className="size-8 rounded-full bg-muted/40 border border-border/50 flex items-center justify-center text-xs font-bold text-muted-foreground group-hover:text-primary group-hover:border-primary/40">
                  1
                </div>
                <span className="font-bold text-sm text-foreground truncate max-w-[130px]">
                  {player1?.nickname || 'Player 1'}
                </span>
                <span className="text-[11px] text-primary font-semibold">
                  {t('closerToCenter')}
                </span>
              </button>

              <button
                type="button"
                disabled={isSettingStarter || !player2}
                onClick={() => player2 && handleSetStarter(player2.id)}
                className="p-4 rounded-xl border border-border/60 bg-card/60 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-2 group cursor-pointer enabled:active:scale-[0.97]"
              >
                <div className="size-8 rounded-full bg-muted/40 border border-border/50 flex items-center justify-center text-xs font-bold text-muted-foreground group-hover:text-primary group-hover:border-primary/40">
                  2
                </div>
                <span className="font-bold text-sm text-foreground truncate max-w-[130px]">
                  {player2?.nickname || 'Player 2'}
                </span>
                <span className="text-[11px] text-primary font-semibold">
                  {t('closerToCenter')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 13. LEG DRAW TIEBREAKER OVERLAY */}
      {drawTiebreakerData && (
        <div className="fixed inset-0 z-50 bg-background/85 backdrop-blur-md flex items-center justify-center p-4 motion-safe:animate-in motion-safe:fade-in">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 sm:p-7 rounded-2xl bg-card border border-amber-500/40 flex flex-col items-center text-center gap-5">
            <div className="size-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
              <Target className="size-6" />
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-lg sm:text-xl font-black text-foreground">
                {t('legDrawTitle')}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t('legDrawSubtitle')}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full pt-1">
              <button
                type="button"
                disabled={isResolvingTiebreaker || !player1}
                onClick={() => player1 && handleResolveDraw(player1.id)}
                className="p-4 rounded-xl border border-border/60 bg-card/60 hover:border-amber-500 hover:bg-amber-500/5 transition-all text-center flex flex-col items-center justify-center gap-2 group cursor-pointer enabled:active:scale-[0.97]"
              >
                <div className="size-8 rounded-full bg-muted/40 border border-border/50 flex items-center justify-center text-xs font-bold text-muted-foreground group-hover:text-amber-500 group-hover:border-amber-500/40">
                  1
                </div>
                <span className="font-bold text-sm text-foreground truncate max-w-[130px]">
                  {player1?.nickname || 'Player 1'}
                </span>
                <span className="text-[11px] text-amber-500 font-semibold">
                  {t('closerToCenter')}
                </span>
              </button>

              <button
                type="button"
                disabled={isResolvingTiebreaker || !player2}
                onClick={() => player2 && handleResolveDraw(player2.id)}
                className="p-4 rounded-xl border border-border/60 bg-card/60 hover:border-amber-500 hover:bg-amber-500/5 transition-all text-center flex flex-col items-center justify-center gap-2 group cursor-pointer enabled:active:scale-[0.97]"
              >
                <div className="size-8 rounded-full bg-muted/40 border border-border/50 flex items-center justify-center text-xs font-bold text-muted-foreground group-hover:text-amber-500 group-hover:border-amber-500/40">
                  2
                </div>
                <span className="font-bold text-sm text-foreground truncate max-w-[130px]">
                  {player2?.nickname || 'Player 2'}
                </span>
                <span className="text-[11px] text-amber-500 font-semibold">
                  {t('closerToCenter')}
                </span>
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleUndo}
              className="mt-1 h-9 px-4 rounded-xl text-xs font-semibold border-border/60"
            >
              <Undo2 className="size-3.5 mr-1 text-primary" />
              <span>{t('undoLastThrow')}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Take Over Scoring Dialog */}
      <TakeOverScoringDialog
        isOpen={showTakeOverDialog}
        onClose={() => setShowTakeOverDialog(false)}
        onConfirm={handleTakeOverScoring}
        isTakingOver={isTakingOver}
        activeStationName={activeStationName}
      />
    </div>
  );
}
