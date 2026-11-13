"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  ShieldCheck,
  Trophy,
  QrCode,
  Play,
  Tv,
} from "@/components/icons";
import { cn } from "@/lib/utils";

interface StepItem {
  num: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
}

function StepCard({
  step,
  className,
}: {
  step: StepItem;
  className?: string;
}) {
  const Icon = step.icon;
  return (
    <div
      className={cn(
        "p-3.5 sm:p-4 xl:p-5 rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xs flex flex-col justify-between gap-2.5 sm:gap-3 hover:border-border/80 transition-all shadow-xs relative h-full min-h-[140px] sm:min-h-[155px]",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] sm:text-xs font-bold text-primary">
          {step.num}
        </span>
        <Icon className="size-3.5 sm:size-4 text-primary" />
      </div>

      <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
        <h3 className="text-xs sm:text-sm font-bold text-foreground leading-snug break-words">
          {step.title}
        </h3>
        <p className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed break-words">
          {step.desc}
        </p>
      </div>
    </div>
  );
}

function generateWobblyPath(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  isLeftToRight: boolean
): string {
  const dy = endY - startY;

  if (isLeftToRight) {
    const turnX = Math.max(startX + 16, endX);
    const cornerR = Math.min(24, Math.max(12, Math.abs(turnX - startX) * 0.4, dy * 0.2));
    const hDist = Math.max(0, turnX - cornerR - startX);
    const vDist = Math.max(0, endY - (startY + cornerR));

    // cp2x is set to endX so the curve arrives strictly tangent to vertical at endX
    const cp1x = turnX + (endX - turnX) * 0.35 + 2;
    const cp2x = endX;

    return [
      `M ${startX.toFixed(1)} ${startY.toFixed(1)}`,
      `C ${(startX + hDist * 0.35).toFixed(1)} ${(startY - 4).toFixed(1)}, ${(startX + hDist * 0.7).toFixed(1)} ${(startY + 4).toFixed(1)}, ${(turnX - cornerR).toFixed(1)} ${startY.toFixed(1)}`,
      `Q ${turnX.toFixed(1)} ${startY.toFixed(1)}, ${turnX.toFixed(1)} ${(startY + cornerR).toFixed(1)}`,
      `C ${cp1x.toFixed(1)} ${(startY + cornerR + vDist * 0.35).toFixed(1)}, ${cp2x.toFixed(1)} ${(startY + cornerR + vDist * 0.7).toFixed(1)}, ${endX.toFixed(1)} ${(endY - 10).toFixed(1)}`,
      `L ${endX.toFixed(1)} ${endY.toFixed(1)}`,
    ].join(" ");
  } else {
    const turnX = Math.min(startX - 16, endX);
    const cornerR = Math.min(24, Math.max(12, Math.abs(startX - turnX) * 0.4, dy * 0.2));
    const hDist = Math.max(0, startX - (turnX + cornerR));
    const vDist = Math.max(0, endY - (startY + cornerR));

    const cp1x = turnX + (endX - turnX) * 0.35 - 2;
    const cp2x = endX;

    return [
      `M ${startX.toFixed(1)} ${startY.toFixed(1)}`,
      `C ${(startX - hDist * 0.35).toFixed(1)} ${(startY - 4).toFixed(1)}, ${(startX - hDist * 0.7).toFixed(1)} ${(startY + 4).toFixed(1)}, ${(turnX + cornerR).toFixed(1)} ${startY.toFixed(1)}`,
      `Q ${turnX.toFixed(1)} ${startY.toFixed(1)}, ${turnX.toFixed(1)} ${(startY + cornerR).toFixed(1)}`,
      `C ${cp1x.toFixed(1)} ${(startY + cornerR + vDist * 0.35).toFixed(1)}, ${cp2x.toFixed(1)} ${(startY + cornerR + vDist * 0.7).toFixed(1)}, ${endX.toFixed(1)} ${(endY - 10).toFixed(1)}`,
      `L ${endX.toFixed(1)} ${endY.toFixed(1)}`,
    ].join(" ");
  }
}

export function TournamentStepsSection() {
  const t = useTranslations("Home.steps");

  const mobileContainerRef = React.useRef<HTMLDivElement | null>(null);
  const cardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const [mobileConnectors, setMobileConnectors] = React.useState<string[]>([]);

  const steps: StepItem[] = [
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

  const updateMobileConnectors = React.useCallback(() => {
    const container = mobileContainerRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const paths: string[] = [];

    for (let i = 0; i < steps.length - 1; i++) {
      const elA = cardRefs.current[i];
      const elB = cardRefs.current[i + 1];
      if (!elA || !elB) continue;

      const rectA = elA.getBoundingClientRect();
      const rectB = elB.getBoundingClientRect();
      const isLeftToRight = i % 2 === 0;

      // Padding between arrow endpoints and card boundaries
      const PAD_START = 8;
      const PAD_END = 10;

      // Start on Card A's side border (about 70% down its height) with padding
      const startX = isLeftToRight
        ? rectA.right - containerRect.left + PAD_START
        : rectA.left - containerRect.left - PAD_START;
      const startY = rectA.top + rectA.height * 0.7 - containerRect.top;

      // End on the exact horizontal center of Card B, stopping with padding above its top border
      const endX = rectB.left + rectB.width / 2 - containerRect.left;
      const endY = rectB.top - containerRect.top - PAD_END;

      paths.push(generateWobblyPath(startX, startY, endX, endY, isLeftToRight));
    }

    setMobileConnectors(paths);
  }, [steps.length]);

  React.useEffect(() => {
    updateMobileConnectors();
    const rafId = requestAnimationFrame(updateMobileConnectors);

    const container = mobileContainerRef.current;
    if (!container) return () => cancelAnimationFrame(rafId);

    const resizeObserver = new ResizeObserver(() => {
      updateMobileConnectors();
    });

    resizeObserver.observe(container);
    cardRefs.current.forEach((el) => {
      if (el) resizeObserver.observe(el);
    });
    window.addEventListener("resize", updateMobileConnectors);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateMobileConnectors);
    };
  }, [updateMobileConnectors]);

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

      {/* DESKTOP / TABLET (Space Available: 3 steps on one line, 2 steps centered below) */}
      <div className="hidden md:flex flex-col gap-10 lg:gap-14 max-w-5xl mx-auto w-full relative">
        {/* Row 1: Steps 01, 02, 03 */}
        <div className="grid grid-cols-3 gap-8 lg:gap-12 relative items-stretch">
          {/* Step 01 */}
          <div className="relative">
            <StepCard step={steps[0]} />
            {/* Wobbly line pointing from Step 01 to Step 02 */}
            <div
              aria-hidden="true"
              className="absolute left-full top-1/2 -translate-y-1/2 w-8 lg:w-12 h-6 pointer-events-none z-10 text-primary/60"
            >
              <svg
                className="w-full h-full overflow-visible"
                viewBox="0 0 48 24"
                fill="none"
              >
                <defs>
                  <marker
                    id="desktop-wobble-arrow-1"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 0 1.5 L 7 5 L 0 8.5 z" fill="currentColor" />
                  </marker>
                </defs>
                <path
                  d="M 6 12 C 14 6, 20 18, 28 6 C 33 2, 36 12, 38 12 L 42 12"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  markerEnd="url(#desktop-wobble-arrow-1)"
                />
              </svg>
            </div>
          </div>

          {/* Step 02 */}
          <div className="relative">
            <StepCard step={steps[1]} />
            {/* Wobbly line pointing from Step 02 to Step 03 */}
            <div
              aria-hidden="true"
              className="absolute left-full top-1/2 -translate-y-1/2 w-8 lg:w-12 h-6 pointer-events-none z-10 text-primary/60"
            >
              <svg
                className="w-full h-full overflow-visible"
                viewBox="0 0 48 24"
                fill="none"
              >
                <defs>
                  <marker
                    id="desktop-wobble-arrow-2"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 0 1.5 L 7 5 L 0 8.5 z" fill="currentColor" />
                  </marker>
                </defs>
                <path
                  d="M 6 12 C 14 6, 20 18, 28 6 C 33 2, 36 12, 38 12 L 42 12"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  markerEnd="url(#desktop-wobble-arrow-2)"
                />
              </svg>
            </div>
          </div>

          {/* Step 03 */}
          <div className="relative">
            <StepCard step={steps[2]} />
          </div>
        </div>

        {/* Transition from Row 1 (Step 03) to Row 2 (Step 04): Curved Wobbly Connector */}
        <div
          aria-hidden="true"
          className="w-full h-10 lg:h-12 relative pointer-events-none text-primary/60 -my-3 lg:-my-4"
        >
          <svg
            className="w-full h-full overflow-visible"
            viewBox="0 0 500 48"
            fill="none"
            preserveAspectRatio="none"
          >
            <defs>
              <marker
                id="desktop-wobble-arrow-row-transition"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 0 1.5 L 7 5 L 0 8.5 z" fill="currentColor" />
              </marker>
            </defs>
            {/* From bottom of Col 3 (Step 03) with top padding curving down and left into top of Step 04 with bottom padding */}
            <path
              d="M 415 6 C 415 22, 330 10, 260 28 C 210 36, 185 26, 185 32 L 185 38"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="4 3"
              markerEnd="url(#desktop-wobble-arrow-row-transition)"
            />
          </svg>
        </div>

        {/* Row 2: Steps 04, 05 (Centered 2-card row matching card widths) */}
        <div className="grid grid-cols-2 max-w-2xl mx-auto w-full gap-8 lg:gap-12 relative items-stretch">
          {/* Step 04 */}
          <div className="relative">
            <StepCard step={steps[3]} />
            {/* Wobbly line pointing from Step 04 to Step 05 */}
            <div
              aria-hidden="true"
              className="absolute left-full top-1/2 -translate-y-1/2 w-8 lg:w-12 h-6 pointer-events-none z-10 text-primary/60"
            >
              <svg
                className="w-full h-full overflow-visible"
                viewBox="0 0 48 24"
                fill="none"
              >
                <defs>
                  <marker
                    id="desktop-wobble-arrow-3"
                    viewBox="0 0 10 10"
                    refX="7"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 0 1.5 L 7 5 L 0 8.5 z" fill="currentColor" />
                  </marker>
                </defs>
                <path
                  d="M 6 12 C 14 6, 20 18, 28 6 C 33 2, 36 12, 38 12 L 42 12"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  markerEnd="url(#desktop-wobble-arrow-3)"
                />
              </svg>
            </div>
          </div>

          {/* Step 05 */}
          <div className="relative">
            <StepCard step={steps[4]} />
          </div>
        </div>
      </div>

      {/* MOBILE (Constrained Space: 1 step per line, alternating left/right with exact card-to-center wobbly connectors) */}
      <div ref={mobileContainerRef} className="md:hidden flex flex-col relative">
        {/* Full-container SVG overlay for exact card-to-center connections */}
        <svg
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-10 text-primary/60 overflow-visible"
        >
          <defs>
            {steps.map((_, index) => (
              <marker
                key={index}
                id={`mobile-measured-arrow-${index}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 0 1.5 L 7 5 L 0 8.5 z" fill="currentColor" />
              </marker>
            ))}
          </defs>
          {mobileConnectors.map((d, index) => (
            <path
              key={index}
              d={d}
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="4 3"
              fill="none"
              markerEnd={`url(#mobile-measured-arrow-${index})`}
            />
          ))}
        </svg>

        {steps.map((step, index) => {
          const hasNext = index < steps.length - 1;
          const isLeftOnMobile = index % 2 === 0;

          return (
            <div
              key={step.num}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              className={cn(
                "relative w-[68%] sm:w-[58%] max-w-[245px]",
                isLeftOnMobile ? "self-start" : "self-end",
                hasNext ? "mb-16" : ""
              )}
            >
              <StepCard step={step} />
            </div>
          );
        })}
      </div>
    </section>
  );
}
