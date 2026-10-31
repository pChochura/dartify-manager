'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { getStartingScore } from '@/domain/tournament/bracket-utils';
import { useMatchScorer } from '@/features/match-scorer/useMatchScorer';
import { useMatchKeyboardInput } from '@/features/match-scorer/useMatchKeyboardInput';
import { useScorerViewMode } from '@/features/match-scorer/useScorerViewMode';
import { ScorerHeader } from '@/features/match-scorer/ScorerHeader';
import { ChalkboardHistoryTable } from '@/features/match-scorer/ChalkboardHistoryTable';
import { ChalkboardBottomScoreboard } from '@/features/match-scorer/ChalkboardBottomScoreboard';
import { MobileTopScoreboard } from '@/features/match-scorer/MobileTopScoreboard';
import { MobileKeypadSection } from '@/features/match-scorer/MobileKeypadSection';
import { resolveMatchDisplayTitle } from '@/features/match-scorer/match-title';
import { MatchStatsPanel } from '@/features/match-scorer/MatchStatsPanel';
import { TakeOverScoringDialog } from '@/features/match-scorer/TakeOverScoringDialog';
import { GroupStandingsDialog } from '@/features/group-stage/GroupStandingsDialog';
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
import { useDismissOnBack } from '@/hooks/useDismissOnBack';
import { lockPageScroll } from '@/lib/browser/scroll-lock';
import { derivePlayerInPlayState, type GroupOverview } from '@/domain/tournament/player-in-play';
import { getGroupStandings } from '@/domain/tournament/phase-engine';
import { parseTournamentPhases, createDefaultTournamentPhases } from '@/domain/tournament/phases';
import { BoardSwitcherDialog } from '@/features/board-station/BoardSwitcherDialog';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import type { ThrowRow } from '@/app/match/actions';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import {
  Trophy,
  ArrowLeftRight,
  RotateCcw,
  Check,
  AlertTriangle,
  History,
  ChevronRight,
  Loader2,
  Target,
  X,
  BarChart2,
  Play,
  LayoutGrid,
  Tv,
  Undo2,
  Eye,
  Layers,
} from '@/components/icons';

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
  const tBracket = useTranslations('Tournament.bracket');
  const tCommon = useTranslations('Common');
  const tBoard = useTranslations('Tournament.boardPanel');

  const [showGroupStandings, setShowGroupStandings] = useState(false);
  const [showBoardSwitcher, setShowBoardSwitcher] = useState(false);
  const [showSwapScoresDialog, setShowSwapScoresDialog] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { mode: viewMode, isMobile, setPreference } = useScorerViewMode();

  // Mobile portrait defaults to keypad view; wide/landscape defaults to chalkboard
  const isChalkboard = viewMode === 'simple' && !isMobile;

  useDismissOnBack({
    isOpen: mobileMenuOpen,
    onDismiss: () => setMobileMenuOpen(false),
  });

  useEffect(() => {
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

  const fallbackHref = useMemo(() => {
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

  const phases = useMemo(() => {
    const stored = parseTournamentPhases(tournament.phases);
    return stored.length ? stored : createDefaultTournamentPhases('single_elimination', tournament.max_players);
  }, [tournament.phases, tournament.max_players]);

  const playerInPlayState = useMemo(() => {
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

  const allGroupOverviews = useMemo<GroupOverview[]>(() => {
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
    isReopeningMatch,
    isResettingMatch,
    showResetDialog,
    setShowResetDialog,
    handleResetMatch,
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
    handleFinalizeMatch,
    handleReopenMatch,
    maxTurnsPerLeg,
    showStarterResolver,
    isSettingStarter,
    canChangeStarter,
    handleSetStarter,
    handleSwapScores,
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

  useMatchKeyboardInput({
    enabled: true,
    inputScore,
    isSubmitting,
    isUndoing,
    isFinalizing,
    isMatchCompleted: match.status === 'completed',
    canUndo: throws.length > 0,
    isModalOpen: Boolean(
      showGroupStandings ||
      showStats ||
      showHistory ||
      matchWonData ||
      mobileMenuOpen ||
      showStarterResolver ||
      drawTiebreakerData
    ),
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

  const [selectedLeg, setSelectedLeg] = useState<number>(initialMatch.current_leg);

  useEffect(() => {
    setSelectedLeg(match.current_leg);
  }, [match.current_leg]);

  const startingScore = getStartingScore(match.game_mode || tournament.game_mode || '501');
  const matchTitle = resolveMatchDisplayTitle(match, phases, tournamentMatches, {
    tBracket: (key, vals) => tBracket(key as unknown as Parameters<typeof tBracket>[0], vals),
    tScorer: (key, vals) => t(key as unknown as Parameters<typeof t>[0], vals),
  });

  const lastThrow = throws.length > 0 ? throws[throws.length - 1] : null;

  const firstBullThrowerId = useMemo(() => {
    if (!drawTiebreakerData) return null;
    const currentLeg = match.current_leg ?? 1;
    const starterId = match.starter_player_id || match.player1_id || player1?.id || '';
    const isP1MatchStarter = starterId === (player1?.id ?? '');
    const p1StartsThisLeg = currentLeg % 2 === 1 ? isP1MatchStarter : !isP1MatchStarter;
    return p1StartsThisLeg ? player1?.id : player2?.id;
  }, [drawTiebreakerData, match.current_leg, match.starter_player_id, match.player1_id, player1?.id, player2?.id]);

  const isP1FirstBull = player1?.id === firstBullThrowerId;

  return (
    <div className="h-[100dvh] max-h-[100dvh] bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-hidden font-sans relative z-10 pl-safe pr-safe [&_*]:shadow-none">
      {/* Floating Bust Notification */}
      {bustAlert && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none motion-safe:animate-in motion-safe:fade-in">
          <div className="px-4 py-2 rounded-full bg-destructive text-destructive-foreground text-xs sm:text-sm font-bold flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              {t('bustTitle')} {t('bustAlert', { score: bustAlert.restoredScore })}
            </span>
          </div>
        </div>
      )}

      {/* Floating Error Alert */}
      {errorMessage && !bustAlert && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none motion-safe:animate-in motion-safe:fade-in">
          <div className="px-4 py-2 rounded-full bg-destructive text-destructive-foreground text-xs sm:text-sm font-bold flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      {/* Flat Minimalist Header */}
      <ScorerHeader
        title={matchTitle}
        boardNumber={board?.board_number}
        tournamentName={tournament.name}
        backHref={fallbackHref}
        onBack={handleBack}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* Viewer / Spectator Takeover Banner */}
      {isViewerMode && (
        <div className="bg-amber-500/10 border-b border-amber-500/25 px-3 py-2 flex items-center justify-between gap-3 text-xs shrink-0 select-none">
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
            className="h-7 px-3 text-xs font-bold rounded-lg shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground shadow-none"
          >
            {t('takeOver')}
          </Button>
        </div>
      )}

      {/* Main Scoring Area */}
      <main className="flex-1 min-h-0 w-full flex flex-col justify-between overflow-hidden">
        {isChalkboard ? (
          /* Landscape / Tablet View (Chalkboard Table + Pinned Bottom Hero Scoreboard) */
          <>
            <ChalkboardHistoryTable
              player1={player1}
              player2={player2}
              startingScore={startingScore}
              throws={throws}
              currentLeg={match.current_leg}
              selectedLeg={selectedLeg}
              onSelectLeg={setSelectedLeg}
              isP1Active={isP1Active}
              inputScore={inputScore}
              previewCalculation={previewCalculation}
              canEdit={match.status === 'in_progress'}
              onEditThrow={handleEditThrow}
              canChangeStarter={canChangeStarter}
              onSelectStarter={handleSetStarter}
              maxTurnsPerLeg={maxTurnsPerLeg}
              isViewerMode={isViewerMode}
            />

            <ChalkboardBottomScoreboard
              player1={player1}
              player2={player2}
              p1Score={match.player1_score}
              p2Score={match.player2_score}
              p1LegsWon={match.player1_legs_won}
              p2LegsWon={match.player2_legs_won}
              isP1Active={isP1Active}
              p1Checkout={p1Checkout}
              p2Checkout={p2Checkout}
              p1Stats={p1Stats}
              p2Stats={p2Stats}
              canChangeStarter={canChangeStarter}
              onSelectStarter={handleSetStarter}
            />
          </>
        ) : (
          /* Mobile / Portrait View (Pinned Top Scoreboard + Input + Quick Presets + Numpad) */
          <>
            <MobileTopScoreboard
              player1={player1}
              player2={player2}
              p1Score={match.player1_score}
              p2Score={match.player2_score}
              p1LegsWon={match.player1_legs_won}
              p2LegsWon={match.player2_legs_won}
              legsToWin={legsToWin}
              isP1Active={isP1Active}
              p1Checkout={p1Checkout}
              p2Checkout={p2Checkout}
              p1Stats={p1Stats}
              p2Stats={p2Stats}
              canChangeStarter={canChangeStarter}
              onSelectPlayer={(slot) => {
                if (canChangeStarter) {
                  const targetId = slot === 1 ? player1?.id : player2?.id;
                  if (targetId) handleSetStarter(targetId);
                }
              }}
            />

            <MobileKeypadSection
              inputScore={inputScore}
              previewCalculation={previewCalculation}
              lastThrow={lastThrow}
              throwsCount={throws.length}
              isSubmitting={isSubmitting}
              isUndoing={isUndoing}
              onDigitPress={handleDigitPress}
              onBackspace={handleBackspace}
              onClear={handleClear}
              onQuickScore={handleQuickScore}
              onManualBust={handleManualBust}
              onUndo={() => handleUndo()}
              onSubmit={handleSubmitScore}
            />
          </>
        )}
      </main>

      {/* Slide-over Options Sheet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50">
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-md animate-in fade-in-0 duration-150"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('menu')}
            className="fixed inset-x-3 sm:inset-x-auto sm:right-6 top-3 sm:w-[420px] max-h-[calc(100vh-1.5rem)] overflow-y-auto rounded-3xl border border-border/60 bg-card/95 p-5 backdrop-blur-2xl flex flex-col gap-4 animate-in fade-in-0 zoom-in-95 duration-150 z-50 select-none stylized-scrollbar"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-foreground truncate">
                  {board ? t('board', { number: board.board_number }) : t('title')}
                </span>
                <span className="text-xs font-mono text-muted-foreground">
                  {t('leg', { current: match.current_leg })} ({t('firstToLegs', { count: legsToWin })})
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileMenuOpen(false)}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 shrink-0 flex items-center justify-center border-0 shadow-none"
                aria-label={t('close')}
              >
                <X className="size-4" />
              </Button>
            </div>

            {referee && (
              <div className="flex items-center justify-between p-3 rounded-2xl bg-card/40 border border-border/50">
                <span className="text-xs font-semibold text-foreground">
                  {t('referee', { name: referee.nickname })}
                </span>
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

            <div className="flex flex-col gap-2">
              {/* Change station button */}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowBoardSwitcher(true);
                }}
                className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97]"
              >
                <div className="flex items-center gap-2.5">
                  <Layers className="size-4 text-muted-foreground" />
                  <span>{tBoard('switchBoard')}</span>
                </div>
              </button>

              {/* View Switcher: Chalkboard vs Keypad */}
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPreference(isChalkboard ? 'classic' : 'simple');
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97]"
                >
                  <div className="flex items-center gap-2.5">
                    <LayoutGrid className="size-4 text-primary" />
                    <span>{isChalkboard ? t('classicView') : t('simpleView')}</span>
                  </div>
                </button>
              )}

              {/* Group Standings */}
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
                    <span>{tGroup('title')}</span>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {tGroup('viewStandingsBtn')}
                  </span>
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

              {/* Swap Scores Between Players */}
              {match.status !== 'completed' && match.status !== 'walkover' && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowSwapScoresDialog(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97]"
                >
                  <div className="flex items-center gap-2.5">
                    <ArrowLeftRight className="size-4 text-primary" />
                    <span>{t('swapScores')}</span>
                  </div>
                </button>
              )}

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

              {/* Link to TV */}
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

      {/* Leg Won Notification */}
      {legWonData && !matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4 overscroll-contain motion-safe:animate-in motion-safe:fade-in">
          <div className="w-full max-w-lg sm:max-w-xl p-6 sm:p-10 rounded-3xl bg-card/95 backdrop-blur-xl border-2 border-border/80 flex flex-col items-center text-center shadow-2xl">
            <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground mb-2 text-center">
              {t('legWonTitle')}
            </h2>
            <p className="text-xl sm:text-3xl font-black text-primary break-words text-center leading-tight mb-4 sm:mb-6">
              {legWonData.winnerName}
            </p>

            {/* Current Match Score Display */}
            <div className="p-5 sm:p-6 rounded-2xl bg-card/80 border-2 border-border/80 text-center shadow-xs my-4 sm:my-6 w-full">
              <div className="grid grid-cols-2 gap-4 items-center mb-2">
                <span className="font-bold text-sm sm:text-lg text-foreground break-words text-left">
                  {player1?.nickname || 'Player 1'}
                </span>
                <span className="font-bold text-sm sm:text-lg text-foreground break-words text-right">
                  {player2?.nickname || 'Player 2'}
                </span>
              </div>
              <div className="font-mono text-5xl sm:text-7xl font-black text-foreground tracking-tight my-1 sm:my-2">
                {match.player1_legs_won} : {match.player2_legs_won}
              </div>
            </div>

            <Button
              type="button"
              onClick={() => setLegWonData(null)}
              className="w-full h-14 sm:h-16 rounded-2xl font-black text-base sm:text-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg flex items-center justify-center gap-2 mt-4 enabled:active:scale-[0.96]"
            >
              <span>{t('nextLegBtn')}</span>
              <ChevronRight className="size-5 sm:size-6 stroke-[3] rtl:-scale-x-100" />
            </Button>
          </div>
        </div>
      )}

      {/* Match Victory Overlay */}
      {matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4 overscroll-contain motion-safe:animate-in motion-safe:fade-in">
          <div className="w-full max-w-lg sm:max-w-xl p-6 sm:p-10 rounded-3xl bg-card/95 backdrop-blur-xl border-2 border-border/80 flex flex-col items-center text-center shadow-2xl max-h-[90dvh] overflow-y-auto">
            <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground mb-2 text-center">
              {t('victoryTitle')}
            </h2>
            <p className="text-xl sm:text-3xl font-black text-primary break-words text-center leading-tight mb-4">
              {matchWonData.winnerName}
            </p>

            <div className="p-4 sm:p-5 rounded-2xl bg-card/80 border-2 border-border/80 text-center shadow-xs my-3 w-full">
              <div className="grid grid-cols-2 gap-4 items-center mb-1">
                <span className="font-bold text-sm sm:text-lg text-foreground break-words text-left">
                  {player1?.nickname || 'Player 1'}
                </span>
                <span className="font-bold text-sm sm:text-lg text-foreground break-words text-right">
                  {player2?.nickname || 'Player 2'}
                </span>
              </div>
              <div className="font-mono text-5xl sm:text-6xl font-black text-foreground tracking-tight my-1">
                {matchWonData.p1Legs} : {matchWonData.p2Legs}
              </div>
            </div>

            <div className="w-full rounded-2xl border-2 border-border/60 bg-background/40 overflow-hidden my-2">
              <div className="grid grid-cols-[1fr_auto_1fr] gap-2 px-4 py-2.5 border-b border-border/40 bg-muted/5 text-xs uppercase font-bold tracking-wider text-muted-foreground">
                <span className="text-left break-words">{player1?.nickname ?? '—'}</span>
                <span className="font-mono text-foreground font-black">
                  {matchWonData.p1Legs} : {matchWonData.p2Legs}
                </span>
                <span className="text-right break-words">{player2?.nickname ?? '—'}</span>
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
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-2">
                    <span className={`text-left font-mono text-sm sm:text-base font-bold break-words ${row.w1 ? 'text-primary font-black' : 'text-foreground/80'}`}>
                      {row.v1}
                    </span>
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground text-center">
                      {row.label}
                    </span>
                    <span className={`text-right font-mono text-sm sm:text-base font-bold break-words ${row.w2 ? 'text-primary font-black' : 'text-foreground/80'}`}>
                      {row.v2}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full mt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isFinalizing}
                onClick={() => handleUndo()}
                className="h-14 sm:h-16 rounded-2xl font-black text-sm sm:text-base border-2 border-border/80 flex items-center justify-center gap-2 hover:bg-muted/30 enabled:active:scale-[0.96]"
              >
                <RotateCcw className="size-5 stroke-[2.5]" />
                <span>{tBoard('undoWinningThrow')}</span>
              </Button>
              <Button
                type="button"
                disabled={isFinalizing}
                onClick={handleFinalizeMatch}
                className="h-14 sm:h-16 rounded-2xl font-black text-sm sm:text-base bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg flex items-center justify-center gap-2 enabled:active:scale-[0.96]"
              >
                {isFinalizing ? (
                  <>
                    <Loader2 className="size-5 animate-spin" />
                    <span>{t('finalizing')}</span>
                  </>
                ) : (
                  <>
                    <Check className="size-5 stroke-[2.5]" />
                    <span>{t('finalizeMatch')}</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Throw History Dialog */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="max-w-lg">
          <DialogHeader onClose={() => setShowHistory(false)}>
            <div className="flex items-center gap-2">
              <History className="size-4 sm:size-5 text-primary" />
              <DialogTitle>{t('historyTitle')}</DialogTitle>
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
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-xs sm:text-sm text-foreground truncate">
                        {thrower?.nickname || 'Player'}
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground/70">
                        {t('leg', { current: th.leg_number })} • R{th.round_number} ({th.round_number * 3} {t('dartsShort')})
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-center font-mono">
                        {th.is_bust ? (
                          <span className="text-[10px] font-bold text-destructive px-1.5 py-0.5 rounded bg-destructive/10">
                            BUST
                          </span>
                        ) : isMax ? (
                          <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary font-black text-xs sm:text-sm">
                            +180
                          </span>
                        ) : isHighTon || isTon ? (
                          <span className="px-2 py-0.5 rounded-full border border-foreground/30 text-foreground font-bold text-xs sm:text-sm">
                            +{th.points_scored}
                          </span>
                        ) : (
                          <span className="font-bold text-xs sm:text-sm text-primary">
                            +{th.points_scored}
                          </span>
                        )}
                      </div>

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

      {/* Head-to-Head Stats Dialog */}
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

      {/* Group Standings Dialog */}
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

      {/* Reset Confirmation Dialog */}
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
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60"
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

      {/* Who Starts Resolver */}
      {showStarterResolver && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4 motion-safe:animate-in motion-safe:fade-in">
          <div className="w-full max-w-lg sm:max-w-xl p-6 sm:p-10 rounded-3xl bg-card/95 backdrop-blur-xl border-2 border-border/80 flex flex-col items-center text-center shadow-2xl">
            <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground mb-6 sm:mb-8 text-center">
              {t('whoStartsTitle')}
            </h2>

            <div className="grid grid-cols-2 gap-4 sm:gap-6 w-full">
              <button
                type="button"
                autoFocus
                disabled={isSettingStarter || !player1}
                onClick={() => player1 && handleSetStarter(player1.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm"
              >
                <div className="size-14 sm:size-18 rounded-full bg-primary text-primary-foreground font-black font-mono text-2xl sm:text-3xl shadow-lg ring-4 ring-primary/25 flex items-center justify-center">
                  1
                </div>
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary">
                  {tBoard('firstToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {player1?.nickname || 'Player 1'}
                </span>
              </button>

              <button
                type="button"
                disabled={isSettingStarter || !player2}
                onClick={() => player2 && handleSetStarter(player2.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm"
              >
                <div className="size-14 sm:size-18 rounded-full bg-muted/40 text-muted-foreground border-2 border-border/60 font-black font-mono text-2xl sm:text-3xl flex items-center justify-center">
                  2
                </div>
                <span className="text-xs sm:text-sm font-medium uppercase tracking-wider text-muted-foreground">
                  {tBoard('secondToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {player2?.nickname || 'Player 2'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tiebreaker Overlay */}
      {drawTiebreakerData && (
        <div className="fixed inset-0 z-50 bg-background/85 backdrop-blur-md flex items-center justify-center p-4 motion-safe:animate-in motion-safe:fade-in">
          <div className="w-full max-w-lg sm:max-w-xl p-6 sm:p-10 rounded-3xl bg-card/95 backdrop-blur-xl border-2 border-border/80 flex flex-col items-center text-center shadow-2xl">
            <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground mb-6 sm:mb-8 text-center">
              {t('legDrawTitle')}
            </h2>

            <div className="grid grid-cols-2 gap-4 sm:gap-6 w-full">
              <button
                type="button"
                disabled={isResolvingTiebreaker || !player1}
                onClick={() => player1 && handleResolveDraw(player1.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm"
              >
                <div
                  className={cn(
                    'size-14 sm:size-18 rounded-full flex items-center justify-center font-mono font-black text-2xl sm:text-3xl transition-all',
                    isP1FirstBull
                      ? 'bg-primary text-primary-foreground shadow-lg ring-4 ring-primary/25'
                      : 'bg-muted/40 text-muted-foreground border-2 border-border/60'
                  )}
                >
                  {isP1FirstBull ? '1' : '2'}
                </div>
                <span
                  className={cn(
                    'text-xs sm:text-sm font-bold uppercase tracking-wider',
                    isP1FirstBull ? 'text-primary' : 'text-muted-foreground'
                  )}
                >
                  {isP1FirstBull ? tBoard('firstToBull') : tBoard('secondToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {player1?.nickname || 'Player 1'}
                </span>
              </button>

              <button
                type="button"
                disabled={isResolvingTiebreaker || !player2}
                onClick={() => player2 && handleResolveDraw(player2.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm"
              >
                <div
                  className={cn(
                    'size-14 sm:size-18 rounded-full flex items-center justify-center font-mono font-black text-2xl sm:text-3xl transition-all',
                    !isP1FirstBull
                      ? 'bg-primary text-primary-foreground shadow-lg ring-4 ring-primary/25'
                      : 'bg-muted/40 text-muted-foreground border-2 border-border/60'
                  )}
                >
                  {!isP1FirstBull ? '1' : '2'}
                </div>
                <span
                  className={cn(
                    'text-xs sm:text-sm font-bold uppercase tracking-wider',
                    !isP1FirstBull ? 'text-primary' : 'text-muted-foreground'
                  )}
                >
                  {!isP1FirstBull ? tBoard('firstToBull') : tBoard('secondToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {player2?.nickname || 'Player 2'}
                </span>
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => handleUndo()}
              className="mt-4 sm:mt-6 h-12 sm:h-14 px-6 rounded-2xl text-sm sm:text-base font-bold border-2 border-border/80 flex items-center justify-center gap-2 hover:bg-muted/30"
            >
              <Undo2 className="size-4 stroke-[2.5]" />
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

      {/* Swap Scores Confirmation Dialog */}
      <Dialog open={showSwapScoresDialog} onOpenChange={setShowSwapScoresDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="size-5 text-primary shrink-0" />
              <DialogTitle>{t('swapScoresConfirmTitle')}</DialogTitle>
            </div>
            <DialogDescription>
              {t('swapScoresConfirmDesc', {
                p1: player1?.nickname || 'Player 1',
                p2: player2?.nickname || 'Player 2',
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowSwapScoresDialog(false)}
              className="rounded-xl font-semibold text-xs cursor-pointer"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                handleSwapScores();
                setShowSwapScoresDialog(false);
              }}
              className="rounded-xl font-bold text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-none"
            >
              <ArrowLeftRight className="size-3.5" />
              <span>{t('swapScores')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Board Switcher Dialog */}
      <BoardSwitcherDialog
        open={showBoardSwitcher}
        onOpenChange={setShowBoardSwitcher}
        currentBoardNumber={board?.board_number ?? 1}
        tournamentId={tournament.id}
        tournamentBoards={tournamentBoards}
        totalBoardsCount={tournament.boards_count}
        authToken={tournament.password ? createTournamentAuthToken(tournament.id, tournament.password) : undefined}
      />
    </div>
  );
}
