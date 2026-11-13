"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  Target,
  Trophy,
  Tv,
  Flame,
  CheckCircle2,
} from "@/components/icons";
import { StatusBadge } from "@/components/StatusBadge";

export function BackOfficeSection() {
  const t = useTranslations("Home.backOffice");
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
      className="w-full max-w-6xl mx-auto flex flex-col gap-10 py-12 sm:py-20 px-4 sm:px-6"
      style={{
        transform: `translate3d(0, ${scrollShift}px, 0)`,
        transition: "transform 0.15s cubic-bezier(0, 0, 0.2, 1)",
      }}
    >
      {/* Header */}
      <div className="flex flex-col gap-2 text-left sm:text-center sm:items-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary/10 text-primary text-xs font-mono font-bold tracking-wider uppercase">
          <span className="size-2 rounded-full bg-primary animate-pulse" />
          <span>{t("tagline")}</span>
        </div>
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-foreground">
          {t("heading")}
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed font-normal">
          {t("subheading")}
        </p>
      </div>

      {/* 4 Command-Center Modules in High-Contrast Back Office Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {/* Module 1: Board Allocation */}
        <div className="rounded-2xl border border-border/50 bg-card/40 p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-border/80 transition-all shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-primary flex items-center gap-1.5">
                <Target className="size-4" />
                <span>OPS-01</span>
              </span>
              <StatusBadge tone="brand">Real-Time Dispatch</StatusBadge>
            </div>
            <h3 className="text-lg font-bold text-foreground">
              {t("boardAllocationTitle")}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("boardAllocationDesc")}
            </p>
          </div>

          {/* Interactive Telemetry Tile */}
          <div className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-2 font-mono text-xs">
            <div className="text-[11px] text-muted-foreground uppercase flex items-center justify-between pb-1 border-b border-border/40 font-semibold">
              <span>Physical Board Matrix</span>
              <span className="text-emerald-500 font-bold">3 Active • 0 Collisions</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="p-2 rounded bg-card border border-border/80 flex flex-col">
                <span className="text-muted-foreground">Board 1</span>
                <span className="font-bold text-foreground">Leg 4 (Live)</span>
              </div>
              <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 flex flex-col">
                <span className="text-amber-500 font-bold">Board 2</span>
                <span className="font-bold text-amber-400">Calling...</span>
              </div>
              <div className="p-2 rounded bg-card border border-border/80 flex flex-col">
                <span className="text-muted-foreground">Board 3</span>
                <span className="font-bold text-emerald-500">Ready</span>
              </div>
            </div>
          </div>
        </div>

        {/* Module 2: Tournament Engine */}
        <div className="rounded-2xl border border-border/50 bg-card/40 p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-border/80 transition-all shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-primary flex items-center gap-1.5">
                <Trophy className="size-4" />
                <span>OPS-02</span>
              </span>
              <StatusBadge tone="neutral">Multi-Format</StatusBadge>
            </div>
            <h3 className="text-lg font-bold text-foreground">
              {t("tournamentFormatsTitle")}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("tournamentFormatsDesc")}
            </p>
          </div>

          {/* Formats Strip */}
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded-xl border border-border/60 bg-muted/20 flex items-center gap-2">
              <CheckCircle2 className="size-3.5 text-primary shrink-0" />
              <span className="font-semibold text-foreground">Single / Double KO</span>
            </div>
            <div className="p-2.5 rounded-xl border border-border/60 bg-muted/20 flex items-center gap-2">
              <CheckCircle2 className="size-3.5 text-primary shrink-0" />
              <span className="font-semibold text-foreground">Group Stage Matrix</span>
            </div>
            <div className="p-2.5 rounded-xl border border-border/60 bg-muted/20 flex items-center gap-2">
              <CheckCircle2 className="size-3.5 text-primary shrink-0" />
              <span className="font-semibold text-foreground">Multi-Week Leagues</span>
            </div>
            <div className="p-2.5 rounded-xl border border-border/60 bg-muted/20 flex items-center gap-2">
              <CheckCircle2 className="size-3.5 text-primary shrink-0" />
              <span className="font-semibold text-foreground">Ad-Hoc Play & Practice</span>
            </div>
          </div>
        </div>

        {/* Module 3: Venue TV Matrix */}
        <div className="rounded-2xl border border-border/50 bg-card/40 p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-border/80 transition-all shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-primary flex items-center gap-1.5">
                <Tv className="size-4" />
                <span>OPS-03</span>
              </span>
              <StatusBadge tone="brand">Zero Software</StatusBadge>
            </div>
            <h3 className="text-lg font-bold text-foreground">
              {t("venueTvTitle")}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("venueTvDesc")}
            </p>
          </div>

          <div className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-2 font-mono text-xs">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Display Output Sync</span>
              <span className="text-primary font-bold">16:9 • WebSocket Hub</span>
            </div>
            <div className="p-2 rounded bg-card border border-border/80 flex items-center justify-between">
              <span className="text-foreground font-semibold">Pub Main TV Screen</span>
              <span className="text-emerald-500 font-mono text-[11px] font-bold">Synced (14ms)</span>
            </div>
          </div>
        </div>

        {/* Module 4: Player Analytics */}
        <div className="rounded-2xl border border-border/50 bg-card/40 p-5 sm:p-6 flex flex-col justify-between gap-5 hover:border-border/80 transition-all shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-primary flex items-center gap-1.5">
                <Flame className="size-4" />
                <span>OPS-04</span>
              </span>
              <StatusBadge tone="neutral">Telemetry</StatusBadge>
            </div>
            <h3 className="text-lg font-bold text-foreground">
              {t("playerAnalyticsTitle")}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t("playerAnalyticsDesc")}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
            <div className="p-2.5 rounded-xl border border-border/60 bg-muted/20 flex flex-col">
              <span className="text-[10px] text-muted-foreground uppercase">3-Dart Avg</span>
              <span className="text-base font-black text-foreground">78.4</span>
            </div>
            <div className="p-2.5 rounded-xl border border-border/60 bg-muted/20 flex flex-col">
              <span className="text-[10px] text-muted-foreground uppercase">Checkout %</span>
              <span className="text-base font-black text-primary">66.7%</span>
            </div>
            <div className="p-2.5 rounded-xl border border-border/60 bg-muted/20 flex flex-col">
              <span className="text-[10px] text-muted-foreground uppercase">High Finish</span>
              <span className="text-base font-black text-foreground">170</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
