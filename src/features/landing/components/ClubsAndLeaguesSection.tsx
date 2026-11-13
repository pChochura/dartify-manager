"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Trophy, Target, Users } from "@/components/icons";
import { TournamentCard } from "@/components/TournamentCard";
import { StatusBadge } from "@/components/StatusBadge";

export function ClubsAndLeaguesSection() {
  const t = useTranslations("Home.clubsLeagues");

  const sampleStandings = [
    { rank: 1, player: "J. Kowalski", pld: 6, won: 5, drawn: 1, lost: 0, diff: "+14", pts: 11 },
    { rank: 2, player: "P. Nowak", pld: 6, won: 4, drawn: 1, lost: 1, diff: "+9", pts: 9 },
    { rank: 3, player: "M. Davis", pld: 6, won: 3, drawn: 2, lost: 1, diff: "+5", pts: 8 },
    { rank: 4, player: "T. Smith", pld: 6, won: 2, drawn: 1, lost: 3, diff: "-2", pts: 5 },
  ];

  return (
    <section className="w-full max-w-6xl mx-auto py-12 sm:py-20 px-4 sm:px-6 flex flex-col gap-12">
      {/* Header */}
      <div className="flex flex-col gap-2 text-left sm:text-center sm:items-center max-w-3xl mx-auto">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary">
          {t("tagline")}
        </span>
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground">
          {t("heading")}
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed font-normal">
          {t("subheading")}
        </p>
      </div>

      {/* Grid: 3 Pillars with Authentic Components & Live Standings Visual */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6 items-stretch">
        {/* Pillar 1: Club Venue Spaces (Authentic Club Entity Preview) */}
        <div className="p-5 sm:p-6 rounded-2xl border border-border/50 bg-card/40 flex flex-col justify-between gap-5 sm:gap-6 hover:border-border/80 transition-colors shadow-xs">
          <div className="space-y-2 sm:space-y-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Target className="size-5 text-primary shrink-0" />
              <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight leading-tight">
                {t("clubSpacesTitle")}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("clubSpacesDesc")}
            </p>
          </div>

          <div className="pt-2">
            <TournamentCard
              title={
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="size-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-xs text-primary shrink-0">
                    RL
                  </div>
                  <span className="font-bold text-sm truncate">{t("clubCardTitle")}</span>
                </div>
              }
              status={<StatusBadge tone="positive">{t("verifiedBadge")}</StatusBadge>}
              venueName={t("venueCity")}
              venueAddress={t("venueAddress")}
              metadata={
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                  <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                  <span>{t("membersCount")}</span>
                  <span>•</span>
                  <span>{t("boardsMeta")}</span>
                </span>
              }
              className="bg-card/70 border-border/50 select-none cursor-default shadow-xs"
            />
          </div>
        </div>

        {/* Pillar 2: Multi-Week League Engine with Live Standings Table */}
        <div className="p-5 sm:p-6 rounded-2xl border border-border/50 bg-card/40 flex flex-col justify-between gap-5 sm:gap-6 hover:border-border/80 transition-colors shadow-xs">
          <div className="space-y-2 sm:space-y-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Trophy className="size-5 text-primary shrink-0" />
              <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight leading-tight">
                {t("leagueEngineTitle")}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("leagueEngineDesc")}
            </p>
          </div>

          {/* Authentic Mini League Table */}
          <div className="rounded-xl border border-border/60 bg-muted/20 overflow-hidden text-[11px] font-mono">
            <div className="grid grid-cols-12 px-2.5 py-1.5 bg-muted/40 border-b border-border/50 font-bold text-muted-foreground text-[10px] uppercase">
              <span className="col-span-2">{t("rankCol")}</span>
              <span className="col-span-5">{t("playerCol")}</span>
              <span className="col-span-2 text-center">{t("diffCol")}</span>
              <span className="col-span-3 text-right">{t("ptsCol")}</span>
            </div>
            {sampleStandings.map((row) => (
              <div
                key={row.rank}
                className="grid grid-cols-12 px-2.5 py-1.5 border-b border-border/30 last:border-0 items-center"
              >
                <span className="col-span-2 text-muted-foreground font-bold">
                  {row.rank}
                </span>
                <span className="col-span-5 font-semibold text-foreground truncate">
                  {row.player}
                </span>
                <span className="col-span-2 text-center text-muted-foreground">
                  {row.diff}
                </span>
                <span className="col-span-3 text-right font-bold text-primary">
                  {row.pts}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Pillar 3: Public Club Profile (Authentic League Entity Preview, without subpage link) */}
        <div className="p-5 sm:p-6 rounded-2xl border border-border/50 bg-card/40 flex flex-col justify-between gap-5 sm:gap-6 hover:border-border/80 transition-colors shadow-xs">
          <div className="space-y-2 sm:space-y-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Users className="size-5 text-primary shrink-0" />
              <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight leading-tight">
                {t("publicProfileTitle")}
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("publicProfileDesc")}
            </p>
          </div>

          <div className="pt-2">
            <TournamentCard
              title={
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="size-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-xs text-primary shrink-0">
                    PL
                  </div>
                  <span className="font-bold text-sm truncate">{t("leagueCardTitle")}</span>
                </div>
              }
              status={<StatusBadge tone="brand">{t("activeSeasonBadge")}</StatusBadge>}
              venueName={t("venueCity")}
              venueAddress={t("venueAddress")}
              metadata={
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                  <Trophy className="size-3.5 text-muted-foreground/70 shrink-0" />
                  <span>{t("leagueFormatMeta")}</span>
                  <span>•</span>
                  <span>{t("leagueWeeksMeta")}</span>
                </span>
              }
              className="bg-card/70 border-border/50 select-none cursor-default shadow-xs"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
