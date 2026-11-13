"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Radio, ArrowLeftRight, CheckCircle2, Tv, Trophy } from "@/components/icons";
import { NakkaQuickLauncher } from "@/features/landing/components/NakkaQuickLauncher";

export function NakkaSyncSection() {
  const t = useTranslations("Home.syncTools");
  const sectionRef = React.useRef<HTMLElement>(null);
  const [scrollShift, setScrollShift] = React.useState<number>(0);

  // Subtle scroll parallax
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (!sectionRef.current) {
            ticking = false;
            return;
          }
          const rect = sectionRef.current.getBoundingClientRect();
          const windowHeight = window.innerHeight;
          const center = rect.top + rect.height / 2;
          const dist = center - windowHeight / 2;
          const progress = Math.max(-1, Math.min(1, dist / (windowHeight / 2)));
          setScrollShift(Math.round(progress * -10));
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <section
      ref={sectionRef}
      className="w-full bg-zinc-950 dark:bg-black border-y border-zinc-800 text-zinc-100 py-16 sm:py-24 shadow-2xl relative"
      style={{
        transform: `translate3d(0, ${scrollShift}px, 0)`,
        transition: "transform 0.15s cubic-bezier(0, 0, 0.2, 1)",
      }}
    >
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-12 items-center">
        {/* Header */}
        <div className="flex flex-col gap-3 text-center items-center max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold tracking-wider uppercase">
            <Radio className="size-3.5 animate-pulse" />
            <span>{t("badge")}</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white">
            {t("heading")}
          </h2>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-normal">
            {t("subheading")}
          </p>
        </div>

        {/* Ecosystem Synchronize Diagram (Scotch-Inspired Hardware / Bridge Visual) */}
        <div className="w-full max-w-3xl rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-6 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4 select-none">
          {/* Nakka Node */}
          <div className="flex flex-col items-center sm:items-start gap-1 p-3 rounded-xl bg-zinc-950 border border-zinc-800 w-full sm:w-auto flex-1">
            <span className="text-[10px] font-mono text-zinc-500 uppercase font-semibold">
              Source Platform
            </span>
            <div className="flex items-center gap-2 text-white font-bold text-sm sm:text-base">
              <Radio className="size-4 text-emerald-400" />
              <span>Nakka n01 Cloud</span>
            </div>
            <span className="text-xs text-zinc-400">Public Brackets & Live Stream</span>
          </div>

          {/* Sync Bridge Indicator */}
          <div className="flex flex-col items-center gap-1 shrink-0 px-2">
            <div className="size-9 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-xs">
              <ArrowLeftRight className="size-4" />
            </div>
            <span className="text-[10px] font-mono text-primary font-bold uppercase tracking-wider">
              Live Stream
            </span>
          </div>

          {/* Dartify Node */}
          <div className="flex flex-col items-center sm:items-end gap-1 p-3 rounded-xl bg-zinc-950 border border-zinc-800 w-full sm:w-auto flex-1 text-center sm:text-right">
            <span className="text-[10px] font-mono text-zinc-500 uppercase font-semibold">
              Venue Broadcast
            </span>
            <div className="flex items-center gap-2 text-white font-bold text-sm sm:text-base">
              <span>Dartify Venue Engine</span>
              <Tv className="size-4 text-primary" />
            </div>
            <span className="text-xs text-zinc-400">16:9 TV Displays & Board Scorer</span>
          </div>
        </div>

        {/* 3 Pillar Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/40 flex flex-col gap-2.5">
            <div className="size-8 rounded-lg bg-zinc-800/80 border border-zinc-700/50 flex items-center justify-center text-primary">
              <Tv className="size-4" />
            </div>
            <h3 className="text-base font-bold text-white">{t("card1Title")}</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">{t("card1Desc")}</p>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/40 flex flex-col gap-2.5">
            <div className="size-8 rounded-lg bg-zinc-800/80 border border-zinc-700/50 flex items-center justify-center text-primary">
              <Trophy className="size-4" />
            </div>
            <h3 className="text-base font-bold text-white">{t("card2Title")}</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">{t("card2Desc")}</p>
          </div>

          <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/40 flex flex-col gap-2.5">
            <div className="size-8 rounded-lg bg-zinc-800/80 border border-zinc-700/50 flex items-center justify-center text-primary">
              <CheckCircle2 className="size-4" />
            </div>
            <h3 className="text-base font-bold text-white">{t("card3Title")}</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">{t("card3Desc")}</p>
          </div>
        </div>

        {/* Live Quick Launcher Component */}
        <div className="w-full max-w-xl">
          <NakkaQuickLauncher />
        </div>
      </div>
    </section>
  );
}
