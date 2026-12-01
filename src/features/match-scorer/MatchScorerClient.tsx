'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { getStartingScore, resolveMatchGameMode } from '@/domain/tournament/bracket-utils';
import { getPossibleCheckoutDarts } from '@/domain/tournament/checkouts';
import { DartsAtDoublePromptDialog } from './DartsAtDoublePromptDialog';
import { useMatchScorer } from '@/features/match-scorer/useMatchScorer';
import { useMatchKeyboardInput } from '@/features/match-scorer/useMatchKeyboardInput';
import { useScorerViewMode } from '@/features/match-scorer/useScorerViewMode';
import { ScorerHeader } from '@/features/match-scorer/ScorerHeader';
import { CricketScoreboard } from './CricketScoreboard';
import { CricketKeypadSection } from './CricketKeypadSection';
import {
  type CricketDart,
  type CricketMultiplier,
  type CricketTarget,
  createEmptyCricketMarks,
  processCricketTurn,
  getCricketTargetStatus,
  canAddCricketDart,
} from '@/domain/match/cricket-engine';
import {
  addCricketDart,
  removeCricketDart,
  resolveCricketKeyAction,
} from './cricket-turn-handler';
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
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/EmptyState';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { useDismissOnBack } from '@/hooks/useDismissOnBack';
import { lockPageScroll } from '@/lib/browser/scroll-lock';
import { derivePlayerInPlayState, type GroupOverview } from '@/domain/tournament/player-in-play';
import { getGroupStandings } from '@/domain/tournament/phase-engine';
import { parseTournamentPhases, createDefaultTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { BoardSwitcherDialog } from '@/features/board-station/BoardSwitcherDialog';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import type { ThrowRow } from '@/app/match/actions';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import {
  Trophy,
  ArrowLeftRight,
  ArrowRight,
  RotateCcw,
  Check,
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
  ExternalLink,
  Eye,
  Layers,
  Wifi,
  WifiOff,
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
  isInitiallyAuthorized?: boolean;
  isOrganizer?: boolean;
  isParticipant?: boolean;
  participantPlayerId?: string | null;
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
  isInitiallyAuthorized = false,
  isOrganizer = false,
  isParticipant = false,
  participantPlayerId = null,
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
    return stored.length
      ? stored
      : createDefaultTournamentPhases(
          (tournament.bracket_type as TournamentPhaseFormat) || 'single_elimination',
          tournament.max_players || 16
        );
  }, [tournament.phases, tournament.bracket_type, tournament.max_players]);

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
    legWonData,
    setLegWonData,
    matchWonData,
    doublePromptData,
    setDoublePromptData,
    askDartsAtDouble,
    setAskDartsAtDouble,
    showHistory,
    setShowHistory,
    showStats,
    setShowStats,
    p1Stats,
    p2Stats,
    isDoubles,
    doublesTurn,
    setDartsAtDouble,
    p1AStats,
    p1BStats,
    p2AStats,
    p2BStats,
    isP1Active,
    inputColumn,
    previewCalculation,
    p1Checkout,
    p2Checkout,
    handleDigitPress,
    handleClear,
    handleBackspace,
    handleQuickScore,
    handleSelectInputColumn,
    handleToggleInputColumn,
    handleSubmitScore,
    handleManualBust,
    handleUndo,
    handleRedo,
    canRedo,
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
    isBotTurn,
    activeStationName,
    showTakeOverDialog,
    setShowTakeOverDialog,
    isTakingOver,
    handleTakeOverScoring,
    isLanConnected,
    lanRttMs,
    isOffline,
    isCricket,
    cricketLegState,
    cricketP1Mpr,
    cricketP2Mpr,
    handleSubmitCricketTurn,
  } = useMatchScorer({
    initialMatch,
    tournament,
    player1,
    player2,
    initialThrows,
    returnHref,
    onMatchFinalized,
    isInitiallyAuthorized,
    isOrganizer,
    isParticipant,
    participantPlayerId,
  });

  useMatchKeyboardInput({
    enabled: !isCricket && !isViewerMode && !isBotTurn,
    inputScore,
    inputColumn,
    isSubmitting: isSubmitting || isBotTurn,
    isUndoing,
    isFinalizing,
    isMatchCompleted: match.status === 'completed',
    canUndo: throws.length > 0,
    canRedo,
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
    onRedo: handleRedo,
    onDismissLegWon: () => setLegWonData(null),
    onSwitchColumn: handleSelectInputColumn,
    onToggleColumn: handleToggleInputColumn,
  });

  const [selectedLeg, setSelectedLeg] = useState<number>(initialMatch.current_leg);

  // Local Cricket Turn State
  const [cricketDarts, setCricketDarts] = useState<CricketDart[]>([]);
  const [cricketSlotIndex, setCricketSlotIndex] = useState<number>(0);
  const [cricketMultiplier, setCricketMultiplier] = useState<CricketMultiplier>(1);
  const defaultEmptyMarks = useMemo(() => createEmptyCricketMarks(), []);

  // Reset cricket turn buffer when current turn player or leg changes
  useEffect(() => {
    setCricketDarts([]);
    setCricketSlotIndex(0);
    setCricketMultiplier(1);
  }, [match.current_turn_player_id, match.current_leg]);

  const cricketPreviewResult = useMemo(() => {
    if (!isCricket || !cricketLegState || cricketDarts.length === 0) return null;
    return processCricketTurn(cricketLegState, isP1Active ? 1 : 2, cricketDarts);
  }, [isCricket, cricketLegState, isP1Active, cricketDarts]);

  const cricketDeadTargets = useMemo(() => {
    if (!isCricket || !cricketLegState) return new Set<CricketTarget>();
    const dead = new Set<CricketTarget>();
    const targets: CricketTarget[] = [20, 19, 18, 17, 16, 15, 25];
    for (const t of targets) {
      if (getCricketTargetStatus(t, cricketLegState.player1Marks, cricketLegState.player2Marks) === 'dead') {
        dead.add(t);
      }
    }
    return dead;
  }, [isCricket, cricketLegState]);

  const [selectedDartsAtDouble, setSelectedDartsAtDouble] = useState<number>(3);
  const latestCheckoutDartsRef = React.useRef<number | null>(null);
  latestCheckoutDartsRef.current = throws[0]?.darts_thrown ?? null;

  const possibleLegDartOptions = useMemo(() => {
    if (!legWonData?.checkoutScore) return [3];
    return getPossibleCheckoutDarts(legWonData.checkoutScore);
  }, [legWonData?.checkoutScore]);

  const possibleMatchDartOptions = useMemo(() => {
    if (!matchWonData?.checkoutScore) return [3];
    return getPossibleCheckoutDarts(matchWonData.checkoutScore);
  }, [matchWonData?.checkoutScore]);

  useEffect(() => {
    if (legWonData?.checkoutScore) {
      const opts = getPossibleCheckoutDarts(legWonData.checkoutScore);
      const recorded = latestCheckoutDartsRef.current;
      const defaultVal =
        recorded != null && opts.includes(recorded) ? recorded : opts[opts.length - 1] ?? 3;
      setSelectedDartsAtDouble(defaultVal);
      setDartsAtDouble(defaultVal, undefined, defaultVal);
    }
  }, [legWonData?.checkoutScore, setDartsAtDouble]);

  useEffect(() => {
    if (matchWonData?.checkoutScore) {
      const opts = getPossibleCheckoutDarts(matchWonData.checkoutScore);
      const recorded = latestCheckoutDartsRef.current;
      const defaultVal =
        recorded != null && opts.includes(recorded) ? recorded : opts[opts.length - 1] ?? 3;
      setSelectedDartsAtDouble(defaultVal);
      setDartsAtDouble(defaultVal, undefined, defaultVal);
    }
  }, [matchWonData?.checkoutScore, setDartsAtDouble]);

  const p1ActiveThrower =
    doublesTurn && doublesTurn.activeTeamId === player1?.id ? doublesTurn.activePlayerName : undefined;
  const p2ActiveThrower =
    doublesTurn && doublesTurn.activeTeamId === player2?.id ? doublesTurn.activePlayerName : undefined;
  const p1NextThrower =
    doublesTurn && doublesTurn.nextTeamId === player1?.id ? doublesTurn.nextPlayerName : undefined;
  const p2NextThrower =
    doublesTurn && doublesTurn.nextTeamId === player2?.id ? doublesTurn.nextPlayerName : undefined;

  // Handle 1-3 keys to set darts at double when leg won or match won overlay is displayed
  useEffect(() => {
    if (!legWonData && !matchWonData) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '3') {
        const val = Number(e.key);
        e.preventDefault();
        e.stopPropagation();
        setSelectedDartsAtDouble(val);
        setDartsAtDouble(val);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [legWonData, matchWonData, setDartsAtDouble]);

  const handleCricketTargetPress = (target: CricketTarget) => {
    if (isViewerMode || isBotTurn) return;
    const dart: CricketDart = {
      target,
      multiplier: 1,
    };
    setCricketDarts((prev) => {
      if (!canAddCricketDart(prev, dart)) return prev;
      const res = addCricketDart(prev, dart);
      setCricketSlotIndex(res.nextSlotIndex);
      return res.nextDarts;
    });
  };

  const handleCricketMissPress = () => {
    if (isViewerMode || isBotTurn) return;
    setCricketDarts((prev) => {
      if (!canAddCricketDart(prev, 'miss')) return prev;
      const res = addCricketDart(prev, 'miss');
      setCricketSlotIndex(res.nextSlotIndex);
      return res.nextDarts;
    });
  };

  const handleCricketBackspace = () => {
    setCricketDarts((prev) => {
      const res = removeCricketDart(prev);
      setCricketSlotIndex(res.nextSlotIndex);
      return res.nextDarts;
    });
  };

  const handleCricketRemoveDart = (index: number) => {
    setCricketDarts((prev) => {
      const res = removeCricketDart(prev, index);
      setCricketSlotIndex(res.nextSlotIndex);
      return res.nextDarts;
    });
  };

  const handleCricketClear = () => {
    setCricketDarts([]);
    setCricketSlotIndex(0);
    setCricketMultiplier(1);
  };

  const handleCricketUndoDart = () => {
    if (cricketDarts.length > 0) {
      handleCricketBackspace();
    } else {
      handleUndo();
    }
  };

  const handleCricketSubmitTurn = async () => {
    if (cricketDarts.length === 0) return;
    const dartsToSubmit = cricketDarts;
    setCricketDarts([]);
    setCricketSlotIndex(0);
    setCricketMultiplier(1);
    await handleSubmitCricketTurn(dartsToSubmit);
  };

  const cricketActionsRef = React.useRef({
    handleCricketTargetPress,
    handleCricketMissPress,
    handleCricketBackspace,
    handleCricketRemoveDart,
    handleCricketClear,
    handleCricketSubmitTurn,
  });
  cricketActionsRef.current = {
    handleCricketTargetPress,
    handleCricketMissPress,
    handleCricketBackspace,
    handleCricketRemoveDart,
    handleCricketClear,
    handleCricketSubmitTurn,
  };

  // Keyboard shortcut listener for Cricket
  useEffect(() => {
    if (!isCricket || isViewerMode || isBotTurn) return;
    const isModalOpen = Boolean(
      showHistory ||
      showStats ||
      showGroupStandings ||
      showBoardSwitcher ||
      showSwapScoresDialog ||
      showResetDialog ||
      matchWonData ||
      showStarterResolver ||
      drawTiebreakerData
    );

    const handleKeyDown = (e: KeyboardEvent) => {
      const action = resolveCricketKeyAction(e, {
        activeDarts: cricketDarts,
        selectedSlotIndex: cricketSlotIndex,
        selectedMultiplier: cricketMultiplier,
        isModalOpen,
        isSubmitting: isSubmitting || isBotTurn,
      });

      if (!action) return;
      e.preventDefault();

      const actions = cricketActionsRef.current;
      switch (action.type) {
        case 'set_multiplier':
          setCricketMultiplier(action.multiplier);
          break;
        case 'record_target':
          actions.handleCricketTargetPress(action.target);
          break;
        case 'record_miss':
          actions.handleCricketMissPress();
          break;
        case 'backspace':
          actions.handleCricketBackspace();
          break;
        case 'clear':
          actions.handleCricketClear();
          break;
        case 'submit':
          actions.handleCricketSubmitTurn();
          break;
        case 'select_slot':
          setCricketSlotIndex(action.index);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isCricket,
    isViewerMode,
    isBotTurn,
    cricketDarts,
    cricketSlotIndex,
    cricketMultiplier,
    isSubmitting,
    showHistory,
    showStats,
    showGroupStandings,
    showBoardSwitcher,
    showSwapScoresDialog,
    showResetDialog,
    matchWonData,
    showStarterResolver,
    drawTiebreakerData,
  ]);

  useEffect(() => {
    setSelectedLeg(match.current_leg);
  }, [match.current_leg]);

  const startingScore = getStartingScore(
    resolveMatchGameMode({ match, tournament, throws })
  );
  const matchTitle = resolveMatchDisplayTitle(match, phases, tournamentMatches, {
    tBracket: (key, vals) => tBracket(key as unknown as Parameters<typeof tBracket>[0], vals),
    tScorer: (key, vals) => t(key as unknown as Parameters<typeof t>[0], vals),
  });

  // throws are stored in reverse chronological order (newest first at index 0)
  const lastThrow = throws.length > 0 ? throws[0] : null;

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
    <div className="fixed inset-0 h-[100dvh] max-h-[100dvh] w-full bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-hidden overscroll-none font-sans z-10 pl-safe pr-safe [&_*]:shadow-none">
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
        {isCricket ? (
          /* Cricket Game Mode View (Interactive Ladder + Quick Controls, 100% Non-scrolling) */
          <div className="flex-1 min-h-0 w-full flex flex-col justify-between overflow-hidden">
            <CricketScoreboard
              player1Name={player1?.nickname || 'Player 1'}
              player2Name={player2?.nickname || 'Player 2'}
              player1Id={player1?.id}
              player2Id={player2?.id}
              player1Score={match.player1_score}
              player2Score={match.player2_score}
              player1Marks={cricketLegState?.player1Marks || defaultEmptyMarks}
              player2Marks={cricketLegState?.player2Marks || defaultEmptyMarks}
              player1LegsWon={match.player1_legs_won}
              player2LegsWon={match.player2_legs_won}
              player1Mpr={cricketP1Mpr}
              player2Mpr={cricketP2Mpr}
              activeThrowerSlot={isP1Active ? 1 : 2}
              previewMarksP1={
                cricketPreviewResult ? cricketPreviewResult.updatedState.player1Marks : undefined
              }
              previewMarksP2={
                cricketPreviewResult ? cricketPreviewResult.updatedState.player2Marks : undefined
              }
              previewScoreP1={
                cricketPreviewResult ? cricketPreviewResult.updatedState.player1Score : undefined
              }
              previewScoreP2={
                cricketPreviewResult ? cricketPreviewResult.updatedState.player2Score : undefined
              }
              previewResult={cricketPreviewResult}
              activeDarts={cricketDarts}
              canChangeStarter={canChangeStarter}
              onSelectStarter={handleSetStarter}
              onTargetPress={handleCricketTargetPress}
              deadTargets={cricketDeadTargets}
              isDoubles={isDoubles}
              p1ActiveThrower={p1ActiveThrower}
              p2ActiveThrower={p2ActiveThrower}
              p1NextThrower={p1NextThrower}
              p2NextThrower={p2NextThrower}
            />

            <CricketKeypadSection
              activeDarts={cricketDarts}
              selectedSlotIndex={cricketSlotIndex}
              selectedMultiplier={cricketMultiplier}
              previewResult={cricketPreviewResult}
              isSubmitting={isSubmitting || isBotTurn}
              canUndoDart={cricketDarts.length > 0}
              canUndoTurn={throws.length > 0}
              onSelectSlot={setCricketSlotIndex}
              onSelectMultiplier={setCricketMultiplier}
              onMissPress={handleCricketMissPress}
              onBackspace={handleCricketBackspace}
              onClear={handleCricketClear}
              onRemoveDart={handleCricketRemoveDart}
              onUndoDart={handleCricketUndoDart}
              onSubmitTurn={handleCricketSubmitTurn}
              className="mt-auto"
            />
          </div>
        ) : isChalkboard ? (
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
              inputColumn={inputColumn}
              onSelectInputColumn={handleSelectInputColumn}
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
              isDoubles={isDoubles}
              p1ActiveThrower={p1ActiveThrower}
              p2ActiveThrower={p2ActiveThrower}
              p1NextThrower={p1NextThrower}
              p2NextThrower={p2NextThrower}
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
              isDoubles={isDoubles}
              p1ActiveThrower={p1ActiveThrower}
              p2ActiveThrower={p2ActiveThrower}
              p1NextThrower={p1NextThrower}
              p2NextThrower={p2NextThrower}
            />

            <MobileKeypadSection
              inputScore={inputScore}
              inputColumn={inputColumn}
              previewCalculation={previewCalculation}
              lastThrow={lastThrow}
              throwsCount={throws.length}
              isSubmitting={isSubmitting || isBotTurn}
              isUndoing={isUndoing}
              onDigitPress={handleDigitPress}
              onBackspace={handleBackspace}
              onClear={handleClear}
              onQuickScore={handleQuickScore}
              onManualBust={handleManualBust}
              onUndo={() => handleUndo()}
              canRedo={canRedo}
              onRedo={handleRedo}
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
                {referee.user_id && (
                  <Link
                    href={`/player/${referee.user_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <span>{t('profile') || 'Profil'}</span>
                    <ArrowRight className="size-3 shrink-0 rtl:-scale-x-100" />
                  </Link>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {/* Change station button */}
              {Boolean(board || (tournamentBoards && tournamentBoards.length > 0)) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowBoardSwitcher(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97] w-full"
                >
                  <div className="flex items-center gap-2.5">
                    <Layers className="size-4 text-muted-foreground" />
                    <span>{tBoard('switchBoard')}</span>
                  </div>
                </Button>
              )}

              {/* View Switcher: Chalkboard vs Keypad */}
              {!isMobile && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPreference(isChalkboard ? 'classic' : 'simple');
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97] w-full"
                >
                  <div className="flex items-center gap-2.5">
                    <LayoutGrid className="size-4 text-primary" />
                    <span>{isChalkboard ? t('classicView') : t('simpleView')}</span>
                  </div>
                </Button>
              )}

              {/* Group Standings */}
              {hasGroups && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowGroupStandings(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97] w-full"
                >
                  <div className="flex items-center gap-2.5">
                    <Trophy className="size-4 text-primary" />
                    <span>{tGroup('title')}</span>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {tGroup('viewStandingsBtn')}
                  </span>
                </Button>
              )}

              {/* Match Stats */}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowStats(true);
                }}
                className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97] w-full"
              >
                <div className="flex items-center gap-2.5">
                  <BarChart2 className="size-4 text-primary" />
                  <span>{t('matchStats')}</span>
                </div>
              </Button>

              {/* Throw History */}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowHistory(true);
                }}
                className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97] w-full"
              >
                <div className="flex items-center gap-2.5">
                  <History className="size-4 text-primary" />
                  <span>{t('historyTitle')}</span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground font-bold">
                  ({throws.length})
                </span>
              </Button>

              {/* Ask Darts at Double Toggle */}
              {!isCricket && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setAskDartsAtDouble(!askDartsAtDouble)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setAskDartsAtDouble(!askDartsAtDouble);
                    }
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all cursor-pointer w-full select-none"
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <Target className="size-4 text-primary shrink-0" />
                    <span className="truncate">{t('askDartsAtDoubleToggle')}</span>
                  </div>
                  <Checkbox
                    checked={askDartsAtDouble}
                    onCheckedChange={(checked) => setAskDartsAtDouble(Boolean(checked))}
                    className="size-5 rounded-full shrink-0"
                    aria-label={t('askDartsAtDoubleToggle')}
                  />
                </div>
              )}

              {/* Swap Scores Between Players */}
              {match.status !== 'completed' && match.status !== 'walkover' && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowSwapScoresDialog(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97] w-full"
                >
                  <div className="flex items-center gap-2.5">
                    <ArrowLeftRight className="size-4 text-primary" />
                    <span>{t('swapScores')}</span>
                  </div>
                </Button>
              )}

              {/* Reopen Match (if completed) */}
              {(match.status === 'completed' || match.status === 'walkover') && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isReopeningMatch}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleReopenMatch();
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all enabled:active:scale-[0.97] w-full"
                >
                  <div className="flex items-center gap-2.5">
                    {isReopeningMatch ? (
                      <Loader2 className="size-4 animate-spin text-primary" />
                    ) : (
                      <Play className="size-4 text-primary fill-current" />
                    )}
                    <span>{t('reopenMatch')}</span>
                  </div>
                </Button>
              )}

              {/* Reset Match (if in progress or completed) */}
              {(match.status === 'in_progress' || match.status === 'completed' || match.status === 'walkover') && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isResettingMatch}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowResetDialog(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10 transition-all enabled:active:scale-[0.97] w-full"
                >
                  <div className="flex items-center gap-2.5">
                    <RotateCcw className="size-4 text-destructive" />
                    <span>{t('resetMatch')}</span>
                  </div>
                </Button>
              )}

              {/* Link to TV */}
              {tournament.id !== 'adhoc' && (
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
                  <ExternalLink className="size-3.5 text-muted-foreground shrink-0" />
                </Link>
              )}
            </div>

            {/* Connection Status: icon and text only, no colored dots, no distracting colors */}
            {tournament.id !== 'adhoc' && (
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-border/40 bg-card/30 text-xs text-muted-foreground">
                <div className="flex items-center gap-2 min-w-0">
                  {isOffline ? (
                    <WifiOff className="size-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <Wifi className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">
                    {isLanConnected ? 'LAN' : isOffline ? t('offlineStatus') : t('cloudRelay')}
                  </span>
                </div>
                {isLanConnected && lanRttMs != null && (
                  <span className="font-mono text-[11px] text-muted-foreground shrink-0">{lanRttMs}ms</span>
                )}
              </div>
            )}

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
      <Dialog
        open={Boolean(legWonData && !matchWonData)}
        onOpenChange={(open) => !open && setLegWonData(null)}
      >
        <DialogContent
          disableBackDismiss
          className="max-w-lg sm:max-w-xl density-distance p-6 sm:p-10 flex flex-col items-center text-center shadow-2xl"
        >
          <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground mb-2 text-center">
            {t('legWonTitle')}
          </h2>
          <p className="text-xl sm:text-3xl font-black text-primary break-words text-center leading-tight mb-4 sm:mb-6">
            {legWonData?.winnerName}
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

          {/* Darts at Double in Winning Turn */}
          {possibleLegDartOptions.length > 0 && (
            <div className="my-3 sm:my-4 text-left w-full">
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-muted-foreground block mb-2 sm:mb-3 text-center">
                {t('dartsAtDoublePrompt')}
              </span>
              <div
                className={cn(
                  'grid gap-3 w-full',
                  possibleLegDartOptions.length === 1 && 'grid-cols-1',
                  possibleLegDartOptions.length === 2 && 'grid-cols-2',
                  possibleLegDartOptions.length >= 3 && 'grid-cols-3'
                )}
              >
                {possibleLegDartOptions.map((numDarts) => {
                  const isSelected = selectedDartsAtDouble === numDarts;
                  return (
                    <Button
                      key={numDarts}
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSelectedDartsAtDouble(numDarts);
                        setDartsAtDouble(numDarts, undefined, numDarts);
                      }}
                      className={cn(
                        'h-12 sm:h-14 rounded-2xl text-sm sm:text-base font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs border-2 w-full',
                        isSelected
                          ? 'bg-card text-foreground border-primary ring-2 ring-primary/40 hover:bg-card hover:text-foreground'
                          : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/80'
                      )}
                    >
                      <span>{t('dartsCount', { count: numDarts })}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          <Button
            type="button"
            onClick={() => setLegWonData(null)}
            className="w-full h-14 sm:h-16 rounded-2xl font-black text-base sm:text-xl shadow-lg flex items-center justify-center gap-2 mt-4 enabled:active:scale-[0.96]"
          >
            <span>{t('nextLegBtn')}</span>
            <ChevronRight className="size-5 sm:size-6 stroke-[3] rtl:-scale-x-100" />
          </Button>
        </DialogContent>
      </Dialog>

      {/* Match Victory Overlay */}
      <Dialog
        open={Boolean(matchWonData)}
        onOpenChange={() => {}}
      >
        <DialogContent
          disableBackDismiss
          className="max-w-lg sm:max-w-xl density-distance p-6 sm:p-10 flex flex-col items-center text-center shadow-2xl max-h-[90dvh] overflow-y-auto"
        >
          <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground mb-2 text-center">
            {t('victoryTitle')}
          </h2>
          <p className="text-xl sm:text-3xl font-black text-primary break-words text-center leading-tight mb-4">
            {matchWonData?.winnerName}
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
              {matchWonData?.p1Legs} : {matchWonData?.p2Legs}
            </div>
          </div>

          {/* Darts at Double in Winning Turn */}
          {possibleMatchDartOptions.length > 0 && (
            <div className="my-2 sm:my-3 text-left w-full">
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-muted-foreground block mb-2 sm:mb-3 text-center">
                {t('dartsAtDoublePrompt')}
              </span>
              <div
                className={cn(
                  'grid gap-3 w-full',
                  possibleMatchDartOptions.length === 1 && 'grid-cols-1',
                  possibleMatchDartOptions.length === 2 && 'grid-cols-2',
                  possibleMatchDartOptions.length >= 3 && 'grid-cols-3'
                )}
              >
                {possibleMatchDartOptions.map((numDarts) => {
                  const isSelected = selectedDartsAtDouble === numDarts;
                  return (
                    <Button
                      key={numDarts}
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSelectedDartsAtDouble(numDarts);
                        setDartsAtDouble(numDarts, undefined, numDarts);
                      }}
                      className={cn(
                        'h-12 sm:h-14 rounded-2xl text-sm sm:text-base font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs border-2 w-full',
                        isSelected
                          ? 'bg-card text-foreground border-primary ring-2 ring-primary/40 hover:bg-card hover:text-foreground'
                          : 'border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/80'
                      )}
                    >
                      <span>{t('dartsCount', { count: numDarts })}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="w-full rounded-2xl border-2 border-border/60 bg-background/40 overflow-hidden my-2">
            <div className="grid grid-cols-[1fr_auto_1fr] gap-2 px-4 py-2.5 border-b border-border/40 bg-muted/5 text-xs uppercase font-bold tracking-wider text-muted-foreground">
              <span className="text-left break-words">{player1?.nickname ?? '—'}</span>
              <span className="font-mono text-foreground font-black">
                {matchWonData?.p1Legs} : {matchWonData?.p2Legs}
              </span>
              <span className="text-right break-words">{player2?.nickname ?? '—'}</span>
            </div>
            <div className="divide-y divide-border/30">
              {[
                { label: t('avgPerTurn'), v1: p1Stats.threeDartAvg.toFixed(1), v2: p2Stats.threeDartAvg.toFixed(1), w1: p1Stats.threeDartAvg > p2Stats.threeDartAvg, w2: p2Stats.threeDartAvg > p1Stats.threeDartAvg },
                {
                  label: t('doublePercentage'),
                  v1: p1Stats.doublePercentage !== null ? `${p1Stats.doublePercentage.toFixed(1)}%` : '—',
                  v2: p2Stats.doublePercentage !== null ? `${p2Stats.doublePercentage.toFixed(1)}%` : '—',
                  w1: p1Stats.doublePercentage !== null && (p2Stats.doublePercentage === null || p1Stats.doublePercentage > p2Stats.doublePercentage),
                  w2: p2Stats.doublePercentage !== null && (p1Stats.doublePercentage === null || p2Stats.doublePercentage > p1Stats.doublePercentage),
                },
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
              <span>{t('undoWinningThrow')}</span>
            </Button>
            <Button
              type="button"
              disabled={isFinalizing}
              onClick={handleFinalizeMatch}
              celebrateOnClick
              className="h-14 sm:h-16 rounded-2xl font-black text-sm sm:text-base shadow-lg flex items-center justify-center gap-2 enabled:active:scale-[0.96]"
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
        </DialogContent>
      </Dialog>

      {/* Non-Checkout Throws on Double Prompt (score <= 50) */}
      <DartsAtDoublePromptDialog
        open={Boolean(doublePromptData)}
        scoreBefore={doublePromptData?.scoreBefore ?? 50}
        playerNickname={doublePromptData?.playerNickname}
        onSelect={(count) => {
          if (doublePromptData?.throwId) {
            setDartsAtDouble(count, doublePromptData.throwId);
          }
          setDoublePromptData(null);
        }}
        onDismiss={() => setDoublePromptData(null)}
      />

      {/* Throw History Dialog */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent size="lg">
          <DialogHeader
            icon={<History className="size-4 sm:size-5 text-primary" />}
            title={t('historyTitle')}
            description={`${t('totalDarts')}: ${throws.length * 3} • ${throws.length} ${t('history')}`}
            onClose={() => setShowHistory(false)}
          />

          <DialogBody className="p-0 gap-0 divide-y divide-border/25">
            {throws.length === 0 ? (
              <div className="p-4 sm:p-6">
                <EmptyState
                  size="compact"
                  icon={<History />}
                  title={t('noHistory')}
                />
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
        <DialogContent size="lg">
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
        <DialogContent size="sm">
          <DialogHeader
            icon={<RotateCcw className="size-5 text-destructive shrink-0" />}
            title={t('resetMatchModalTitle')}
            onClose={() => setShowResetDialog(false)}
          />

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('resetMatchModalDesc')}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isResettingMatch}
              onClick={() => setShowResetDialog(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isResettingMatch}
              onClick={handleResetMatch}
              className="gap-1.5"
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
        <Dialog
          open={showStarterResolver}
          onOpenChange={() => {}}
        >
          <DialogContent
            disableBackDismiss
            className="max-w-lg sm:max-w-xl density-distance p-6 sm:p-10 flex flex-col items-center text-center shadow-2xl"
          >
            <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground text-center">
              {t('whoStartsTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-2 mb-6 sm:mb-8 text-center max-w-sm sm:max-w-md">
              {t('whoStartsSubtitle')}
            </p>

            <div className="grid grid-cols-2 gap-4 sm:gap-6 w-full">
              <Button
                type="button"
                variant="outline"
                autoFocus
                disabled={isSettingStarter || !player1}
                onClick={() => player1 && handleSetStarter(player1.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm h-auto whitespace-normal w-full"
              >
                <div className="size-14 sm:size-18 rounded-full bg-primary text-primary-foreground font-black font-mono text-2xl sm:text-3xl shadow-lg ring-4 ring-primary/25 flex items-center justify-center">
                  1
                </div>
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary">
                  {t('firstToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {player1?.nickname || tBoard('playerFallback1')}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={isSettingStarter || !player2}
                onClick={() => player2 && handleSetStarter(player2.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm h-auto whitespace-normal w-full"
              >
                <div className="size-14 sm:size-18 rounded-full bg-muted/40 text-muted-foreground border-2 border-border/60 font-black font-mono text-2xl sm:text-3xl flex items-center justify-center">
                  2
                </div>
                <span className="text-xs sm:text-sm font-medium uppercase tracking-wider text-muted-foreground">
                  {t('secondToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {player2?.nickname || tBoard('playerFallback2')}
                </span>
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Tiebreaker Overlay */}
      {drawTiebreakerData && (
        <Dialog
          open={Boolean(drawTiebreakerData)}
          onOpenChange={(open) => !open && handleUndo()}
        >
          <DialogContent
            disableBackDismiss
            className="max-w-lg sm:max-w-xl density-distance p-6 sm:p-10 flex flex-col items-center text-center shadow-2xl"
          >
            <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground text-center">
              {t('legDrawTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-2 mb-6 sm:mb-8 text-center max-w-sm sm:max-w-md">
              {t('legDrawSubtitle')}
            </p>

            <div className="grid grid-cols-2 gap-4 sm:gap-6 w-full">
              <Button
                type="button"
                variant="outline"
                disabled={isResolvingTiebreaker || !player1}
                onClick={() => player1 && handleResolveDraw(player1.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm h-auto whitespace-normal w-full"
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
                  {isP1FirstBull ? t('firstToBull') : t('secondToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {player1?.nickname || tBoard('playerFallback1')}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={isResolvingTiebreaker || !player2}
                onClick={() => player2 && handleResolveDraw(player2.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm h-auto whitespace-normal w-full"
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
                  {!isP1FirstBull ? t('firstToBull') : t('secondToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {player2?.nickname || tBoard('playerFallback2')}
                </span>
              </Button>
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
          </DialogContent>
        </Dialog>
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
        <DialogContent size="sm">
          <DialogHeader
            icon={<ArrowLeftRight />}
            title={t('swapScoresConfirmTitle')}
            onClose={() => setShowSwapScoresDialog(false)}
          />
          <DialogBody>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('swapScoresConfirmDesc', {
                p1: player1?.nickname || 'Player 1',
                p2: player2?.nickname || 'Player 2',
              })}
            </p>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowSwapScoresDialog(false)}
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
              className="gap-1.5"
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
