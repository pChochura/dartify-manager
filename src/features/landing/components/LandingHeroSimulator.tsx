"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Target,
  Tv,
  Trophy,
  Play,
  Radio,
  Clock,
} from "@/components/icons";
import { cn } from "@/lib/utils";
import { ScorerHeader } from "@/features/match-scorer/ScorerHeader";
import { MobileTopScoreboard } from "@/features/match-scorer/MobileTopScoreboard";
import { MobileKeypadSection } from "@/features/match-scorer/MobileKeypadSection";
import { TVBoardCard } from "@/features/tv-scoreboard/TVBoardCard";
import { BracketMatchCard } from "@/features/tournament-bracket/BracketMatchCard";
import { BotDifficultySelector } from "@/features/ad-hoc-match/BotDifficultySelector";
import { NakkaLiveInfoBanner } from "@/components/NakkaLiveInfoBanner";
import { StatusBadge } from "@/components/StatusBadge";
import { EMPTY_PLAYER_STATS } from "@/domain/match/stats";
import type { BoardRow, MatchRow, PlayerRow, ThrowRow } from "@/types/rows";

const TABS = ["scorer", "tv", "director", "adhoc", "nakka"] as const;
type TabKey = (typeof TABS)[number];

// Slower, calmer rotation interval (10 seconds)
const ROTATION_INTERVAL_MS = 10000;

const TAB_ICONS: Record<TabKey, React.ComponentType<{ className?: string }>> = {
  scorer: Target,
  tv: Tv,
  director: Trophy,
  adhoc: Play,
  nakka: Radio,
};

const TAB_TITLES: Record<TabKey, string> = {
  scorer: "tabScorer",
  tv: "tabTv",
  director: "tabDirector",
  adhoc: "tabAdhoc",
  nakka: "tabNakka",
};

const TAB_DESCS: Record<TabKey, string> = {
  scorer: "tabScorerDesc",
  tv: "tabTvDesc",
  director: "tabDirectorDesc",
  adhoc: "tabAdhocDesc",
  nakka: "tabNakkaDesc",
};

// ---------------------------------------------------------------------------
// Realistic Mock Data for Real Dartify Components
// ---------------------------------------------------------------------------

const mockPlayer1: PlayerRow = {
  id: "p1",
  nickname: "Kowalski",
  fee_paid: true,
  check_in_status: "present",
  checked_in: true,
  checked_in_at: "2026-11-13T12:00:00Z",
  created_at: "2026-11-13T12:00:00Z",
  deleted_at: null,
  registration_data: {},
  seed_number: 1,
  tournament_id: "t1",
  user_id: "u1",
};

const mockPlayer2: PlayerRow = {
  id: "p2",
  nickname: "Smith",
  fee_paid: true,
  check_in_status: "present",
  checked_in: true,
  checked_in_at: "2026-11-13T12:00:00Z",
  created_at: "2026-11-13T12:00:00Z",
  deleted_at: null,
  registration_data: {},
  seed_number: 2,
  tournament_id: "t1",
  user_id: "u2",
};

const mockPlayer3: PlayerRow = {
  id: "p3",
  nickname: "Nowak",
  fee_paid: true,
  check_in_status: "present",
  checked_in: true,
  checked_in_at: "2026-11-13T12:00:00Z",
  created_at: "2026-11-13T12:00:00Z",
  deleted_at: null,
  registration_data: {},
  seed_number: 3,
  tournament_id: "t1",
  user_id: "u3",
};

const mockPlayer4: PlayerRow = {
  id: "p4",
  nickname: "Davis",
  fee_paid: true,
  check_in_status: "present",
  checked_in: true,
  checked_in_at: "2026-11-13T12:00:00Z",
  created_at: "2026-11-13T12:00:00Z",
  deleted_at: null,
  registration_data: {},
  seed_number: 4,
  tournament_id: "t1",
  user_id: "u4",
};

const mockPlayer5: PlayerRow = {
  id: "p5",
  nickname: "Adams",
  fee_paid: true,
  check_in_status: "present",
  checked_in: true,
  checked_in_at: "2026-11-13T12:00:00Z",
  created_at: "2026-11-13T12:00:00Z",
  deleted_at: null,
  registration_data: {},
  seed_number: 5,
  tournament_id: "t1",
  user_id: "u5",
};

const mockPlayer6: PlayerRow = {
  id: "p6",
  nickname: "Clark",
  fee_paid: true,
  check_in_status: "present",
  checked_in: true,
  checked_in_at: "2026-11-13T12:00:00Z",
  created_at: "2026-11-13T12:00:00Z",
  deleted_at: null,
  registration_data: {},
  seed_number: 6,
  tournament_id: "t1",
  user_id: "u6",
};

const mockBoard1: BoardRow = {
  id: "b1",
  board_number: 1,
  current_match_id: "m1",
  pin: null,
  pin_session_token: null,
  pin_version: 1,
  status: "active",
  tournament_id: "t1",
  updated_at: null,
};

const mockBoard2: BoardRow = {
  id: "b2",
  board_number: 2,
  current_match_id: "m2",
  pin: null,
  pin_session_token: null,
  pin_version: 1,
  status: "calling",
  tournament_id: "t1",
  updated_at: null,
};

const mockMatch1: MatchRow = {
  id: "m1",
  board_id: "b1",
  current_leg: 4,
  current_turn_player_id: "p1",
  ended_at: null,
  game_mode: "501",
  group_number: null,
  legs_to_win: 4,
  match_order: 1,
  next_match_id: null,
  next_match_slot: null,
  next_loser_match_id: null,
  next_loser_match_slot: null,
  phase_index: 0,
  player1_id: "p1",
  player1_legs_won: 2,
  player1_score: 121,
  player2_id: "p2",
  player2_legs_won: 1,
  player2_score: 240,
  referee_id: null,
  round: 1,
  started_at: "2026-11-13T12:30:00Z",
  starter_player_id: "p1",
  status: "in_progress",
  tournament_id: "t1",
  updated_at: null,
  winner_id: null,
  max_turns_per_leg: null,
  player1_average: 78.4,
  player2_average: 71.2,
};

const mockMatch2: MatchRow = {
  id: "m2",
  board_id: "b2",
  current_leg: 1,
  current_turn_player_id: "p3",
  ended_at: null,
  game_mode: "501",
  group_number: null,
  legs_to_win: 3,
  match_order: 2,
  next_match_id: null,
  next_match_slot: null,
  next_loser_match_id: null,
  next_loser_match_slot: null,
  phase_index: 0,
  player1_id: "p3",
  player1_legs_won: 0,
  player1_score: 501,
  player2_id: "p4",
  player2_legs_won: 0,
  player2_score: 501,
  referee_id: null,
  round: 1,
  started_at: null,
  starter_player_id: "p3",
  status: "calling",
  tournament_id: "t1",
  updated_at: null,
  winner_id: null,
  max_turns_per_leg: null,
};

const mockMatchQF1: MatchRow = {
  id: "mqf1",
  board_id: "b1",
  current_leg: 4,
  current_turn_player_id: "p5",
  ended_at: "2026-11-13T12:20:00Z",
  game_mode: "501",
  group_number: null,
  legs_to_win: 3,
  match_order: 1,
  next_match_id: "msf1",
  next_match_slot: 1,
  next_loser_match_id: null,
  next_loser_match_slot: null,
  phase_index: 0,
  player1_id: "p5",
  player1_legs_won: 3,
  player1_score: 0,
  player2_id: "p6",
  player2_legs_won: 1,
  player2_score: 142,
  referee_id: null,
  round: 1,
  started_at: "2026-11-13T12:00:00Z",
  starter_player_id: "p5",
  status: "completed",
  tournament_id: "t1",
  updated_at: null,
  winner_id: "p5",
  max_turns_per_leg: null,
};

const mockMatchQF2: MatchRow = {
  id: "mqf2",
  board_id: "b2",
  current_leg: 5,
  current_turn_player_id: "p1",
  ended_at: null,
  game_mode: "501",
  group_number: null,
  legs_to_win: 3,
  match_order: 2,
  next_match_id: "msf1",
  next_match_slot: 2,
  next_loser_match_id: null,
  next_loser_match_slot: null,
  phase_index: 0,
  player1_id: "p1",
  player1_legs_won: 2,
  player1_score: 170,
  player2_id: "p2",
  player2_legs_won: 2,
  player2_score: 140,
  referee_id: null,
  round: 1,
  started_at: "2026-11-13T12:15:00Z",
  starter_player_id: "p1",
  status: "in_progress",
  tournament_id: "t1",
  updated_at: null,
  winner_id: null,
  max_turns_per_leg: null,
};

const mockMatchSF1: MatchRow = {
  id: "msf1",
  board_id: null,
  current_leg: 1,
  current_turn_player_id: null,
  ended_at: null,
  game_mode: "501",
  group_number: null,
  legs_to_win: 4,
  match_order: 3,
  next_match_id: "mfin",
  next_match_slot: 1,
  next_loser_match_id: null,
  next_loser_match_slot: null,
  phase_index: 0,
  player1_id: "p5",
  player1_legs_won: 0,
  player1_score: 501,
  player2_id: null,
  player2_legs_won: 0,
  player2_score: 501,
  referee_id: null,
  round: 2,
  started_at: null,
  starter_player_id: null,
  status: "calling",
  tournament_id: "t1",
  updated_at: null,
  winner_id: null,
  max_turns_per_leg: null,
};

const mockMatchSF2: MatchRow = {
  id: "msf2",
  board_id: null,
  current_leg: 1,
  current_turn_player_id: null,
  ended_at: null,
  game_mode: "501",
  group_number: null,
  legs_to_win: 4,
  match_order: 4,
  next_match_id: "mfin",
  next_match_slot: 2,
  next_loser_match_id: null,
  next_loser_match_slot: null,
  phase_index: 0,
  player1_id: "p3",
  player1_legs_won: 0,
  player1_score: 501,
  player2_id: "p4",
  player2_legs_won: 0,
  player2_score: 501,
  referee_id: null,
  round: 2,
  started_at: null,
  starter_player_id: null,
  status: "scheduled",
  tournament_id: "t1",
  updated_at: null,
  winner_id: null,
  max_turns_per_leg: null,
};

const mockMatchFinal: MatchRow = {
  id: "mfin",
  board_id: null,
  current_leg: 1,
  current_turn_player_id: null,
  ended_at: null,
  game_mode: "501",
  group_number: null,
  legs_to_win: 5,
  match_order: 5,
  next_match_id: null,
  next_match_slot: null,
  next_loser_match_id: null,
  next_loser_match_slot: null,
  phase_index: 0,
  player1_id: null,
  player1_legs_won: 0,
  player1_score: 501,
  player2_id: null,
  player2_legs_won: 0,
  player2_score: 501,
  referee_id: null,
  round: 3,
  started_at: null,
  starter_player_id: null,
  status: "scheduled",
  tournament_id: "t1",
  updated_at: null,
  winner_id: null,
  max_turns_per_leg: null,
};

const mockThrow: ThrowRow = {
  id: "th1",
  match_id: "m1",
  player_id: "p1",
  leg_number: 3,
  round_number: 11,
  points_scored: 140,
  score_before: 310,
  score_after: 170,
  is_bust: false,
  darts_thrown: 3,
  thrower_slot: 1,
  darts_at_double: null,
  created_at: "2026-11-13T12:40:00Z",
};

const playerMap = new Map<string, PlayerRow>([
  ["p1", mockPlayer1],
  ["p2", mockPlayer2],
  ["p3", mockPlayer3],
  ["p4", mockPlayer4],
  ["p5", mockPlayer5],
  ["p6", mockPlayer6],
]);

const boardMap = new Map<string, BoardRow>([
  ["b1", mockBoard1],
  ["b2", mockBoard2],
]);

export function LandingHeroSimulator() {
  const t = useTranslations("Home.simulator");
  const [activeTab, setActiveTab] = React.useState<TabKey>("scorer");
  const [isPaused, setIsPaused] = React.useState<boolean>(false);

  // Timer reference management for clean pause & resume
  const remainingTimeRef = React.useRef<number>(ROTATION_INTERVAL_MS);
  const startTimeRef = React.useRef<number>(Date.now());
  const timerRef = React.useRef<NodeJS.Timeout | null>(null);

  const advanceTab = React.useCallback(() => {
    setActiveTab((current) => {
      const nextIdx = (TABS.indexOf(current) + 1) % TABS.length;
      return TABS[nextIdx];
    });
  }, []);

  // Sync rotation timer with activeTab and pause state
  React.useEffect(() => {
    remainingTimeRef.current = ROTATION_INTERVAL_MS;
    startTimeRef.current = Date.now();

    if (!isPaused) {
      timerRef.current = setTimeout(advanceTab, ROTATION_INTERVAL_MS);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [activeTab, isPaused, advanceTab]);

  const handleMouseEnter = () => {
    setIsPaused(true);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const elapsed = Date.now() - startTimeRef.current;
    remainingTimeRef.current = Math.max(500, remainingTimeRef.current - elapsed);
  };

  const handleMouseLeave = () => {
    setIsPaused(false);
    startTimeRef.current = Date.now();
    timerRef.current = setTimeout(advanceTab, remainingTimeRef.current);
  };

  const handleTabChange = (val: TabKey) => {
    setActiveTab(val);
    remainingTimeRef.current = ROTATION_INTERVAL_MS;
  };

  // Stack calculation
  const activeIdx = TABS.indexOf(activeTab);
  const backTabKey1 = TABS[(activeIdx + 1) % TABS.length];
  const backTabKey2 = TABS[(activeIdx + 2) % TABS.length];

  return (
    <div
      className="w-full max-w-6xl mx-auto flex flex-col md:flex-row gap-6 lg:gap-8 items-stretch"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Left: Light Vertical Tabs (Border-free) */}
      <div className="w-full md:w-64 lg:w-72 shrink-0 flex flex-row md:flex-col gap-1.5 overflow-x-auto md:overflow-visible no-scrollbar pb-1 md:pb-0">
        {TABS.map((tabKey) => {
          const isActive = activeTab === tabKey;
          const Icon = TAB_ICONS[tabKey];
          return (
            <Button
              key={tabKey}
              variant="ghost"
              onClick={() => handleTabChange(tabKey)}
              className={cn(
                "relative h-auto p-3 sm:p-3.5 rounded-xl text-left justify-start items-center md:items-start gap-3 transition-all duration-300 border-0 shrink-0",
                isActive
                  ? "bg-white/[0.08] text-white shadow-sm"
                  : "bg-transparent text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
              )}
            >
              <div className="flex items-center gap-3 w-full">
                <Icon
                  className={cn(
                    "size-4 shrink-0 transition-colors duration-300",
                    isActive ? "text-primary" : "text-zinc-400"
                  )}
                />
                <div className="flex flex-col min-w-0 flex-1">
                  <span
                    className={cn(
                      "text-xs sm:text-sm font-semibold truncate leading-tight",
                      isActive ? "text-white" : "text-zinc-300"
                    )}
                  >
                    {t(TAB_TITLES[tabKey])}
                  </span>
                  <span className="hidden md:block text-[11px] text-zinc-400 truncate leading-normal mt-0.5 font-normal">
                    {t(TAB_DESCS[tabKey])}
                  </span>
                </div>
              </div>

              {/* Slower, Calm Integrated Progress Bar for Active Tab */}
              {isActive && (
                <div className="absolute bottom-0 left-3 right-3 h-[2px] bg-zinc-800/80 rounded-full overflow-hidden">
                  <div
                    key={activeTab}
                    className="h-full bg-primary rounded-full animate-tab-progress"
                    style={{
                      animationDuration: `${ROTATION_INTERVAL_MS}ms`,
                      animationTimingFunction: "linear",
                      animationFillMode: "forwards",
                      animationPlayState: isPaused ? "paused" : "running",
                    }}
                  />
                </div>
              )}
            </Button>
          );
        })}
      </div>

      {/* Right: Stacked Previews Deck */}
      <div className="relative flex-1 w-full min-h-[520px] sm:min-h-[550px] lg:min-h-[580px]">
        {/* Layer 3 (Back-most card, rotated right +3.5 deg) */}
        <div
          className="absolute inset-0 z-10 rounded-2xl border border-zinc-800/40 bg-zinc-950/80 shadow-md pointer-events-none select-none transition-all duration-700 ease-out overflow-hidden transform-gpu origin-bottom-left"
          style={{
            transform: "translate3d(18px, 14px, 0) rotate(3.5deg) scale(0.96)",
            opacity: 0.35,
          }}
          aria-hidden="true"
        >
          <ScreenPreview tabKey={backTabKey2} />
        </div>

        {/* Layer 2 (Middle card, rotated right +1.8 deg) */}
        <div
          className="absolute inset-0 z-20 rounded-2xl border border-zinc-800/70 bg-zinc-950/90 shadow-xl pointer-events-none select-none transition-all duration-700 ease-out overflow-hidden transform-gpu origin-bottom-left"
          style={{
            transform: "translate3d(9px, 7px, 0) rotate(1.8deg) scale(0.98)",
            opacity: 0.65,
          }}
          aria-hidden="true"
        >
          <ScreenPreview tabKey={backTabKey1} />
        </div>

        {/* Layer 1 (Front active card, animated with slow, graceful fade & bring back to top) */}
        <div
          key={activeTab}
          className="relative z-30 w-full h-full rounded-2xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-2xl shadow-black/90 overflow-hidden animate-fade-bring-to-top transform-gpu"
        >
          <ScreenPreview tabKey={activeTab} />
        </div>
      </div>

      <style jsx>{`
        @keyframes tabProgress {
          0% {
            width: 0%;
          }
          100% {
            width: 100%;
          }
        }
        .animate-tab-progress {
          animation-name: tabProgress;
        }

        /* Stately, slow transition: 800ms gentle ease-out */
        @keyframes fadeBringToTop {
          0% {
            opacity: 0;
            transform: translateY(18px) rotate(3deg) scale(0.96);
          }
          100% {
            opacity: 1;
            transform: translateY(0px) rotate(0deg) scale(1);
          }
        }
        .animate-fade-bring-to-top {
          animation: fadeBringToTop 800ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Real Screen Components Rendered in High Fidelity
// ---------------------------------------------------------------------------

function ScreenPreview({ tabKey }: { tabKey: TabKey }) {
  switch (tabKey) {
    case "scorer":
      return <RealScorerScreen />;
    case "tv":
      return <RealTvScreen />;
    case "director":
      return <RealDirectorScreen />;
    case "adhoc":
      return <RealAdHocScreen />;
    case "nakka":
      return <RealNakkaScreen />;
  }
}

/** 1. Real Board Scorer Screen (/scorer) using authentic MobileTopScoreboard & MobileKeypadSection */
function RealScorerScreen() {
  const t = useTranslations("Home.simulator");

  return (
    <div className="flex flex-col h-full bg-background text-foreground select-none justify-between divide-y divide-border/60">
      {/* Real Scorer Header */}
      <ScorerHeader
        title="Leg 3 • Best of 5"
        boardNumber={1}
        tournamentName="Friday Night Pub Open"
        onOpenMenu={() => {}}
      />

      {/* Real MobileTopScoreboard Component */}
      <MobileTopScoreboard
        player1={mockPlayer1}
        player2={mockPlayer2}
        p1Score={170}
        p2Score={240}
        p1LegsWon={2}
        p2LegsWon={1}
        legsToWin={3}
        isP1Active={true}
        p1Checkout="T20 T20 D25"
        p2Checkout={null}
        p1Stats={{
          ...EMPTY_PLAYER_STATS,
          threeDartAvg: 78.4,
          dartsThrown: 36,
          firstNineAvg: 84.2,
        }}
        p2Stats={{
          ...EMPTY_PLAYER_STATS,
          threeDartAvg: 71.2,
          dartsThrown: 39,
          firstNineAvg: 75.0,
        }}
      />

      {/* Real MobileKeypadSection Component */}
      <div className="flex-1 flex flex-col justify-between overflow-hidden bg-background">
        <MobileKeypadSection
          inputScore="100"
          inputColumn="scored"
          previewCalculation={{
            isValid: true,
            isBust: false,
            isWinningCheckout: false,
            scoreAfter: 70,
            mode: "scored",
            pointsScored: 100,
            targetRemaining: 70,
          }}
          lastThrow={mockThrow}
          throwsCount={12}
          isSubmitting={false}
          isUndoing={false}
          onDigitPress={() => {}}
          onBackspace={() => {}}
          onClear={() => {}}
          onQuickScore={() => {}}
          onManualBust={() => {}}
          onUndo={() => {}}
          onSubmit={() => {}}
        />
      </div>

      {/* Subtle Caption Footer */}
      <div className="py-2 px-3 bg-muted/20 text-[11px] text-muted-foreground text-center shrink-0 border-t border-border/40">
        {t("scorerCaption")}
      </div>
    </div>
  );
}

/** 2. Real Venue TV Broadcast Screen (/tv) using authentic TVBoardCard components */
function RealTvScreen() {
  const t = useTranslations("Home.simulator");
  const tTv = useTranslations("TV");

  return (
    <div className="flex flex-col h-full bg-background text-foreground select-none justify-between divide-y divide-border/60">
      {/* TV Header */}
      <div className="h-11 sm:h-12 px-3 sm:px-4 flex items-center justify-between bg-card/60 backdrop-blur-md text-xs shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
          <span className="font-extrabold text-foreground tracking-wide text-xs sm:text-sm">
            Dartify TV
          </span>
          <span className="text-muted-foreground">• Friday Night Pub Open</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold bg-muted/40 text-muted-foreground px-2 py-0.5 rounded-full border border-border/60">
            {t("tvFullscreenBadge")}
          </span>
          <span className="font-mono text-xs text-primary font-bold">21:45</span>
        </div>
      </div>

      {/* 2 Authentic TVBoardCards Side-by-Side */}
      <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1 items-stretch bg-background">
        {/* Board 1 (In Progress) */}
        <TVBoardCard
          board={mockBoard1}
          match={mockMatch1}
          p1={mockPlayer1}
          p2={mockPlayer2}
          roundTitle="Leg 4 • Best of 7"
          variant="large"
          t={tTv as unknown as (key: string, values?: Record<string, string | number>) => string}
        />

        {/* Board 2 (Calling / Board Call Alert) */}
        <TVBoardCard
          board={mockBoard2}
          match={mockMatch2}
          p1={mockPlayer3}
          p2={mockPlayer4}
          roundTitle="Quarter-Final 2"
          variant="large"
          t={tTv as unknown as (key: string, values?: Record<string, string | number>) => string}
        />
      </div>

      {/* TV Caption Footer */}
      <div className="py-2 px-3 bg-muted/20 text-[11px] text-muted-foreground text-center shrink-0 border-t border-border/40">
        {t("tvCaption")}
      </div>
    </div>
  );
}

/** 3. Real Tournament Director Screen (/dashboard/tournaments/[id]) using authentic BracketMatchCard */
function RealDirectorScreen() {
  const t = useTranslations("Home.simulator");
  const tBracket = useTranslations("Tournament.bracket");

  return (
    <div className="flex flex-col h-full bg-background text-foreground select-none justify-between divide-y divide-border/60">
      {/* Director Header */}
      <div className="h-11 sm:h-12 px-3 sm:px-4 flex items-center justify-between bg-card/60 backdrop-blur-md text-xs shrink-0">
        <div className="flex items-center gap-2.5">
          <Trophy className="size-4 text-primary" />
          <span className="font-bold text-foreground text-xs sm:text-sm truncate">
            {t("directorHeader")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge tone="brand">
            16 Players • Bracket
          </StatusBadge>
        </div>
      </div>

      {/* Multi-Column Bracket View using authentic BracketMatchCard */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-center bg-background overflow-x-auto no-scrollbar">
        <div className="text-xs text-muted-foreground font-medium pb-2">
          {t("directorSampleRound")}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center min-w-[500px]">
          {/* Round 1: Quarter-Finals */}
          <div className="space-y-2">
            <div className="text-[10px] font-mono uppercase text-muted-foreground font-semibold">
              Quarter-Finals
            </div>
            <BracketMatchCard
              match={mockMatchQF1}
              playerMap={playerMap}
              boardMap={boardMap}
              activePhaseIndex={0}
              t={tBracket as unknown as (key: string, values?: Record<string, string | number>) => string}
              onSelect={() => {}}
            />
            <BracketMatchCard
              match={mockMatchQF2}
              playerMap={playerMap}
              boardMap={boardMap}
              activePhaseIndex={0}
              t={tBracket as unknown as (key: string, values?: Record<string, string | number>) => string}
              onSelect={() => {}}
            />
          </div>

          {/* Round 2: Semi-Finals */}
          <div className="space-y-2">
            <div className="text-[10px] font-mono uppercase text-muted-foreground font-semibold">
              Semi-Finals
            </div>
            <BracketMatchCard
              match={mockMatchSF1}
              playerMap={playerMap}
              boardMap={boardMap}
              activePhaseIndex={0}
              t={tBracket as unknown as (key: string, values?: Record<string, string | number>) => string}
              onSelect={() => {}}
            />
            <BracketMatchCard
              match={mockMatchSF2}
              playerMap={playerMap}
              boardMap={boardMap}
              activePhaseIndex={0}
              t={tBracket as unknown as (key: string, values?: Record<string, string | number>) => string}
              onSelect={() => {}}
            />
          </div>

          {/* Round 3: Final */}
          <div className="space-y-2">
            <div className="text-[10px] font-mono uppercase text-muted-foreground font-semibold">
              Grand Final
            </div>
            <BracketMatchCard
              match={mockMatchFinal}
              playerMap={playerMap}
              boardMap={boardMap}
              activePhaseIndex={0}
              t={tBracket as unknown as (key: string, values?: Record<string, string | number>) => string}
              onSelect={() => {}}
            />
          </div>
        </div>
      </div>

      {/* Director Caption Footer */}
      <div className="py-2 px-3 bg-muted/20 text-[11px] text-muted-foreground text-center shrink-0 border-t border-border/40">
        {t("directorCaption")}
      </div>
    </div>
  );
}

/** 4. Real Ad-Hoc Play Hub Screen (/play) using authentic BotDifficultySelector */
function RealAdHocScreen() {
  const t = useTranslations("Home.simulator");
  const [selectedBotLevel, setSelectedBotLevel] = React.useState<number>(4);

  return (
    <div className="flex flex-col h-full bg-background text-foreground select-none justify-between divide-y divide-border/60">
      {/* Ad-Hoc Header */}
      <div className="h-11 sm:h-12 px-3 sm:px-4 flex items-center justify-between bg-card/60 backdrop-blur-md text-xs shrink-0">
        <div className="flex items-center gap-2.5">
          <Play className="size-4 text-primary" />
          <span className="font-bold text-foreground text-xs sm:text-sm">
            {t("adhocHeader")}
          </span>
        </div>
        <span className="text-[11px] font-mono text-muted-foreground">
          No bracket required
        </span>
      </div>

      {/* Format & Game Mode Selector */}
      <div className="p-3 sm:p-4 space-y-3 flex-1 flex flex-col justify-center bg-background">
        {/* Game Mode Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {["501 D.O.", "301 S.O.", "Cricket", "Around The Clock"].map((mode, i) => (
            <div
              key={mode}
              className={cn(
                "h-8 px-3 rounded-xl text-xs font-semibold flex items-center shrink-0 border",
                i === 0
                  ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                  : "border-border/40 bg-muted/20 text-muted-foreground"
              )}
            >
              {mode}
            </div>
          ))}
        </div>

        {/* Real BotDifficultySelector Component */}
        <div className="space-y-2">
          <BotDifficultySelector
            selectedLevel={selectedBotLevel}
            onSelectLevel={(lvl) => setSelectedBotLevel(lvl)}
            gameMode="501"
          />
        </div>

        {/* Action Button & Recent Tile */}
        <div className="pt-2 flex items-center justify-between">
          <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
            <Clock className="size-3.5 text-muted-foreground" />
            <span>Yesterday: vs Bot Level 4 (Won 3-1, Avg 64.2)</span>
          </div>
          <Button
            size="sm"
            className="h-9 px-4 rounded-xl bg-primary-solid text-primary-foreground font-semibold text-xs shadow-xs"
          >
            <Play className="size-3.5 me-1.5" />
            <span>{t("adhocStartBtn")}</span>
          </Button>
        </div>
      </div>

      {/* Ad-Hoc Caption Footer */}
      <div className="py-2 px-3 bg-muted/20 text-[11px] text-muted-foreground text-center shrink-0 border-t border-border/40">
        {t("adhocCaption")}
      </div>
    </div>
  );
}

/** 5. Real Nakka Live Viewer Screen (/nakka/[id]) using authentic NakkaLiveInfoBanner */
function RealNakkaScreen() {
  const t = useTranslations("Home.simulator");

  return (
    <div className="flex flex-col h-full bg-background text-foreground select-none justify-between divide-y divide-border/60">
      {/* Nakka Header */}
      <div className="h-11 sm:h-12 px-3 sm:px-4 flex items-center justify-between bg-card/60 backdrop-blur-md text-xs shrink-0">
        <div className="flex items-center gap-2">
          <Radio className="size-4 text-emerald-500" />
          <span className="font-bold text-foreground text-xs sm:text-sm">
            {t("nakkaHeader")}
          </span>
          <span className="font-mono text-[11px] text-muted-foreground bg-muted/30 border border-border/50 px-1.5 py-0.5 rounded">
            {t("nakkaSampleId")}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-500 font-mono text-[11px]">
          <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Live Sync</span>
        </div>
      </div>

      {/* Real NakkaLiveInfoBanner Component */}
      <div className="px-3 sm:px-4 pt-3">
        <NakkaLiveInfoBanner isEphemeral={true} isSyncing={true} />
      </div>

      {/* Live Match Card & Throw Log */}
      <div className="p-3 sm:p-4 space-y-3 flex-1 flex flex-col justify-center bg-background">
        {/* Match Header Card */}
        <div className="p-3 rounded-xl border border-border/60 bg-card/60 flex items-center justify-between shadow-xs">
          <div>
            <h4 className="text-sm font-bold text-foreground">
              {t("nakkaSampleMatch")}
            </h4>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              {t("nakkaSampleAvg")}
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-1 rounded">
            {t("nakkaTurnBadge")}
          </span>
        </div>

        {/* Turn Log Strip */}
        <div className="space-y-1.5 font-mono text-xs">
          <div className="p-2 rounded-lg bg-card border border-border/80 flex items-center justify-between shadow-2xs">
            <span className="text-foreground font-medium">Turn 12 • Miller</span>
            <span className="font-bold text-primary">100 (Leaves 42)</span>
          </div>
          <div className="p-2 rounded-lg bg-muted/20 border border-border/40 flex items-center justify-between text-muted-foreground">
            <span>Turn 11 • Wilson</span>
            <span>60 (Leaves 164)</span>
          </div>
          <div className="p-2 rounded-lg bg-muted/20 border border-border/40 flex items-center justify-between text-muted-foreground">
            <span>Turn 10 • Miller</span>
            <span>140 (Leaves 142)</span>
          </div>
        </div>
      </div>

      {/* Nakka Caption Footer */}
      <div className="py-2 px-3 bg-muted/20 text-[11px] text-muted-foreground text-center shrink-0 border-t border-border/40">
        {t("nakkaCaption")}
      </div>
    </div>
  );
}
