"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "@/components/icons";
import { BracketMatchCard } from "@/features/tournament-bracket/BracketMatchCard";
import { TVBoardCard } from "@/features/tv-scoreboard/TVBoardCard";
import { TournamentCard } from "@/components/TournamentCard";
import { StatusBadge } from "@/components/StatusBadge";
import type { Translator } from "@/features/tournament-bracket/model";
import type { BoardRow, MatchRow, PlayerRow } from "@/types/rows";

interface HeroScatteredCanvasProps {
  user: unknown;
}

// Authentic Mock Data for Real Dartify Components
const mockPlayer1: PlayerRow = {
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

const mockPlayer2: PlayerRow = {
  id: "p2",
  nickname: "Smith",
  check_in_status: "present",
  checked_in: true,
  checked_in_at: null,
  created_at: null,
  deleted_at: null,
  fee_paid: true,
  registration_data: {},
  seed_number: 4,
  tournament_id: "t1",
  user_id: null,
};

const mockPlayer3: PlayerRow = {
  ...mockPlayer1,
  id: "p3",
  nickname: "Nowak",
  seed_number: 2,
};

const mockPlayer4: PlayerRow = {
  ...mockPlayer2,
  id: "p4",
  nickname: "Davis",
  seed_number: 3,
};

const mockPlayer5: PlayerRow = {
  ...mockPlayer1,
  id: "p5",
  nickname: "Miller",
  seed_number: 5,
};

const mockPlayer6: PlayerRow = {
  ...mockPlayer2,
  id: "p6",
  nickname: "Wilson",
  seed_number: 6,
};

const mockBoard1: BoardRow = {
  id: "b1",
  board_number: 1,
  current_match_id: "m1",
  pin: "8816",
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
  pin: "4321",
  pin_session_token: null,
  pin_version: 1,
  status: "active",
  tournament_id: "t1",
  updated_at: null,
};

const mockBoard3Calling: BoardRow = {
  id: "b3",
  board_number: 3,
  current_match_id: "m3",
  pin: "9921",
  pin_session_token: null,
  pin_version: 1,
  status: "calling",
  tournament_id: "t1",
  updated_at: null,
};

const mockMatch1: MatchRow = {
  id: "m1",
  tournament_id: "t1",
  board_id: "b1",
  match_order: 4,
  phase_index: 0,
  round: 3,
  player1_id: "p1",
  player2_id: "p2",
  player1_legs_won: 3,
  player2_legs_won: 1,
  player1_score: 0,
  player2_score: 120,
  player1_average: 78.4,
  player2_average: 68.2,
  status: "completed",
  winner_id: "p1",
  current_leg: 4,
  current_turn_player_id: null,
  ended_at: null,
  game_mode: "501",
  group_number: null,
  legs_to_win: 3,
  next_match_id: null,
  next_match_slot: null,
  next_loser_match_id: null,
  next_loser_match_slot: null,
  referee_id: null,
  started_at: null,
  starter_player_id: "p1",
  updated_at: null,
  max_turns_per_leg: null,
};

const mockMatch2: MatchRow = {
  ...mockMatch1,
  id: "m2",
  board_id: "b2",
  match_order: 5,
  player1_id: "p3",
  player2_id: "p4",
  player1_legs_won: 2,
  player2_legs_won: 1,
  player1_score: 170,
  player2_score: 245,
  player1_average: 76.5,
  player2_average: 71.0,
  status: "in_progress",
  current_turn_player_id: "p3",
  winner_id: null,
};

const mockMatch3Calling: MatchRow = {
  ...mockMatch1,
  id: "m3",
  board_id: "b3",
  match_order: 6,
  player1_id: "p5",
  player2_id: "p6",
  player1_legs_won: 0,
  player2_legs_won: 0,
  player1_score: 501,
  player2_score: 501,
  status: "calling",
  winner_id: null,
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
  ["b3", mockBoard3Calling],
]);

export function HeroScatteredCanvas({ user }: HeroScatteredCanvasProps) {
  const t = useTranslations("Home");
  const tHero = useTranslations("Home.heroScattered");
  const tBracket = useTranslations("Tournament.bracket") as unknown as Translator;
  const tTv = useTranslations("TV");

  return (
    <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-20 sm:pb-32 select-none flex flex-col items-center justify-center">
      {/* Background Soft Glow Radial Gradient */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-primary/10 blur-[150px] rounded-full pointer-events-none -z-10" />

      {/* Floating Elements (Distributed across the whole section, framing the hero) */}
      {/* Left 1 (Top-Left of Section): BracketMatchCard */}
      <div className="hidden xl:block absolute left-2 2xl:-left-10 top-8 2xl:top-12 w-64 2xl:w-72 -rotate-3 hover:rotate-0 hover:scale-105 transition-all duration-300 opacity-40 hover:opacity-100 z-10 rounded-2xl shadow-xl shadow-black/20 dark:shadow-black/50 hover:shadow-2xl hover:shadow-black/35 pointer-events-auto cursor-default">
        <BracketMatchCard
          match={mockMatch1}
          playerMap={playerMap}
          boardMap={boardMap}
          activePhaseIndex={0}
          t={tBracket}
          onSelect={() => {}}
          mode="public"
        />
      </div>

      {/* Left 2 (Bottom-Left of Section): TournamentCard */}
      <div className="hidden xl:block absolute left-2 2xl:-left-10 bottom-8 2xl:bottom-12 w-64 2xl:w-72 rotate-2 hover:rotate-0 hover:scale-105 transition-all duration-300 opacity-40 hover:opacity-100 z-10 rounded-2xl shadow-xl shadow-black/20 dark:shadow-black/50 hover:shadow-2xl hover:shadow-black/35 pointer-events-auto cursor-default">
        <TournamentCard
          className="rounded-2xl"
          title={tHero("tournamentCardTitle")}
          status={<StatusBadge tone="brand">{tHero("liveStatus")}</StatusBadge>}
          venueName={tHero("venueName")}
          venueAddress={tHero("venueCity")}
          metadata={tHero("tournamentMeta")}
          identifier="#WPC-26"
        />
      </div>

      {/* Central Value Proposition */}
      <div className="relative z-20 max-w-3xl mx-auto flex flex-col items-center text-center gap-6 pointer-events-auto px-4">
        <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight leading-[1.08] text-foreground">
          {t("heroTitle")}{" "}
          <span className="text-muted-foreground block sm:inline font-bold">
            {t("heroSubtitleHighlight")}
          </span>
        </h1>

        <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl font-normal">
          {t("heroDescription")}
        </p>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-4 sm:pt-6 pointer-events-auto">
          <Button
            asChild
            size="lg"
            className="h-11 rounded-xl bg-primary-solid hover:bg-primary-solid/90 text-primary-foreground px-6 font-bold shadow-xs"
          >
            <Link
              href={
                user
                  ? "/dashboard/tournaments/new"
                  : "/auth/login?role=organizer&next=/dashboard/tournaments/new"
              }
            >
              <span>{t("createTournamentBtn")}</span>
              <ArrowRight className="size-4 ms-2" />
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            size="lg"
            className="h-11 rounded-xl border border-border/60 hover:bg-muted/20 text-foreground px-6 font-semibold shadow-xs"
          >
            <Link href="/join">
              <span>{t("followLiveBtn")}</span>
            </Link>
          </Button>
        </div>

        {/* Mobile Components Showcase (Visible on mobile/tablet below CTAs) */}
        <div className="xl:hidden w-full max-w-sm sm:max-w-md mx-auto mt-8 sm:mt-12 flex flex-col gap-3.5 sm:gap-4 px-1 pointer-events-auto text-left">
          {/* Mobile Component 1: Live TV Scoreboard */}
          <div className="-rotate-1 hover:rotate-0 transition-transform duration-300 rounded-2xl shadow-xl shadow-black/20 dark:shadow-black/50">
            <TVBoardCard
              board={mockBoard2}
              match={mockMatch2}
              p1={mockPlayer3}
              p2={mockPlayer4}
              roundTitle={tHero("qfRound")}
              variant="compact"
              t={tTv}
            />
          </div>

          {/* Mobile Component 2: Live Tournament Card */}
          <div className="rotate-1 hover:rotate-0 transition-transform duration-300 rounded-2xl shadow-xl shadow-black/20 dark:shadow-black/50">
            <TournamentCard
              className="rounded-2xl"
              title={tHero("tournamentCardTitle")}
              status={<StatusBadge tone="brand">{tHero("liveStatus")}</StatusBadge>}
              venueName={tHero("venueName")}
              venueAddress={tHero("venueCity")}
              metadata={tHero("tournamentMeta")}
              identifier="#WPC-26"
            />
          </div>

          {/* Mobile Component 3: Bracket Match Card */}
          <div className="-rotate-1 hover:rotate-0 transition-transform duration-300 rounded-2xl shadow-xl shadow-black/20 dark:shadow-black/50">
            <BracketMatchCard
              match={mockMatch1}
              playerMap={playerMap}
              boardMap={boardMap}
              activePhaseIndex={0}
              t={tBracket}
              onSelect={() => {}}
              mode="public"
            />
          </div>
        </div>
      </div>

      {/* Right 1 (Top-Right of Section): TVBoardCard Board 2 Active */}
      <div className="hidden xl:block absolute right-2 2xl:-right-10 top-8 2xl:top-12 w-64 2xl:w-72 rotate-3 hover:rotate-0 hover:scale-105 transition-all duration-300 opacity-40 hover:opacity-100 z-10 rounded-2xl shadow-xl shadow-black/20 dark:shadow-black/50 hover:shadow-2xl hover:shadow-black/35 pointer-events-auto cursor-default">
        <TVBoardCard
          board={mockBoard2}
          match={mockMatch2}
          p1={mockPlayer3}
          p2={mockPlayer4}
          roundTitle={tHero("qfRound")}
          variant="compact"
          t={tTv}
        />
      </div>

      {/* Right 2 (Bottom-Right of Section): TVBoardCard Board 3 Calling */}
      <div className="hidden xl:block absolute right-2 2xl:-right-10 bottom-8 2xl:bottom-12 w-64 2xl:w-72 -rotate-2 hover:rotate-0 hover:scale-105 transition-all duration-300 opacity-40 hover:opacity-100 z-10 rounded-2xl shadow-xl shadow-black/20 dark:shadow-black/50 hover:shadow-2xl hover:shadow-black/35 pointer-events-auto cursor-default">
        <TVBoardCard
          board={mockBoard3Calling}
          match={mockMatch3Calling}
          p1={mockPlayer5}
          p2={mockPlayer6}
          roundTitle={tHero("semiRound")}
          variant="compact"
          t={tTv}
        />
      </div>
    </div>
  );
}
