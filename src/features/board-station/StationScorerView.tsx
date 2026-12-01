'use client';

import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { ScorerHeader } from '@/features/match-scorer/ScorerHeader';
import { ChalkboardHistoryTable } from '@/features/match-scorer/ChalkboardHistoryTable';
import { ChalkboardBottomScoreboard } from '@/features/match-scorer/ChalkboardBottomScoreboard';
import { MobileTopScoreboard } from '@/features/match-scorer/MobileTopScoreboard';
import { MobileKeypadSection } from '@/features/match-scorer/MobileKeypadSection';
import { MatchStatsPanel } from '@/features/match-scorer/MatchStatsPanel';
import { GroupStandingsDialog } from '@/features/group-stage/GroupStandingsDialog';
import { BoardSwitcherDialog } from '@/features/board-station/BoardSwitcherDialog';
import { CricketScoreboard } from '@/features/match-scorer/CricketScoreboard';
import { CricketKeypadSection } from '@/features/match-scorer/CricketKeypadSection';
import {
  processCricketTurn,
  getCricketTargetStatus,
  createEmptyCricketMarks,
  type CricketTarget,
  type CricketMultiplier,
  type CricketDart,
  canAddCricketDart,
} from '@/domain/match/cricket-engine';
import {
  addCricketDart,
  removeCricketDart,
  resolveCricketKeyAction,
} from '@/features/match-scorer/cricket-turn-handler';
import { useScorerViewMode } from '@/features/match-scorer/useScorerViewMode';
import { getStartingScore, resolveMatchGameMode } from '@/domain/tournament/bracket-utils';
import { getPossibleCheckoutDarts } from '@/domain/tournament/checkouts';
import { DartsAtDoublePromptDialog } from '@/features/match-scorer/DartsAtDoublePromptDialog';
import { getLegStarterPlayerId } from '@/domain/match/scoring';
import { parseTournamentPhases, createDefaultTournamentPhases, type TournamentPhaseFormat } from '@/domain/tournament/phases';
import { derivePlayerInPlayState, type GroupOverview } from '@/domain/tournament/player-in-play';
import { getGroupStandings } from '@/domain/tournament/phase-engine';
import { resolveMatchDisplayTitle } from '@/features/match-scorer/match-title';
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { useDismissOnBack } from '@/hooks/useDismissOnBack';
import { lockPageScroll } from '@/lib/browser/scroll-lock';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  ArrowLeftRight,
  BarChart2,
  Check,
  ChevronRight,
  LayoutGrid,
  RotateCcw,
  Target,
  Trophy,
  X,
} from '@/components/icons';
import type { useStationController } from './useStationController';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

interface StationScorerViewProps {
  controller: ReturnType<typeof useStationController>;
  tournamentBoards?: BoardRow[];
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  onExitToIdle?: () => void;
}

export function StationScorerView({
  controller,
  tournamentBoards = [],
  tournamentMatches = [],
  tournamentPlayers = [],
  onExitToIdle,
}: StationScorerViewProps) {
  const t = useTranslations('MatchScorer');
  const tBracket = useTranslations('Tournament.bracket');
  const tCommon = useTranslations('Common');
  const tGroup = useTranslations('GroupStage');
  const tBoard = useTranslations('Tournament.boardPanel');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { mode: viewMode, isMobile, setPreference } = useScorerViewMode();
  // Desktop defaults to chalkboard table; mobile defaults to thumb keypad
  const isChalkboard = viewMode === 'simple' && !isMobile;

  useDismissOnBack({
    isOpen: mobileMenuOpen,
    onDismiss: () => setMobileMenuOpen(false),
  });

  // Handle Enter key to dismiss Leg Won dialog and continue
  useEffect(() => {
    if (!controller.legWonData) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        controller.setLegWonData(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [controller]);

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

  const startingScore = useMemo(() => {
    return (
      controller.session?.startingScore ??
      getStartingScore(
        resolveMatchGameMode({
          match: controller.currentMatch,
          tournament: controller.tournament,
          throws: controller.throws,
        })
      )
    );
  }, [
    controller.session?.startingScore,
    controller.currentMatch,
    controller.tournament,
    controller.throws,
  ]);

  // throws are stored in reverse chronological order (newest first at index 0)
  const lastThrow =
    controller.throws.length > 0 ? controller.throws[0] : null;

  // Group standings overviews if tournament has groups
  const phases = useMemo(() => {
    const stored = parseTournamentPhases(controller.tournament.phases);
    return stored.length
      ? stored
      : createDefaultTournamentPhases(
          (controller.tournament.bracket_type as TournamentPhaseFormat) || 'single_elimination',
          controller.tournament.max_players || 16
        );
  }, [controller.tournament.phases, controller.tournament.bracket_type, controller.tournament.max_players]);

  const matchTitle = controller.currentMatch
    ? resolveMatchDisplayTitle(controller.currentMatch, phases, tournamentMatches, {
        tBracket: (key, vals) => tBracket(key as unknown as Parameters<typeof tBracket>[0], vals),
        tScorer: (key, vals) => t(key as unknown as Parameters<typeof t>[0], vals),
      })
    : controller.tournament.name;

  const playerInPlayState = useMemo(() => {
    if (!tournamentMatches.length || !controller.player1) return null;
    return derivePlayerInPlayState(
      controller.player1.id,
      controller.tournament,
      tournamentMatches,
      tournamentPlayers,
      tournamentBoards,
      phases
    );
  }, [
    controller.player1,
    controller.tournament,
    tournamentMatches,
    tournamentPlayers,
    tournamentBoards,
    phases,
  ]);

  const allGroupOverviews = useMemo<GroupOverview[]>(() => {
    if (playerInPlayState?.allGroups && playerInPlayState.allGroups.length > 0) {
      return playerInPlayState.allGroups;
    }
    if (!tournamentMatches.length) return [];
    const groupMatches = tournamentMatches.filter((m) => m.group_number != null);
    if (!groupMatches.length) return [];

    const distinctGroups = Array.from(new Set(groupMatches.map((m) => m.group_number!))).sort(
      (a, b) => a - b
    );
    const maxGroup = Math.max(...distinctGroups, 1);
    const standingsByGroup = getGroupStandings(groupMatches, tournamentPlayers, maxGroup);

    return distinctGroups.map((gNum) => ({
      groupNumber: gNum,
      standings: standingsByGroup[gNum - 1] ?? [],
      matches: groupMatches.filter((m) => m.group_number === gNum),
    }));
  }, [playerInPlayState, tournamentMatches, tournamentPlayers]);

  const isGroupStageFinished = useMemo(() => {
    const groupMatches = tournamentMatches.filter((m) => m.group_number != null);
    if (groupMatches.length === 0) return true;
    const allGroupMatchesSettled = groupMatches.every(
      (m) => m.status === 'completed' || m.status === 'walkover' || m.status === 'cancelled'
    );
    const hasKnockoutMatches = tournamentMatches.some(
      (m) => (m.phase_index ?? 0) > 0 || (m.group_number == null && m.round != null)
    );
    return hasKnockoutMatches || (allGroupMatchesSettled && controller.currentMatch?.group_number == null);
  }, [tournamentMatches, controller.currentMatch?.group_number]);

  const hasGroups = !isGroupStageFinished && (allGroupOverviews.length > 0 || controller.currentMatch?.group_number != null);

  const firstBullThrowerId = useMemo(() => {
    if (!controller.session) return controller.player1?.id;
    return (
      getLegStarterPlayerId(controller.session, controller.session.currentLeg) ||
      controller.player1?.id
    );
  }, [controller.session, controller.player1?.id]);

  const isP1FirstBull = controller.player1?.id === firstBullThrowerId;

  const p1ActiveThrower =
    controller.doublesTurn && controller.doublesTurn.activeTeamId === controller.player1?.id
      ? controller.doublesTurn.activePlayerName
      : undefined;
  const p2ActiveThrower =
    controller.doublesTurn && controller.doublesTurn.activeTeamId === controller.player2?.id
      ? controller.doublesTurn.activePlayerName
      : undefined;
  const p1NextThrower =
    controller.doublesTurn && controller.doublesTurn.nextTeamId === controller.player1?.id
      ? controller.doublesTurn.nextPlayerName
      : undefined;
  const p2NextThrower =
    controller.doublesTurn && controller.doublesTurn.nextTeamId === controller.player2?.id
      ? controller.doublesTurn.nextPlayerName
      : undefined;

  const possibleDartOptions = useMemo(() => {
    if (!controller.legWonData?.checkoutScore) return [3];
    return getPossibleCheckoutDarts(controller.legWonData.checkoutScore);
  }, [controller.legWonData?.checkoutScore]);

  const possibleMatchDartOptions = useMemo(() => {
    if (!controller.matchWonData?.checkoutScore) return [3];
    return getPossibleCheckoutDarts(controller.matchWonData.checkoutScore);
  }, [controller.matchWonData?.checkoutScore]);

  const [selectedCheckoutDarts, setSelectedCheckoutDarts] = useState<number>(3);

  useEffect(() => {
    if (controller.legWonData?.checkoutScore) {
      const opts = getPossibleCheckoutDarts(controller.legWonData.checkoutScore);
      setSelectedCheckoutDarts(opts[opts.length - 1] ?? 3);
    }
  }, [controller.legWonData?.checkoutScore]);

  useEffect(() => {
    if (controller.matchWonData?.checkoutScore) {
      const opts = getPossibleCheckoutDarts(controller.matchWonData.checkoutScore);
      setSelectedCheckoutDarts(opts[opts.length - 1] ?? 3);
    }
  }, [controller.matchWonData?.checkoutScore]);

  // Handle Enter / Space / 1-3 to continue match when leg won modal is displayed
  const { legWonData, setLegWonData, setDartsAtDouble } = controller;
  useEffect(() => {
    if (!legWonData) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '3') {
        const val = Number(e.key);
        if (possibleDartOptions.includes(val)) {
          e.preventDefault();
          e.stopPropagation();
          setSelectedCheckoutDarts(val);
          setDartsAtDouble(val, undefined, val);
          return;
        }
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        setLegWonData(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [legWonData, setLegWonData, possibleDartOptions, setDartsAtDouble]);

  // Handle Backspace (undo last throw), 1-3, and Enter when match won modal is displayed
  const { matchWonData, setMatchWonData, undoLastThrow, finalizeMatch } = controller;
  useEffect(() => {
    if (!matchWonData) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        undoLastThrow();
        setMatchWonData(null);
        return;
      }
      if (e.key >= '1' && e.key <= '3') {
        const val = Number(e.key);
        if (possibleMatchDartOptions.includes(val)) {
          e.preventDefault();
          e.stopPropagation();
          setSelectedCheckoutDarts(val);
          setDartsAtDouble(val, undefined, val);
          return;
        }
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        void finalizeMatch();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [matchWonData, setMatchWonData, undoLastThrow, possibleMatchDartOptions, finalizeMatch, setDartsAtDouble]);

  // Handle 1 and 2 keys when starter resolver overlay is displayed
  const { showStarterResolver, setStarter, player1, player2 } = controller;
  useEffect(() => {
    if (!showStarterResolver) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1') {
        e.preventDefault();
        e.stopPropagation();
        if (player1) setStarter(player1.id);
      } else if (e.key === '2') {
        e.preventDefault();
        e.stopPropagation();
        if (player2) setStarter(player2.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [showStarterResolver, setStarter, player1, player2]);

  // Handle 1, 2, and Backspace keys when draw tiebreaker overlay is displayed
  const { drawTiebreakerData, resolveDraw } = controller;
  useEffect(() => {
    if (!drawTiebreakerData) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        undoLastThrow();
        return;
      }
      if (e.key === '1') {
        e.preventDefault();
        e.stopPropagation();
        const firstPlayer = isP1FirstBull ? player1 : player2;
        if (firstPlayer) resolveDraw(firstPlayer.id);
      } else if (e.key === '2') {
        e.preventDefault();
        e.stopPropagation();
        const secondPlayer = isP1FirstBull ? player2 : player1;
        if (secondPlayer) resolveDraw(secondPlayer.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [drawTiebreakerData, isP1FirstBull, player1, player2, resolveDraw, undoLastThrow]);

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
  }, [controller.session?.currentTurnPlayerId, controller.session?.currentLeg]);

  const cricketPreviewResult = useMemo(() => {
    if (!controller.isCricket || !controller.cricketLegState || cricketDarts.length === 0) return null;
    return processCricketTurn(controller.cricketLegState, controller.isP1Active ? 1 : 2, cricketDarts);
  }, [controller.isCricket, controller.cricketLegState, controller.isP1Active, cricketDarts]);

  const cricketDeadTargets = useMemo(() => {
    if (!controller.isCricket || !controller.cricketLegState) return new Set<CricketTarget>();
    const dead = new Set<CricketTarget>();
    const targets: CricketTarget[] = [20, 19, 18, 17, 16, 15, 25];
    for (const t of targets) {
      if (getCricketTargetStatus(t, controller.cricketLegState.player1Marks, controller.cricketLegState.player2Marks) === 'dead') {
        dead.add(t);
      }
    }
    return dead;
  }, [controller.isCricket, controller.cricketLegState]);

  const handleCricketTargetPress = useCallback((target: CricketTarget) => {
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
  }, []);

  const handleCricketMissPress = useCallback(() => {
    setCricketDarts((prev) => {
      if (!canAddCricketDart(prev, 'miss')) return prev;
      const res = addCricketDart(prev, 'miss');
      setCricketSlotIndex(res.nextSlotIndex);
      return res.nextDarts;
    });
  }, []);

  const handleCricketBackspace = useCallback(() => {
    setCricketDarts((prev) => {
      const res = removeCricketDart(prev);
      setCricketSlotIndex(res.nextSlotIndex);
      return res.nextDarts;
    });
  }, []);

  const handleCricketRemoveDart = useCallback((index: number) => {
    setCricketDarts((prev) => {
      const res = removeCricketDart(prev, index);
      setCricketSlotIndex(res.nextSlotIndex);
      return res.nextDarts;
    });
  }, []);

  const handleCricketClear = useCallback(() => {
    setCricketDarts([]);
    setCricketSlotIndex(0);
    setCricketMultiplier(1);
  }, []);

  const handleCricketUndoDart = useCallback(() => {
    if (cricketDarts.length > 0) {
      handleCricketBackspace();
    } else {
      controller.undoLastThrow();
    }
  }, [cricketDarts.length, handleCricketBackspace, controller]);

  const handleCricketSubmitTurn = useCallback(() => {
    if (cricketDarts.length === 0) return;
    const dartsToSubmit = cricketDarts;
    setCricketDarts([]);
    setCricketSlotIndex(0);
    setCricketMultiplier(1);
    controller.submitCricketTurn(dartsToSubmit);
  }, [cricketDarts, controller]);

  // Keyboard shortcut listener for Cricket
  useEffect(() => {
    if (!controller.isCricket) return;
    const isModalOpen = Boolean(
      controller.showStats ||
      controller.showGroupStandings ||
      controller.showBoardSwitcher ||
      controller.showSwapScoresDialog ||
      controller.showResetDialog ||
      controller.matchWonData ||
      controller.showStarterResolver ||
      controller.drawTiebreakerData ||
      mobileMenuOpen
    );

    const handleKeyDown = (e: KeyboardEvent) => {
      const action = resolveCricketKeyAction(e, {
        activeDarts: cricketDarts,
        selectedSlotIndex: cricketSlotIndex,
        selectedMultiplier: cricketMultiplier,
        isModalOpen,
        isSubmitting: false,
      });

      if (!action) return;
      e.preventDefault();

      switch (action.type) {
        case 'set_multiplier':
          setCricketMultiplier(action.multiplier);
          break;
        case 'record_target':
          handleCricketTargetPress(action.target);
          break;
        case 'record_miss':
          handleCricketMissPress();
          break;
        case 'backspace':
          handleCricketBackspace();
          break;
        case 'clear':
          handleCricketClear();
          break;
        case 'submit':
          handleCricketSubmitTurn();
          break;
        case 'select_slot':
          setCricketSlotIndex(action.index);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    controller.isCricket,
    cricketDarts,
    cricketSlotIndex,
    cricketMultiplier,
    mobileMenuOpen,
    controller,
    handleCricketTargetPress,
    handleCricketMissPress,
    handleCricketBackspace,
    handleCricketClear,
    handleCricketSubmitTurn,
  ]);

  return (
    <div className="fixed inset-0 h-[100dvh] max-h-[100dvh] w-full bg-background/80 backdrop-blur-[1px] text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-hidden overscroll-none font-sans z-10 pl-safe pr-safe [&_*]:shadow-none">
      {/* Top Scorer Header */}
      <ScorerHeader
        title={matchTitle}
        boardNumber={controller.board.board_number}
        tournamentName={controller.tournament.name}
        refereeName={controller.referee?.nickname}
        onOpenMenu={() => setMobileMenuOpen(true)}
        onOpenBoardSwitcher={() => controller.setShowBoardSwitcher(true)}
        onBack={onExitToIdle || controller.returnToIdle}
      />

      {/* 3. Main Scoring Workstation */}
      {controller.isCricket ? (
        /* Cricket Game Mode View (Interactive Ladder + Quick Controls, 100% Non-scrolling) */
        <main className="flex-1 min-h-0 w-full flex flex-col justify-between overflow-hidden">
          <CricketScoreboard
            player1Name={controller.player1?.nickname || 'Player 1'}
            player2Name={controller.player2?.nickname || 'Player 2'}
            player1Id={controller.player1?.id}
            player2Id={controller.player2?.id}
            player1Score={controller.session?.player1Score ?? 0}
            player2Score={controller.session?.player2Score ?? 0}
            player1Marks={controller.cricketLegState?.player1Marks || defaultEmptyMarks}
            player2Marks={controller.cricketLegState?.player2Marks || defaultEmptyMarks}
            player1LegsWon={controller.session?.player1LegsWon ?? 0}
            player2LegsWon={controller.session?.player2LegsWon ?? 0}
            player1Mpr={controller.cricketP1Mpr}
            player2Mpr={controller.cricketP2Mpr}
            activeThrowerSlot={controller.isP1Active ? 1 : 2}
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
            canChangeStarter={controller.canChangeStarter}
            onSelectStarter={controller.setStarter}
            onTargetPress={handleCricketTargetPress}
            deadTargets={cricketDeadTargets}
            isDoubles={controller.isDoubles}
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
            isSubmitting={false}
            canUndoDart={cricketDarts.length > 0}
            canUndoTurn={controller.throws.length > 0}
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
        </main>
      ) : isChalkboard ? (
        /* Landscape / Web Chalkboard Table View */
        <main className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
          <ChalkboardHistoryTable
            player1={controller.player1}
            player2={controller.player2}
            startingScore={startingScore}
            throws={controller.throws}
            currentLeg={controller.session?.currentLeg ?? 1}
            selectedLeg={controller.selectedLeg}
            onSelectLeg={controller.setSelectedLeg}
            isP1Active={controller.isP1Active}
            inputScore={controller.inputScore}
            inputColumn={controller.inputColumn}
            onSelectInputColumn={controller.setInputColumn}
            previewCalculation={controller.previewCalculation}
            canEdit={true}
            onEditThrow={controller.editThrow}
            canChangeStarter={controller.canChangeStarter}
            onSelectStarter={controller.setStarter}
            maxTurnsPerLeg={controller.session?.maxTurnsPerLeg}
          />

          <ChalkboardBottomScoreboard
            player1={controller.player1}
            player2={controller.player2}
            p1Score={controller.session?.player1Score ?? startingScore}
            p2Score={controller.session?.player2Score ?? startingScore}
            p1LegsWon={controller.session?.player1LegsWon ?? 0}
            p2LegsWon={controller.session?.player2LegsWon ?? 0}
            isP1Active={controller.isP1Active}
            p1Checkout={controller.p1Checkout}
            p2Checkout={controller.p2Checkout}
            p1Stats={controller.matchStats.player1}
            p2Stats={controller.matchStats.player2}
            canChangeStarter={controller.canChangeStarter}
            onSelectStarter={controller.setStarter}
            isDoubles={controller.isDoubles}
            p1ActiveThrower={p1ActiveThrower}
            p2ActiveThrower={p2ActiveThrower}
            p1NextThrower={p1NextThrower}
            p2NextThrower={p2NextThrower}
          />
        </main>
      ) : (
        /* Mobile Portrait View: Top Scoreboard + Touch Keypad */
        <main className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
          <MobileTopScoreboard
            player1={controller.player1}
            player2={controller.player2}
            p1Score={controller.session?.player1Score ?? startingScore}
            p2Score={controller.session?.player2Score ?? startingScore}
            p1LegsWon={controller.session?.player1LegsWon ?? 0}
            p2LegsWon={controller.session?.player2LegsWon ?? 0}
            legsToWin={controller.session?.legsToWin ?? 3}
            isP1Active={controller.isP1Active}
            p1Checkout={controller.p1Checkout}
            p2Checkout={controller.p2Checkout}
            p1Stats={controller.matchStats.player1}
            p2Stats={controller.matchStats.player2}
            canChangeStarter={controller.canChangeStarter}
            onSelectPlayer={(slot) => {
              if (slot === 1 && controller.player1) controller.setStarter(controller.player1.id);
              if (slot === 2 && controller.player2) controller.setStarter(controller.player2.id);
            }}
            isDoubles={controller.isDoubles}
            p1ActiveThrower={p1ActiveThrower}
            p2ActiveThrower={p2ActiveThrower}
            p1NextThrower={p1NextThrower}
            p2NextThrower={p2NextThrower}
          />

          <MobileKeypadSection
            inputScore={controller.inputScore}
            inputColumn={controller.inputColumn}
            previewCalculation={controller.previewCalculation}
            lastThrow={lastThrow}
            throwsCount={controller.throws.length}
            isSubmitting={false}
            isUndoing={false}
            onDigitPress={controller.appendDigit}
            onBackspace={controller.deleteDigit}
            onClear={controller.clearInput}
            onQuickScore={controller.handleQuickScore}
            onManualBust={controller.manualBust}
            onUndo={controller.undoLastThrow}
            canRedo={controller.canRedo}
            onRedo={controller.handleRedo}
            onSubmit={() => controller.submitScore()}
          />
        </main>
      )}

      {/* 4. Options Sheet (Reusing existing menu overlay) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50">
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity animate-in fade-in-0 duration-150"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('menuTitle')}
            className="fixed inset-x-3 sm:inset-x-auto sm:right-6 top-3 sm:w-[420px] max-h-[calc(100vh-1.5rem)] overflow-y-auto rounded-3xl border border-border/60 bg-card/95 p-5 backdrop-blur-2xl flex flex-col gap-4 animate-in fade-in-0 zoom-in-95 duration-150 z-50 select-none stylized-scrollbar"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-primary/10 border border-primary/25 text-primary">
                  #{controller.board.board_number}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-bold truncate text-foreground">
                    {tBoard('boardTitle', { number: controller.board.board_number })}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground truncate">
                    {t('leg', { current: controller.session?.currentLeg ?? 1 })} (
                    {t('firstToLegs', { count: controller.session?.legsToWin ?? 3 })})
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileMenuOpen(false)}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 shrink-0 flex items-center justify-center border-0 shadow-none cursor-pointer"
                aria-label={tCommon('close')}
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              {/* View Switcher: Chalkboard vs Keypad (Desktop) */}
              {!isMobile && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setPreference(isChalkboard ? 'classic' : 'simple');
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all cursor-pointer w-full"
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
                    controller.setShowGroupStandings(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all cursor-pointer w-full"
                >
                  <div className="flex items-center gap-2.5">
                    <Trophy className="size-4 text-primary" />
                    <span>{tGroup('title')}</span>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground font-bold">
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
                  controller.setShowStats(true);
                }}
                className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all cursor-pointer w-full"
              >
                <div className="flex items-center gap-2.5">
                  <BarChart2 className="size-4 text-primary" />
                  <span>{t('matchStats')}</span>
                </div>
              </Button>

              {/* Ask Darts at Double Toggle */}
              {!controller.isCricket && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => controller.setAskDartsAtDouble(!controller.askDartsAtDouble)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      controller.setAskDartsAtDouble(!controller.askDartsAtDouble);
                    }
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all cursor-pointer w-full select-none"
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <Target className="size-4 text-primary shrink-0" />
                    <span className="truncate">{t('askDartsAtDoubleToggle')}</span>
                  </div>
                  <Checkbox
                    checked={controller.askDartsAtDouble}
                    onCheckedChange={(checked) => controller.setAskDartsAtDouble(Boolean(checked))}
                    className="size-5 rounded-full shrink-0"
                    aria-label={t('askDartsAtDoubleToggle')}
                  />
                </div>
              )}

              {/* Swap Scores Between Players */}
              {!controller.isCricket && controller.currentMatch?.status !== 'completed' && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    controller.setShowSwapScoresDialog(true);
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-foreground hover:bg-muted/30 transition-all cursor-pointer w-full"
                >
                  <div className="flex items-center gap-2.5">
                    <ArrowLeftRight className="size-4 text-primary" />
                    <span>{t('swapScores')}</span>
                  </div>
                </Button>
              )}

              {/* Reset Match */}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setMobileMenuOpen(false);
                  controller.setShowResetDialog(true);
                }}
                className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10 transition-all cursor-pointer w-full"
              >
                <div className="flex items-center gap-2.5">
                  <RotateCcw className="size-4 text-destructive" />
                  <span>{t('resetMatch')}</span>
                </div>
              </Button>
            </div>

            <div className="pt-3 border-t border-border/40 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground font-medium truncate max-w-[160px]">
                {controller.tournament.name}
              </span>
              <div className="flex items-center gap-2">
                <ThemeToggle />
                <LanguageSwitcher />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Match Statistics Modal */}
      {controller.currentMatch && (
        <Dialog open={controller.showStats} onOpenChange={controller.setShowStats}>
          <DialogContent size="lg">
            <MatchStatsPanel
              match={controller.currentMatch}
              legsToWin={controller.session?.legsToWin ?? 3}
              player1={controller.player1}
              player2={controller.player2}
              p1Stats={controller.matchStats.player1}
              p2Stats={controller.matchStats.player2}
              onClose={() => controller.setShowStats(false)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* 6. Group Standings Modal */}
      {hasGroups && (
        <GroupStandingsDialog
          open={controller.showGroupStandings}
          onOpenChange={controller.setShowGroupStandings}
          groups={allGroupOverviews}
          defaultGroupNumber={controller.currentMatch?.group_number ?? undefined}
          qualifiersPerGroup={phases[0]?.qualifiersPerGroup ?? 2}
        />
      )}

      {/* 7. Board Switcher Dialog */}
      <BoardSwitcherDialog
        open={controller.showBoardSwitcher}
        onOpenChange={controller.setShowBoardSwitcher}
        currentBoardNumber={controller.board.board_number}
        tournamentId={controller.tournament.id}
        tournamentBoards={tournamentBoards}
        totalBoardsCount={controller.tournament.boards_count}
        authToken={
          controller.tournament.password
            ? createTournamentAuthToken(controller.tournament.id, controller.tournament.password)
            : undefined
        }
      />

      {/* 8. Reset Match Confirmation Dialog */}
      <Dialog open={controller.showResetDialog} onOpenChange={controller.setShowResetDialog}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<RotateCcw className="size-5 text-destructive shrink-0" />}
            title={t('resetMatchModalTitle')}
            onClose={() => controller.setShowResetDialog(false)}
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
              onClick={() => controller.setShowResetDialog(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={controller.resetMatch}
              className="gap-1.5"
            >
              <RotateCcw className="size-4" />
              <span>{t('resetMatch')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Swap Scores Confirmation Dialog */}
      <Dialog open={controller.showSwapScoresDialog} onOpenChange={controller.setShowSwapScoresDialog}>
        <DialogContent size="sm">
          <DialogHeader
            icon={<ArrowLeftRight />}
            title={t('swapScoresConfirmTitle')}
            onClose={() => controller.setShowSwapScoresDialog(false)}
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
              onClick={() => controller.setShowSwapScoresDialog(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                controller.swapScores();
                controller.setShowSwapScoresDialog(false);
              }}
              className="gap-1.5"
            >
              <ArrowLeftRight className="size-3.5" />
              <span>{t('swapScores')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 9a. Match Start Bull-off Resolver Overlay */}
      {controller.showStarterResolver && (
        <Dialog
          open={controller.showStarterResolver}
          onOpenChange={() => {
            // Cannot dismiss into void; must select who starts
          }}
        >
          <DialogContent
            disableBackDismiss
            onPointerDownOutside={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => e.preventDefault()}
            className="max-w-lg sm:max-w-xl w-[94vw] rounded-3xl border-2 border-border/80 bg-card/95 backdrop-blur-xl p-6 sm:p-10 text-center shadow-2xl"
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
                onClick={() => controller.player1 && controller.setStarter(controller.player1.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm h-auto whitespace-normal w-full"
              >
                <div className="size-14 sm:size-18 rounded-full bg-primary text-primary-foreground font-black font-mono text-2xl sm:text-3xl shadow-lg ring-4 ring-primary/25 flex items-center justify-center">
                  1
                </div>
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary">
                  {t('firstToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {controller.player1?.nickname || tBoard('playerFallback1')}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => controller.player2 && controller.setStarter(controller.player2.id)}
                className="p-5 sm:p-8 rounded-3xl border-2 border-border/80 bg-card/80 hover:border-primary hover:bg-primary/5 transition-all text-center flex flex-col items-center justify-center gap-3 sm:gap-4 group cursor-pointer enabled:active:scale-[0.97] shadow-sm h-auto whitespace-normal w-full"
              >
                <div className="size-14 sm:size-18 rounded-full bg-muted/40 text-muted-foreground border-2 border-border/60 font-black font-mono text-2xl sm:text-3xl flex items-center justify-center">
                  2
                </div>
                <span className="text-xs sm:text-sm font-medium uppercase tracking-wider text-muted-foreground">
                  {t('secondToBull')}
                </span>
                <span className="font-black text-xl sm:text-3xl text-foreground break-words text-center leading-tight">
                  {controller.player2?.nickname || tBoard('playerFallback2')}
                </span>
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* 9b. Tiebreaker / Round Limit Reached Overlay */}
      {controller.drawTiebreakerData && (
        <Dialog
          open={Boolean(controller.drawTiebreakerData)}
          onOpenChange={(open) => !open && controller.undoLastThrow()}
        >
          <DialogContent
            disableBackDismiss
            onPointerDownOutside={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => e.preventDefault()}
            className="max-w-lg sm:max-w-xl w-[94vw] rounded-3xl border-2 border-border/80 bg-card/95 backdrop-blur-xl p-6 sm:p-10 text-center shadow-2xl"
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
                onClick={() => controller.player1 && controller.resolveDraw(controller.player1.id)}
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
                  {controller.player1?.nickname || tBoard('playerFallback1')}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => controller.player2 && controller.resolveDraw(controller.player2.id)}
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
                  {controller.player2?.nickname || tBoard('playerFallback2')}
                </span>
              </Button>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => controller.undoLastThrow()}
              className="mt-4 sm:mt-6 h-12 sm:h-14 px-6 rounded-2xl text-sm sm:text-base font-bold border-2 border-border/80 flex items-center justify-center gap-2 hover:bg-muted/30"
            >
              <RotateCcw className="size-4 stroke-[2.5]" />
              <span>{t('undoLastThrow')}</span>
            </Button>
          </DialogContent>
        </Dialog>
      )}

      {/* 10. Leg Won Celebration Dialog */}
      <Dialog
        open={Boolean(controller.legWonData)}
        onOpenChange={(open) => !open && controller.setLegWonData(null)}
      >
        <DialogContent
          disableBackDismiss
          className="max-w-lg sm:max-w-xl w-[94vw] rounded-3xl border-2 border-border/80 bg-card/95 backdrop-blur-xl p-6 sm:p-10 flex flex-col items-center text-center shadow-2xl"
        >
          <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground mb-2 text-center">
            {t('legWonTitle')}
          </h2>
          <p className="text-xl sm:text-3xl font-black text-primary break-words text-center leading-tight mb-4 sm:mb-6">
            {controller.legWonData?.winnerName || ''}
          </p>

          {/* Current Match Score Display */}
          <div className="p-5 sm:p-6 rounded-2xl bg-card/80 border-2 border-border/80 text-center shadow-xs my-4 sm:my-6 w-full">
            <div className="grid grid-cols-2 gap-4 items-center mb-2">
              <span className="font-bold text-sm sm:text-lg text-foreground break-words text-left">
                {controller.player1?.nickname || 'Player 1'}
              </span>
              <span className="font-bold text-sm sm:text-lg text-foreground break-words text-right">
                {controller.player2?.nickname || 'Player 2'}
              </span>
            </div>
            <div className="font-mono text-5xl sm:text-7xl font-black text-foreground tracking-tight my-1 sm:my-2">
              {controller.legWonData?.p1Legs ?? controller.session?.player1LegsWon ?? 0} :{' '}
              {controller.legWonData?.p2Legs ?? controller.session?.player2LegsWon ?? 0}
            </div>
            <div className="text-xs sm:text-sm font-mono text-muted-foreground mt-1.5 sm:mt-2">
              {t('checkoutScore', { score: controller.legWonData?.checkoutScore ?? 0 })}
            </div>
          </div>

          {/* Darts at Double in Winning Turn */}
          {possibleDartOptions.length > 0 && (
            <div className="my-4 sm:my-6 text-left w-full">
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-muted-foreground block mb-2 sm:mb-3 text-center">
                {t('dartsAtDoublePrompt')}
              </span>
              <div
                className={cn(
                  'grid gap-3 w-full',
                  possibleDartOptions.length === 1 && 'grid-cols-1',
                  possibleDartOptions.length === 2 && 'grid-cols-2',
                  possibleDartOptions.length === 3 && 'grid-cols-3'
                )}
              >
                {possibleDartOptions.map((numDarts) => {
                  const isSelected = selectedCheckoutDarts === numDarts;
                  return (
                    <Button
                      key={numDarts}
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSelectedCheckoutDarts(numDarts);
                        controller.setDartsAtDouble(numDarts, undefined, numDarts);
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
            autoFocus
            size="display"
            className="w-full h-14 sm:h-16 rounded-2xl font-black text-base sm:text-xl shadow-lg flex items-center justify-center gap-2 mt-4"
            onClick={() => controller.setLegWonData(null)}
          >
            <span>{t('continueMatch')}</span>
            <ChevronRight className="size-5 sm:size-6 stroke-[3]" />
          </Button>
        </DialogContent>
      </Dialog>

      {/* 11. Match Won Celebration Dialog */}
      <Dialog
        open={Boolean(controller.matchWonData)}
        onOpenChange={() => {
          // Explicit confirmation or undo required; avoid accidental backdrop dismissal
        }}
      >
        <DialogContent
          disableBackDismiss
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
          className="max-w-lg sm:max-w-xl w-[94vw] rounded-3xl border-2 border-border/80 bg-card/95 backdrop-blur-xl p-6 sm:p-10 text-center shadow-2xl"
        >
          <h2 className="text-2xl sm:text-4xl font-black font-mono tracking-tight text-foreground mb-2 text-center">
            {t('victoryTitle')}
          </h2>
          <p className="text-xl sm:text-3xl font-black text-primary break-words text-center leading-tight mb-4 sm:mb-6">
            {controller.matchWonData?.winnerName || ''}
          </p>

          {/* Current Match Score Display (Identical structure to Leg Won overlay) */}
          <div className="p-5 sm:p-6 rounded-2xl bg-card/80 border-2 border-border/80 text-center shadow-xs my-4 sm:my-6">
            <div className="grid grid-cols-2 gap-4 items-center mb-2">
              <span className="font-bold text-sm sm:text-lg text-foreground break-words text-left">
                {controller.player1?.nickname || 'Player 1'}
              </span>
              <span className="font-bold text-sm sm:text-lg text-foreground break-words text-right">
                {controller.player2?.nickname || 'Player 2'}
              </span>
            </div>
            <div className="font-mono text-5xl sm:text-7xl font-black text-foreground tracking-tight my-1 sm:my-2">
              {controller.matchWonData?.p1Legs ?? 0} : {controller.matchWonData?.p2Legs ?? 0}
            </div>
            {Boolean(controller.matchWonData?.checkoutScore) && (
              <div className="text-xs sm:text-sm font-mono text-muted-foreground mt-1.5 sm:mt-2">
                {t('checkoutScore', { score: controller.matchWonData?.checkoutScore ?? 0 })}
              </div>
            )}
          </div>

          {/* Darts at Double in Winning Turn */}
          {Boolean(controller.matchWonData?.checkoutScore) && possibleMatchDartOptions.length > 0 && (
            <div className="my-4 sm:my-6 text-left">
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-muted-foreground block mb-2 sm:mb-3 text-center">
                {t('dartsAtDoublePrompt')}
              </span>
              <div
                className={cn(
                  'grid gap-3 w-full',
                  possibleMatchDartOptions.length === 1 && 'grid-cols-1',
                  possibleMatchDartOptions.length === 2 && 'grid-cols-2',
                  possibleMatchDartOptions.length === 3 && 'grid-cols-3'
                )}
              >
                {possibleMatchDartOptions.map((numDarts) => {
                  const isSelected = selectedCheckoutDarts === numDarts;
                  return (
                    <Button
                      key={numDarts}
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSelectedCheckoutDarts(numDarts);
                        controller.setDartsAtDouble(numDarts, undefined, numDarts);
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

          {/* Action buttons: Undo Last Throw & Finish Match */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full mt-4">
            <Button
              type="button"
              variant="outline"
              disabled={controller.isFinalizingMatch}
              className="h-14 sm:h-16 rounded-2xl font-black text-sm sm:text-base border-2 border-border/80 flex items-center justify-center gap-2 hover:bg-muted/30"
              onClick={() => {
                controller.undoLastThrow();
                controller.setMatchWonData(null);
              }}
            >
              <RotateCcw className="size-5 stroke-[2.5]" />
              <span>{t('undoWinningThrow')}</span>
            </Button>
            <Button
              type="button"
              autoFocus
              disabled={controller.isFinalizingMatch}
              className="h-14 sm:h-16 rounded-2xl font-black text-sm sm:text-base bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg flex items-center justify-center gap-2"
              onClick={() => {
                void controller.finalizeMatch();
              }}
            >
              <Check className="size-5 stroke-[2.5]" />
              <span>{t('finalizeMatch')}</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Non-Checkout Throws on Double Prompt (score <= 50) */}
      <DartsAtDoublePromptDialog
        open={Boolean(controller.doublePromptData)}
        scoreBefore={controller.doublePromptData?.scoreBefore ?? 50}
        playerNickname={controller.doublePromptData?.playerNickname}
        onSelect={(count) => {
          if (controller.doublePromptData?.throwId) {
            controller.setDartsAtDouble(count, controller.doublePromptData.throwId);
          }
          controller.setDoublePromptData(null);
        }}
        onDismiss={() => controller.setDoublePromptData(null)}
      />
    </div>
  );
}
