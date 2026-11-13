"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Target, Zap } from "@/components/icons";
import { ChalkboardBottomScoreboard } from "@/features/match-scorer/ChalkboardBottomScoreboard";
import { CricketMark } from "@/features/match-scorer/CricketScoreboard";
import { EMPTY_PLAYER_STATS, type PlayerLiveStats } from "@/domain/match/stats";
import type { PlayerRow } from "@/types/rows";

// Mock Players for authentic X01 Scoreboard component
const mockScorerP1: PlayerRow = {
  id: "p1",
  nickname: "Kowalski",
  check_in_status: "present",
  checked_in: true,
  checked_in_at: null,
  created_at: null,
  deleted_at: null,
  fee_paid: true,
  registration_data: {},
  seed_number: 1,
  tournament_id: "t1",
  user_id: null,
};

const mockScorerP2: PlayerRow = {
  ...mockScorerP1,
  id: "p2",
  nickname: "Smith",
  seed_number: 2,
};

const mockStatsP1: PlayerLiveStats = {
  ...EMPTY_PLAYER_STATS,
  threeDartAvg: 78.4,
  currentLegDarts: 9,
  firstNineAvg: 85.2,
  dartsThrown: 45,
  doublesHit: 2,
  doublesAttempts: 2,
};

const mockStatsP2: PlayerLiveStats = {
  ...EMPTY_PLAYER_STATS,
  threeDartAvg: 68.2,
  currentLegDarts: 9,
  firstNineAvg: 72.0,
  dartsThrown: 45,
  doublesHit: 1,
  doublesAttempts: 2,
};

const mockCricketRows = [
  { target: "20", p1Marks: 3, p2Marks: 2, p1Pts: "+40", p2Pts: "0" },
  { target: "19", p1Marks: 3, p2Marks: 3, p1Pts: "0", p2Pts: "0" },
  { target: "18", p1Marks: 1, p2Marks: 3, p1Pts: "0", p2Pts: "+18" },
  { target: "17", p1Marks: 2, p2Marks: 0, p1Pts: "0", p2Pts: "0" },
  { target: "BULL", p1Marks: 3, p2Marks: 2, p1Pts: "+25", p2Pts: "0" },
];

export function ScorerShortcutsSection() {
  const t = useTranslations("Home.scorerEngine");

  return (
    <section className="w-full max-w-6xl mx-auto py-12 sm:py-20 px-4 sm:px-6 flex flex-col gap-12 select-none">
      {/* Header - Subtitle "silnik licznika przy tarczy" removed as requested */}
      <div className="flex flex-col gap-2 text-left sm:text-center sm:items-center max-w-3xl mx-auto">
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground">
          {t("heading")}
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed font-normal">
          {t("subheading")}
        </p>
      </div>

      {/* Two Game Modes: X01 and Cricket Side-by-Side (Reusing real components) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* X01 Game Mode Card */}
        <div className="p-6 rounded-2xl border border-border/50 bg-card/40 flex flex-col justify-between gap-6 hover:border-border/80 transition-colors shadow-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-primary">
              <Target className="size-4" />
              <span>501 / 301 / 701</span>
            </div>
            <h3 className="text-lg font-bold text-foreground">
              {t("x01Title")}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("x01Desc")}
            </p>
          </div>

          {/* Authentic X01 Web Chalkboard Scoreboard Component */}
          <div className="rounded-xl border border-border/60 overflow-hidden shadow-xs bg-background/50">
            <ChalkboardBottomScoreboard
              player1={mockScorerP1}
              player2={mockScorerP2}
              p1Score={170}
              p2Score={245}
              p1LegsWon={2}
              p2LegsWon={1}
              isP1Active={true}
              p1Checkout="T20 • T20 • D25"
              p2Checkout={null}
              p1Stats={mockStatsP1}
              p2Stats={mockStatsP2}
              variant="compact"
            />
          </div>
        </div>

        {/* Cricket Game Mode Card */}
        <div className="p-6 rounded-2xl border border-border/50 bg-card/40 flex flex-col justify-between gap-6 hover:border-border/80 transition-colors shadow-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-primary">
              <Zap className="size-4" />
              <span>Standard & Cutthroat</span>
            </div>
            <h3 className="text-lg font-bold text-foreground">
              {t("cricketTitle")}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("cricketDesc")}
            </p>
          </div>

          {/* Authentic Cricket Target Matrix using CricketMark Component */}
          <div className="rounded-xl border border-border/60 bg-muted/20 overflow-hidden font-mono text-xs shadow-xs">
            <div className="grid grid-cols-5 px-3 py-2 bg-muted/40 border-b border-border/50 font-bold text-muted-foreground text-[10px] text-center uppercase">
              <span>{t("p1Pts")}</span>
              <span>{t("p1Col")}</span>
              <span>{t("targetCol")}</span>
              <span>{t("p2Col")}</span>
              <span>{t("p2Pts")}</span>
            </div>
            {mockCricketRows.map((row) => (
              <div
                key={row.target}
                className="grid grid-cols-5 px-3 py-1.5 border-b border-border/30 last:border-0 text-center items-center text-xs"
              >
                <span className="text-emerald-500 font-bold">{row.p1Pts}</span>
                <div className="flex justify-center items-center">
                  <CricketMark marks={row.p1Marks} />
                </div>
                <span className="font-bold text-primary">{row.target}</span>
                <div className="flex justify-center items-center">
                  <CricketMark marks={row.p2Marks} />
                </div>
                <span className="text-emerald-500 font-bold">{row.p2Pts}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Keyboard & Touch Shortcuts - Loose, open, unboxed layout */}
      <div className="flex flex-col gap-6 pt-4">
        <div className="flex flex-col gap-1 text-left sm:text-center sm:items-center">
          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {t("shortcutsTitle")}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {t("shortcutsSubtitle")}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4 md:gap-5 lg:gap-6 pt-2">
          {/* Shortcut 1: Direct Remaining */}
          <div className="flex flex-col justify-between gap-1.5 sm:gap-3 p-2.5 sm:p-4 md:p-5 rounded-xl sm:rounded-2xl border border-border/40 bg-card/30 backdrop-blur-xs hover:border-border/60 transition-colors shadow-xs min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0">
              <kbd className="h-6 sm:h-8 min-w-6 sm:min-w-8 px-1.5 sm:px-2 rounded-md sm:rounded-lg border border-border/60 bg-muted/30 font-mono text-xs sm:text-sm font-bold text-primary flex items-center justify-center shadow-xs shrink-0 self-start sm:self-auto">
                =
              </kbd>
              <span className="font-bold text-[11px] sm:text-sm text-foreground leading-tight truncate">
                {t("directRemainingTitle")}
              </span>
            </div>
            <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight line-clamp-2 sm:line-clamp-none">
              {t("shortcutToGo")}
            </p>
          </div>

          {/* Shortcut 2: Math Expressions */}
          <div className="flex flex-col justify-between gap-1.5 sm:gap-3 p-2.5 sm:p-4 md:p-5 rounded-xl sm:rounded-2xl border border-border/40 bg-card/30 backdrop-blur-xs hover:border-border/60 transition-colors shadow-xs min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0">
              <kbd className="h-6 sm:h-8 min-w-6 sm:min-w-8 px-1.5 sm:px-2 rounded-md sm:rounded-lg border border-border/60 bg-muted/30 font-mono text-xs sm:text-sm font-bold text-primary flex items-center justify-center shadow-xs shrink-0 self-start sm:self-auto">
                +
              </kbd>
              <span className="font-bold text-[11px] sm:text-sm text-foreground leading-tight truncate">
                {t("mathExpressionsTitle")}
              </span>
            </div>
            <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight line-clamp-2 sm:line-clamp-none">
              {t("shortcutExpressions")}
            </p>
          </div>

          {/* Shortcut 3: Compound Multiplier Arithmetic */}
          <div className="flex flex-col justify-between gap-1.5 sm:gap-3 p-2.5 sm:p-4 md:p-5 rounded-xl sm:rounded-2xl border border-border/40 bg-card/30 backdrop-blur-xs hover:border-border/60 transition-colors shadow-xs min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0">
              <kbd className="h-6 sm:h-8 px-1 sm:px-2 rounded-md sm:rounded-lg border border-border/60 bg-muted/30 font-mono text-[9px] sm:text-xs font-bold text-primary flex items-center justify-center shadow-xs shrink-0 self-start sm:self-auto">
                60+T17+D12
              </kbd>
              <span className="font-bold text-[11px] sm:text-sm text-foreground leading-tight truncate">
                {t("instantHotkeysTitle")}
              </span>
            </div>
            <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight line-clamp-2 sm:line-clamp-none">
              {t("shortcutHotkeys")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
