"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  X,
  Check,
  AlertCircle,
  Tv,
  Trophy,
} from "@/components/icons";

export function TheOldWaySection() {
  const t = useTranslations("Home.oldWay");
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
          setScrollShift(Math.round(progress * -12));
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const comparisons = [
    {
      id: "math",
      oldTitle: t("chalkTitle"),
      oldDesc: t("chalkDesc"),
      oldVisual: (
        <div className="font-mono text-xs p-3 rounded-lg bg-zinc-900/60 border border-zinc-800 text-zinc-400 line-through decoration-destructive/80 space-y-1">
          <div>231 - 85 = 156?</div>
          <div className="text-[10px] text-destructive no-underline">
            Error: math disputed at oche
          </div>
        </div>
      ),
      newTitle: t("dartifyTitle"),
      newDesc: t("dartifyDesc"),
      newVisual: (
        <div className="font-mono text-xs p-3 rounded-lg bg-primary/10 border border-primary/25 text-foreground space-y-1">
          <div className="flex items-center justify-between font-bold text-primary">
            <span>Remaining: 146</span>
            <span className="text-[11px] bg-primary/20 px-1.5 py-0.2 rounded">0ms Sync</span>
          </div>
          <div className="text-[11px] text-muted-foreground">Checkout: T18 • D20 (or T20 • D23)</div>
        </div>
      ),
    },
    {
      id: "bracket",
      oldTitle: t("paperTitle"),
      oldDesc: t("paperDesc"),
      oldVisual: (
        <div className="text-xs p-3 rounded-lg bg-zinc-900/60 border border-zinc-800 text-zinc-400 space-y-1">
          <div className="font-mono text-[11px] text-zinc-500">Crumpled Paper Sheet #2</div>
          <div className="line-through decoration-zinc-500 text-zinc-400">
            J. Kowalski vs D. Davis (Who throws next?)
          </div>
        </div>
      ),
      newTitle: t("autoBracketTitle"),
      newDesc: t("autoBracketDesc"),
      newVisual: (
        <div className="text-xs p-3 rounded-lg bg-primary/10 border border-primary/25 text-foreground space-y-1">
          <div className="flex items-center justify-between font-bold text-primary">
            <span>Semi-Final Match #4</span>
            <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.2 rounded font-mono">
              Auto-Advanced
            </span>
          </div>
          <div className="text-[11px] text-muted-foreground">Winner Kowalski routes automatically</div>
        </div>
      ),
    },
    {
      id: "calls",
      oldTitle: t("shoutingTitle"),
      oldDesc: t("shoutingDesc"),
      oldVisual: (
        <div className="text-xs p-3 rounded-lg bg-zinc-900/60 border border-zinc-800 text-zinc-400 space-y-1">
          <div className="flex items-center gap-1.5 text-zinc-500 text-[11px]">
            <AlertCircle className="size-3.5 text-destructive" />
            <span>Staff shouting over pub noise</span>
          </div>
          <div className="italic text-zinc-400 text-[11px]">
            &ldquo;Nowak to Board 3! Has anyone seen Nowak?&rdquo;
          </div>
        </div>
      ),
      newTitle: t("tvCallsTitle"),
      newDesc: t("tvCallsDesc"),
      newVisual: (
        <div className="text-xs p-3 rounded-lg bg-primary/10 border border-primary/25 text-foreground space-y-1">
          <div className="flex items-center justify-between font-bold text-primary">
            <span className="flex items-center gap-1.5">
              <Tv className="size-3.5" />
              <span>Board 3 Broadcast Alert</span>
            </span>
            <span className="text-[10px] font-mono text-amber-400 bg-amber-500/20 px-1.5 py-0.2 rounded">
              3 min countdown
            </span>
          </div>
          <div className="text-[11px] text-muted-foreground">Flashing TV call screen + chime alert</div>
        </div>
      ),
    },
    {
      id: "league",
      oldTitle: t("excelTitle"),
      oldDesc: t("excelDesc"),
      oldVisual: (
        <div className="font-mono text-xs p-3 rounded-lg bg-zinc-900/60 border border-zinc-800 text-zinc-400 space-y-1">
          <div className="text-[10px] text-destructive">#REF! Formula Error in Row 42</div>
          <div className="text-zinc-500 text-[11px]">Manual season data entry at 1:00 AM</div>
        </div>
      ),
      newTitle: t("cloudLeagueTitle"),
      newDesc: t("cloudLeagueDesc"),
      newVisual: (
        <div className="text-xs p-3 rounded-lg bg-primary/10 border border-primary/25 text-foreground space-y-1">
          <div className="flex items-center justify-between font-bold text-primary">
            <span className="flex items-center gap-1.5">
              <Trophy className="size-3.5" />
              <span>Multi-Week Standings</span>
            </span>
            <span className="text-[10px] font-mono text-primary bg-primary/20 px-1.5 py-0.2 rounded">
              Real-time
            </span>
          </div>
          <div className="text-[11px] text-muted-foreground">Leg diff, points, head-to-head & averages</div>
        </div>
      ),
    },
  ];

  return (
    <section
      ref={sectionRef}
      className="w-full max-w-6xl mx-auto flex flex-col gap-10 py-12 sm:py-20 px-4 sm:px-6"
      style={{
        transform: `translate3d(0, ${scrollShift}px, 0)`,
        transition: "transform 0.15s cubic-bezier(0, 0, 0.2, 1)",
      }}
    >
      {/* Section Header */}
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

      {/* 4 Comparison Pairs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {comparisons.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl border border-border/50 bg-card/40 p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-border/80 transition-colors shadow-xs"
          >
            {/* The Old Way Column */}
            <div className="flex flex-col gap-2 pb-3 border-b border-border/40">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-destructive bg-destructive/10 border border-destructive/20 px-2 py-0.5 rounded-full">
                  <X className="size-3" />
                  <span>The Old Way</span>
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-foreground line-through decoration-zinc-500/70">
                {c.oldTitle}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {c.oldDesc}
              </p>
              {c.oldVisual}
            </div>

            {/* The Dartify Way Column */}
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">
                  <Check className="size-3" />
                  <span>The Dartify Way</span>
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-foreground">
                {c.newTitle}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {c.newDesc}
              </p>
              {c.newVisual}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
