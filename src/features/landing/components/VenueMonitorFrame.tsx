"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface VenueMonitorFrameProps {
  children: React.ReactNode;
  className?: string;
}

export function VenueMonitorFrame({
  children,
  className,
}: VenueMonitorFrameProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [scrollYOffset, setScrollYOffset] = React.useState<number>(0);

  // Subtle GPU-accelerated scroll movement (slight parallax translation)
  React.useEffect(() => {
    // Respect user's motion preferences
    if (typeof window === "undefined") return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (!containerRef.current) {
            ticking = false;
            return;
          }
          const rect = containerRef.current.getBoundingClientRect();
          const windowHeight = window.innerHeight;
          // Calculate progress through viewport: -1 when above, 0 when centered, +1 when below
          const elementCenter = rect.top + rect.height / 2;
          const viewportCenter = windowHeight / 2;
          const distanceFromCenter = elementCenter - viewportCenter;
          const maxDistance = windowHeight / 2 + rect.height / 2;
          const progress = Math.max(-1, Math.min(1, distanceFromCenter / maxDistance));

          // Subtle movement: max 16px parallax shift
          setScrollYOffset(Math.round(progress * -16));
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn("w-full flex flex-col items-center", className)}
      style={{
        transform: `translate3d(0, ${scrollYOffset}px, 0)`,
        transition: "transform 0.15s cubic-bezier(0, 0, 0.2, 1)",
      }}
    >
      {/* Industrial Monitor Chassis */}
      <div className="relative w-full rounded-2xl sm:rounded-3xl border-2 sm:border-4 border-zinc-800 bg-zinc-950 p-2 sm:p-3 shadow-2xl shadow-black ring-1 ring-white/10 overflow-hidden">
        {/* Monitor Top Bezel Bar */}
        <div className="flex items-center justify-between px-3 py-1.5 text-zinc-500 border-b border-zinc-800/80 mb-2 select-none">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-mono tracking-wider uppercase font-semibold text-zinc-300">
              Terminal 01 • Live Oche
            </span>
          </div>

          {/* Centered Camera / Ambient Light Sensor Dot */}
          <div className="flex items-center gap-1">
            <span className="size-2 rounded-full bg-zinc-800 ring-1 ring-zinc-700/60 inline-block" />
            <span className="size-1 rounded-full bg-zinc-900 inline-block" />
          </div>

          <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-400">
            <span className="hidden sm:inline">1080p • 60Hz</span>
            <span className="text-zinc-500">ID: OCHE-STATION-01</span>
          </div>
        </div>

        {/* Screen Bezel Inset Housing Children */}
        <div className="rounded-xl overflow-hidden border border-zinc-800/80 bg-zinc-950">
          {children}
        </div>
      </div>

      {/* Monitor Pedestal Stand Neck & Foot */}
      <div className="w-40 sm:w-56 h-3 sm:h-4 bg-gradient-to-b from-zinc-800 to-zinc-900 border-x border-b border-zinc-700/50 rounded-b-xl shadow-lg -mt-px pointer-events-none select-none" />
      <div className="w-56 sm:w-72 h-1.5 bg-zinc-800/60 rounded-full blur-[1px] shadow-sm pointer-events-none select-none mt-1" />
    </div>
  );
}
