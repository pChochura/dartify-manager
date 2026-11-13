"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, Trophy } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { NakkaQuickLauncher } from "@/features/landing/components/NakkaQuickLauncher";
import type { NakkaLiveTournamentFeedItem } from "@/domain/integrations/nakka/types";
import { fetchLiveNakkaTournamentsAction } from "@/app/actions/nakka";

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

        {/* Live Tournaments Grid (Fetched directly from Nakka / n01) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
          {tournaments.slice(0, 3).map((tourn) => {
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
                className="p-5 sm:p-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 flex flex-col justify-between gap-5 hover:border-zinc-700 transition-colors shadow-lg"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-emerald-400 uppercase tracking-wide">
                      {statusLabel}
                    </span>
                    <span className="font-mono text-xs text-zinc-500">
                      {t("idLabel")}{tourn.id}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-white tracking-wide truncate" title={tourn.title}>
                      {tourn.title}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed truncate">
                      {metaText}
                    </p>
                  </div>
                </div>

                {/* Match telemetry snippet */}
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-2 text-zinc-300 min-w-0">
                    <Trophy className="size-3.5 text-primary shrink-0" />
                    <span className="truncate">{metaText}</span>
                  </div>
                </div>

                {/* 1-Click Open Action */}
                <Button
                  asChild
                  className="w-full h-10 rounded-xl bg-primary text-primary-foreground font-semibold text-xs shadow-xs"
                >
                  <Link href={`/nakka/${tourn.id}`}>
                    <span>{t("openStreamBtn")}</span>
                    <ArrowRight className="size-3.5 ms-1.5" />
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
