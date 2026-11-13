"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  BarChart3,
  Target,
  Trophy,
  Tv,
} from "@/components/icons";
import { Button } from "@/components/ui/button";

interface RetireExcelPaperSectionProps {
  user: unknown;
}

export function RetireExcelPaperSection({ user }: RetireExcelPaperSectionProps) {
  const t = useTranslations("Home");
  const tRetire = useTranslations("Home.retireOld");

  const cards = [
    {
      icon: Target,
      title: tRetire("card1Title"),
      old: tRetire("chalkOld"),
      new: tRetire("chalkNew"),
    },
    {
      icon: Trophy,
      title: tRetire("card2Title"),
      old: tRetire("paperOld"),
      new: tRetire("paperNew"),
    },
    {
      icon: Tv,
      title: tRetire("card3Title"),
      old: tRetire("shoutingOld"),
      new: tRetire("shoutingNew"),
    },
    {
      icon: BarChart3,
      title: tRetire("card4Title"),
      old: tRetire("excelOld"),
      new: tRetire("excelNew"),
    },
  ];

  return (
    <>
      {/* 1. Retire Clipboard, Chalk & Excel Master Comparisons */}
      <section className="w-full max-w-5xl mx-auto py-12 sm:py-20 px-4 sm:px-6 flex flex-col gap-8 sm:gap-10">
        {/* Header */}
        <div className="flex flex-col gap-2 text-left sm:text-center sm:items-center max-w-3xl mx-auto">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground">
            {tRetire("heading")}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed font-normal">
            {tRetire("subheading")}
          </p>
        </div>

        {/* Retire Comparisons Master Card */}
        <div className="p-6 sm:p-8 md:p-10 rounded-3xl border border-border/50 bg-card/40 max-w-4xl mx-auto w-full">
          <div className="divide-y divide-border/40">
            {cards.map((item, idx) => (
              <div
                key={idx}
                className="py-5 sm:py-6 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6"
              >
                {/* Domain Header: Unboxed Icon & Title */}
                <div className="flex items-center gap-3 md:w-52 shrink-0">
                  <item.icon className="size-5 text-primary shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight">
                    {item.title}
                  </h3>
                </div>

                {/* Transformation Comparison without X or Checkmark */}
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  {/* Old Pain */}
                  <div className="flex items-center text-xs sm:text-sm text-muted-foreground/80 flex-1">
                    <span className="line-through decoration-muted-foreground/40 leading-snug">
                      {item.old}
                    </span>
                  </div>

                  {/* Transition Arrow: Unboxed */}
                  <ArrowRight className="size-4 text-primary shrink-0 hidden sm:block" />

                  {/* Modern Solution */}
                  <div className="flex items-center text-xs sm:text-sm font-bold text-foreground flex-1">
                    <span className="leading-snug">{item.new}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Contrasting Final Notes / Ending CTA Section (Similar to Nakka Section) */}
      <section className="w-full bg-zinc-950 dark:bg-black border-t border-zinc-800 text-zinc-100 py-16 sm:py-24 shadow-2xl relative select-none">
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 flex flex-col items-center text-center gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white">
              {tRetire("bottomCtaHeading")}
            </h2>
            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-normal">
              {tRetire("bottomCtaSubheading")}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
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
              className="h-11 rounded-xl border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800/80 text-zinc-200 px-6 font-semibold shadow-xs"
            >
              <Link href="/join">
                <span>{t("followLiveBtn")}</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}