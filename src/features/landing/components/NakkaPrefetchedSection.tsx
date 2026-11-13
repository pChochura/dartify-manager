"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, Trophy } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { NakkaQuickLauncher } from "@/features/landing/components/NakkaQuickLauncher";
import type { NakkaLiveTournamentFeedItem } from "@/domain/integrations/nakka/types";
import { fetchLiveNakkaTournamentsAction } from "@/app/actions/nakka";
import { cn } from "@/lib/utils";

interface NakkaPrefetchedSectionProps {
  initialTournaments?: NakkaLiveTournamentFeedItem[];
}

export function NakkaPrefetchedSection({ initialTournaments }: NakkaPrefetchedSectionProps) {
  const t = useTranslations("Home.nakkaCurated");

  const fallbackTournaments: NakkaLiveTournamentFeedItem[] = [
    {
      id: "t_winter_pub_2026",
      title: t("tourn1Title"),
      status: 30,
      currentMatch: t("tourn1Match"),
    },
    {
      id: "t_friday_prem_88",
      title: t("tourn2Title"),
      status: 30,
      currentMatch: t("tourn2Match"),
    },
    {
      id: "t_champ_stage2",
      title: t("tourn3Title"),
      status: 30,
      currentMatch: t("tourn3Match"),
    },
  ];

  const [tournaments, setTournaments] = React.useState<NakkaLiveTournamentFeedItem[]>(
    initialTournaments && initialTournaments.length > 0 ? initialTournaments : fallbackTournaments
  );

  React.useEffect(() => {
    // If SSR did not supply live tournaments, fetch them client-side from Nakka
    if (!initialTournaments || initialTournaments.length === 0) {
      let isMounted = true;
      fetchLiveNakkaTournamentsAction(3)
        .then((res) => {
          if (isMounted && res?.success && res.data && res.data.length > 0) {
            setTournaments(res.data);
          }
        })
        .catch(() => {});
      return () => {
        isMounted = false;
      };
    }
  }, [initialTournaments]);

  return (
    <section className="w-full bg-zinc-950 dark:bg-black border-y border-zinc-800 text-zinc-100 py-16 sm:py-24 shadow-2xl relative select-none">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-12 items-center">
        {/* Contrasting Header (Without Tagline Badge) */}
        <div className="flex flex-col gap-3 text-center items-center max-w-3xl">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white">
            {t("heading")}
          </h2>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-normal">
            {t("subheading")}
          </p>
        </div>

        {/* Live Tournaments Grid: 2 side-by-side on mobile (omitting 3rd), 3 on desktop */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4 w-full">
          {tournaments.slice(0, 3).map((tourn, idx) => {
            const statusLabel =
              tourn.status === 25
                ? t("statusBracket")
                : tourn.status === 20
                ? t("statusEntries")
                : t("liveBadge");

            const metaText = tourn.currentMatch
              ? tourn.currentMatch
              : tourn.totalScore && tourn.totalDarts
              ? t("liveThrowsScore", { score: tourn.totalScore, darts: tourn.totalDarts })
              : t("noLiveMatchesYet");

            return (
              <div
                key={tourn.id}
                className={cn(
                  "p-3 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-zinc-800 bg-zinc-900/60 flex flex-col justify-between gap-3 sm:gap-5 hover:border-zinc-700 transition-colors shadow-lg min-w-0",
                  idx === 2 ? "hidden md:flex" : "flex"
                )}
              >
                <div className="space-y-1.5 sm:space-y-3 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] sm:text-xs font-semibold text-emerald-400 uppercase tracking-wide truncate">
                      {statusLabel}
                    </span>
                    <span className="hidden sm:inline font-mono text-xs text-zinc-500">
                      {t("idLabel")}{tourn.id}
                    </span>
                  </div>

                  <div className="space-y-0.5 sm:space-y-1 min-w-0">
                    <h3 className="text-xs sm:text-base font-bold text-white tracking-wide truncate" title={tourn.title}>
                      {tourn.title}
                    </h3>
                    <p className="text-[10px] sm:text-xs text-zinc-400 leading-tight truncate">
                      {metaText}
                    </p>
                  </div>
                </div>

                {/* Match telemetry snippet */}
                <div className="p-2 sm:p-3 rounded-lg sm:rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between text-[10px] sm:text-xs font-mono min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 text-zinc-300 min-w-0">
                    <Trophy className="size-3 sm:size-3.5 text-primary shrink-0" />
                    <span className="truncate">{metaText}</span>
                  </div>
                </div>

                {/* 1-Click Open Action */}
                <Button
                  asChild
                  className="w-full h-8 sm:h-10 rounded-lg sm:rounded-xl bg-primary text-primary-foreground font-semibold text-[11px] sm:text-xs shadow-xs px-2 sm:px-4"
                >
                  <Link href={`/nakka/${tourn.id}`}>
                    <span className="truncate">{t("openStreamBtn")}</span>
                    <ArrowRight className="size-3 sm:size-3.5 ms-1 sm:ms-1.5 shrink-0" />
                  </Link>
                </Button>
              </div>
            );
          })}
        </div>

        {/* Full-width Search Box matching the width of the live tournaments boxes */}
        <div className="w-full">
          <NakkaQuickLauncher />
        </div>
      </div>
    </section>
  );
}
