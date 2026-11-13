"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  ShieldCheck,
  Trophy,
  QrCode,
  Play,
  Tv,
} from "@/components/icons";
import { cn } from "@/lib/utils";

export function TournamentStepsSection() {
  const t = useTranslations("Home.steps");

  const steps = [
    {
      num: "01",
      icon: ShieldCheck,
      title: t("step1Title"),
      desc: t("step1Desc"),
    },
    {
      num: "02",
      icon: Trophy,
      title: t("step2Title"),
      desc: t("step2Desc"),
    },
    {
      num: "03",
      icon: QrCode,
      title: t("step3Title"),
      desc: t("step3Desc"),
    },
    {
      num: "04",
      icon: Play,
      title: t("step4Title"),
      desc: t("step4Desc"),
    },
    {
      num: "05",
      icon: Tv,
      title: t("step5Title"),
      desc: t("step5Desc"),
    },
  ];

  return (
    <section className="w-full max-w-6xl mx-auto py-12 sm:py-20 px-4 sm:px-6 flex flex-col gap-12 sm:gap-16">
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

      {/* 5-Step Process Timeline - Two-lines alternating staggered pattern (Equal card sizes, no text overflow) */}
      <div className="flex flex-col lg:grid lg:grid-cols-5 gap-4 lg:gap-6 xl:gap-8 relative pb-0 lg:pb-24">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isBottom = index % 2 === 1;
          const hasNext = index < steps.length - 1;
          const isLeftOnMobile = index % 2 === 0;

          return (
            <React.Fragment key={step.num}>
              <div
                className={cn(
                  "p-4 xl:p-5 rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xs flex flex-col justify-between gap-3.5 hover:border-border/80 transition-all shadow-xs relative h-full min-h-[185px] sm:min-h-[195px]",
                  // Mobile: alternating left and right staggered cards
                  isLeftOnMobile
                    ? "self-start w-[88%] sm:w-[80%] max-w-[340px]"
                    : "self-end w-[88%] sm:w-[80%] max-w-[340px]",
                  // Desktop: 5-column alternating two-lines pattern
                  "lg:w-full lg:max-w-none lg:self-auto",
                  isBottom ? "lg:translate-y-16" : "lg:translate-y-0"
                )}
              >
                {/* Desktop SVG Line & Arrow to next box */}
                {hasNext && (
                  <div
                    aria-hidden="true"
                    className={cn(
                      "hidden lg:block absolute -right-6 xl:-right-8 w-6 xl:w-8 h-16 pointer-events-none z-10 text-primary/60",
                      isBottom ? "bottom-1/2" : "top-1/2"
                    )}
                  >
                    <svg
                      className="w-full h-full overflow-visible"
                      viewBox="0 0 32 64"
                      fill="none"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <marker
                          id={`step-arrow-${index}`}
                          viewBox="0 0 10 10"
                          refX="6"
                          refY="5"
                          markerWidth="6"
                          markerHeight="6"
                          orient="auto"
                        >
                          <path d="M 0 1.5 L 7 5 L 0 8.5 z" fill="currentColor" />
                        </marker>
                      </defs>
                      {isBottom ? (
                        /* Goes from bottom row up-right into next top row card */
                        <path
                          d="M 0 64 C 16 64, 16 0, 32 0"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeDasharray="4 3"
                          markerEnd={`url(#step-arrow-${index})`}
                        />
                      ) : (
                        /* Goes from top row down-right into next bottom row card */
                        <path
                          d="M 0 0 C 16 0, 16 64, 32 64"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeDasharray="4 3"
                          markerEnd={`url(#step-arrow-${index})`}
                        />
                      )}
                    </svg>
                  </div>
                )}

                {/* Top of Card: Only display the number in the top-left */}
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-primary">
                    {step.num}
                  </span>
                  <Icon className="size-4 text-primary" />
                </div>

                {/* Content: Title & Description without repeated number and safe from overflow */}
                <div className="flex flex-col gap-1.5 min-w-0">
                  <h3 className="text-sm font-bold text-foreground leading-snug break-words">
                    {step.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed break-words">
                    {step.desc}
                  </p>
                </div>
              </div>

              {/* Mobile Diagonal Transition Arrow Between Left & Right Cards */}
              {hasNext && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "lg:hidden flex items-center justify-center py-1 text-primary/60",
                    isLeftOnMobile ? "self-center" : "self-center"
                  )}
                >
                  <ArrowRight
                    className={cn(
                      "size-4 transition-transform",
                      isLeftOnMobile ? "rotate-45" : "rotate-[135deg]"
                    )}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </section>
  );
}
