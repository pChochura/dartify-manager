'use client';

import React from 'react';
import { Badge } from '@/components/ui/badge';

interface ScorerSkeletonScreenProps {
  boardNumber?: number | null;
  tournamentName?: string | null;
}

/**
 * Instant loading skeleton displayed on SSR and initial frame hydration.
 * Replaces double-storage hacks by cleanly holding the screen for a split second
 * while client-authoritative state (session, intent confirmation, device authorization)
 * rehydrates smoothly with zero visual layout shift or popups.
 */
export function ScorerSkeletonScreen({
  boardNumber,
  tournamentName,
}: ScorerSkeletonScreenProps) {
  return (
    <div
      className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none font-sans relative z-10 overflow-hidden"
      role="status"
      aria-busy="true"
      aria-label="Loading scorer"
    >
      {/* 1. Top Bar */}
      <header className="w-full border-b border-border/40 bg-background/80 backdrop-blur-md pt-safe">
        <div className="w-full max-w-6xl mx-auto h-14 sm:h-16 flex items-center justify-between px-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {boardNumber != null ? (
              <Badge
                variant="outline"
                className="font-mono text-xs sm:text-sm font-black px-2.5 sm:px-3 py-1 bg-primary/10 border-primary/25 text-primary shrink-0"
              >
                #{boardNumber}
              </Badge>
            ) : (
              <div className="h-7 w-12 rounded-lg bg-muted/30 animate-pulse shrink-0" />
            )}

            <div className="flex flex-col gap-1 min-w-0">
              {tournamentName ? (
                <span className="font-bold text-sm text-foreground truncate max-w-[200px] sm:max-w-xs">
                  {tournamentName}
                </span>
              ) : (
                <div className="h-4 w-32 bg-muted/25 rounded animate-pulse" />
              )}
              <div className="h-3 w-20 bg-muted/15 rounded animate-pulse" />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="size-9 rounded-xl border border-border/50 bg-card/30 animate-pulse" />
            <div className="size-9 rounded-xl border border-border/50 bg-card/30 animate-pulse" />
          </div>
        </div>
      </header>

      {/* 2. Top Station Next Match Strip */}
      <div className="h-8 min-h-[2rem] max-h-8 shrink-0 w-full border-b border-border/40 bg-card/40 backdrop-blur-xs px-3 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <div className="size-3 rounded-full bg-muted/30 animate-pulse" />
          <div className="h-3 w-16 bg-muted/20 rounded animate-pulse" />
        </div>
        <div className="h-3 w-36 sm:w-48 bg-muted/20 rounded animate-pulse mx-auto" />
        <div className="h-5 w-14 rounded-lg bg-muted/25 animate-pulse shrink-0" />
      </div>

      {/* 3. Main Scorer Area */}
      <main className="flex-1 w-full max-w-4xl mx-auto flex flex-col justify-between p-3.5 sm:p-6 gap-4">
        {/* Scoreboard Hero Card */}
        <div className="w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/30 backdrop-blur-[2px] overflow-hidden shadow-xs">
          {/* Format Strip */}
          <div className="px-4 py-2 bg-muted/15 border-b border-border/40 flex items-center justify-between">
            <div className="h-3.5 w-24 bg-muted/25 rounded animate-pulse" />
            <div className="h-3.5 w-16 bg-muted/20 rounded animate-pulse" />
          </div>

          {/* Two Player Columns */}
          <div className="grid grid-cols-2 divide-x divide-border/40 p-4 sm:p-8">
            {/* Player 1 Column */}
            <div className="flex flex-col items-center gap-2 text-center pr-2 sm:pr-6">
              <div className="h-5 sm:h-6 w-24 sm:w-32 bg-muted/30 rounded-lg animate-pulse" />
              <div className="h-14 sm:h-20 w-28 sm:w-40 bg-muted/25 rounded-2xl my-1 animate-pulse" />
              <div className="h-3.5 w-16 bg-muted/15 rounded animate-pulse" />
            </div>

            {/* Player 2 Column */}
            <div className="flex flex-col items-center gap-2 text-center pl-2 sm:pl-6">
              <div className="h-5 sm:h-6 w-24 sm:w-32 bg-muted/30 rounded-lg animate-pulse" />
              <div className="h-14 sm:h-20 w-28 sm:w-40 bg-muted/25 rounded-2xl my-1 animate-pulse" />
              <div className="h-3.5 w-16 bg-muted/15 rounded animate-pulse" />
            </div>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 w-full">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-border/40 bg-card/20 p-2.5 sm:p-3 flex flex-col items-center gap-1.5"
            >
              <div className="h-2.5 w-14 bg-muted/20 rounded animate-pulse" />
              <div className="h-4 sm:h-5 w-10 sm:w-12 bg-muted/30 rounded animate-pulse" />
            </div>
          ))}
        </div>

        {/* Keypad Skeleton Area */}
        <div className="w-full max-w-sm mx-auto flex flex-col gap-2 pt-2">
          <div className="h-11 sm:h-12 w-full rounded-xl bg-card/40 border border-border/50 animate-pulse" />
          <div className="grid grid-cols-3 gap-2 w-full">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="h-11 sm:h-12 rounded-xl bg-card/30 border border-border/40 animate-pulse"
              />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
