'use client';

import React from 'react';
import { Target } from '@/components/icons';

interface ScorerSkeletonScreenProps {
  boardNumber?: number | null;
  tournamentName?: string | null;
  matchTitle?: string | null;
}

/**
 * Instant responsive loading skeleton for scorer surfaces.
 * Automatically adapts between mobile touch keypad layout (< md) and
 * desktop chalkboard table layout (>= md) to eliminate layout shift during hydration.
 */
export function ScorerSkeletonScreen({
  boardNumber,
  tournamentName,
  matchTitle,
}: ScorerSkeletonScreenProps) {
  return (
    <div
      className="fixed inset-0 h-[100dvh] max-h-[100dvh] w-full bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-hidden overscroll-none font-sans z-10 pl-safe pr-safe [&_*]:shadow-none"
      role="status"
      aria-busy="true"
      aria-label="Loading scorer"
    >
      {/* 1. Standardized Scorer Header (Parity with ScorerHeader.tsx) */}
      <header className="h-11 sm:h-14 border-b border-border/60 bg-background/75 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 shrink-0 select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          {boardNumber != null ? (
            <div className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs sm:text-sm font-black font-mono shrink-0 flex items-center gap-1.5">
              <Target className="size-3.5" />
              <span>#{boardNumber}</span>
            </div>
          ) : (
            <div className="h-8 sm:h-9 w-12 sm:w-14 rounded-xl bg-primary/10 border border-primary/25 animate-pulse shrink-0" />
          )}

          <div className="flex items-baseline gap-2 min-w-0">
            {matchTitle ? (
              <h1 className="font-extrabold text-sm sm:text-base tracking-tight text-foreground truncate">
                {matchTitle}
              </h1>
            ) : (
              <div className="h-4 sm:h-5 w-24 sm:w-36 bg-muted/30 rounded animate-pulse" />
            )}
            <span className="text-muted-foreground/40 text-xs hidden sm:inline">•</span>
            {tournamentName ? (
              <span className="text-xs text-muted-foreground truncate max-w-[160px] sm:max-w-xs hidden sm:inline">
                {tournamentName}
              </span>
            ) : (
              <div className="h-3.5 w-24 bg-muted/20 rounded animate-pulse hidden sm:inline" />
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="size-8 sm:size-9 rounded-xl border border-border/50 bg-card/30 animate-pulse" />
          <div className="size-8 sm:size-9 rounded-xl border border-border/50 bg-card/30 animate-pulse" />
        </div>
      </header>

      {/* 2. Mobile Viewport Layout (< md / < 768px): Top Scoreboard + Fullscreen Touch Keypad */}
      <div className="flex flex-col md:hidden flex-1 min-h-0 justify-between overflow-hidden">
        {/* Mobile Top Scoreboard */}
        <div className="w-full grid grid-cols-2 border-b border-border/60 select-none shrink-0 bg-background/80 backdrop-blur-md">
          {/* Player 1 Card (Active thrower style) */}
          <div className="p-2 sm:p-4 border-r border-border/60 border-b-2 border-b-primary bg-card shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="size-2 sm:size-2.5 rounded-full bg-red-500 shrink-0 inline-block animate-pulse" />
                <div className="h-3.5 sm:h-4 w-20 sm:w-28 bg-muted/35 rounded animate-pulse" />
              </div>
              <div className="flex items-center gap-1">
                <span className="size-1.5 sm:size-2 rounded-full bg-primary/40 animate-pulse" />
                <span className="size-1.5 sm:size-2 rounded-full bg-muted/30" />
                <span className="size-1.5 sm:size-2 rounded-full bg-muted/30" />
              </div>
            </div>

            <div className="py-0.5 sm:py-1 text-center">
              <div className="h-9 sm:h-12 w-20 sm:w-28 mx-auto bg-muted/30 rounded-xl my-1 animate-pulse" />
            </div>

            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono pt-0.5 sm:pt-1">
              <div className="h-2.5 w-14 bg-muted/20 rounded animate-pulse" />
              <div className="h-2.5 w-12 bg-muted/20 rounded animate-pulse" />
            </div>
          </div>

          {/* Player 2 Card */}
          <div className="p-2 sm:p-4 border-b-2 border-b-transparent opacity-75 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="h-3.5 sm:h-4 w-20 sm:w-28 bg-muted/25 rounded animate-pulse" />
              </div>
              <div className="flex items-center gap-1">
                <span className="size-1.5 sm:size-2 rounded-full bg-muted/30" />
                <span className="size-1.5 sm:size-2 rounded-full bg-muted/30" />
                <span className="size-1.5 sm:size-2 rounded-full bg-muted/30" />
              </div>
            </div>

            <div className="py-0.5 sm:py-1 text-center">
              <div className="h-9 sm:h-12 w-20 sm:w-28 mx-auto bg-muted/20 rounded-xl my-1 animate-pulse" />
            </div>

            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono pt-0.5 sm:pt-1">
              <div className="h-2.5 w-14 bg-muted/20 rounded animate-pulse" />
              <div className="h-2.5 w-12 bg-muted/20 rounded animate-pulse" />
            </div>
          </div>
        </div>

        {/* Mobile Keypad Section */}
        <div className="flex-1 min-h-0 flex flex-col justify-between p-1.5 sm:p-3 select-none w-full gap-1 sm:gap-2 overflow-hidden">
          {/* Input Display Bar */}
          <div className="h-11 sm:h-16 px-3 sm:px-5 rounded-md border-2 border-border/80 bg-card backdrop-blur-md flex items-center justify-between font-mono shrink-0 w-full shadow-sm">
            <div className="h-4 w-20 bg-muted/25 rounded animate-pulse" />
            <div className="h-5 sm:h-7 w-16 bg-muted/20 rounded animate-pulse" />
          </div>

          {/* Quick Modifier Strip & Presets (5x2 Grid) */}
          <div className="grid grid-cols-5 gap-1 sm:gap-2 shrink-0 w-full">
            {/* Row 1: =, +, T, D, BULL */}
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={`mod-${i}`}
                className="h-8 sm:h-11 w-full rounded-md border border-border/70 bg-card/60 animate-pulse flex items-center justify-center shadow-xs"
              />
            ))}
            {/* Row 2: Presets (26, 60, 100, 140, 180) */}
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={`pre-${i}`}
                className="h-8 sm:h-11 w-full rounded-md border border-border/70 bg-card/60 animate-pulse flex items-center justify-center shadow-xs"
              />
            ))}
          </div>

          {/* 3x4 Tactile Keypad */}
          <div className="grid grid-cols-3 grid-rows-4 gap-1 sm:gap-2 flex-1 min-h-0 w-full">
            {Array.from({ length: 9 }).map((_, i) => (
              <div
                key={`num-${i}`}
                className="h-full w-full min-h-0 rounded-lg sm:rounded-xl bg-card border border-border/80 animate-pulse"
              />
            ))}
            {/* BUST button */}
            <div className="h-full w-full min-h-0 rounded-lg sm:rounded-xl bg-destructive/10 border border-destructive/20 animate-pulse" />
            {/* 0 */}
            <div className="h-full w-full min-h-0 rounded-lg sm:rounded-xl bg-card border border-border/80 animate-pulse" />
            {/* Backspace */}
            <div className="h-full w-full min-h-0 rounded-lg sm:rounded-xl bg-card border border-border/80 animate-pulse" />
          </div>

          {/* Bottom Action Row: Undo & Submit */}
          <div className="grid grid-cols-3 gap-1 sm:gap-2 shrink-0 w-full h-10 sm:h-12">
            <div className="col-span-1 rounded-lg sm:rounded-xl border border-border/80 bg-card/80 animate-pulse" />
            <div className="col-span-2 rounded-lg sm:rounded-xl bg-primary-solid/35 border border-primary/20 animate-pulse" />
          </div>
        </div>
      </div>

      {/* 3. Desktop Viewport Layout (>= md / >= 768px): Chalkboard History Table + Bottom Scoreboard */}
      <div className="hidden md:flex flex-col flex-1 min-h-0 justify-between overflow-hidden bg-background">
        {/* Table Header */}
        <div className="h-12 border-b border-border/40 grid grid-cols-2 divide-x divide-border/40 px-6 items-center shrink-0 bg-muted/10">
          <div className="flex items-center justify-between pr-4">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-red-500 shrink-0 inline-block animate-pulse" />
              <div className="h-5 w-32 bg-muted/30 rounded animate-pulse" />
            </div>
            <div className="h-6 w-20 bg-muted/20 rounded-md animate-pulse" />
          </div>
          <div className="flex items-center justify-between pl-4">
            <div className="h-5 w-32 bg-muted/25 rounded animate-pulse" />
            <div className="h-6 w-20 bg-muted/20 rounded-md animate-pulse" />
          </div>
        </div>

        {/* Turns History Skeleton Rows */}
        <div className="flex-1 min-h-0 flex flex-col justify-around py-3 px-6 divide-y divide-border/20 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="grid grid-cols-2 divide-x divide-border/40 py-2 items-center">
              {/* Left side (Player 1) */}
              <div className="flex items-center justify-between pr-6 font-mono">
                <span className="h-3.5 w-6 bg-muted/15 rounded animate-pulse" />
                <div className="h-4 w-12 bg-muted/20 rounded animate-pulse" />
                <div className="h-5 w-16 bg-muted/25 rounded animate-pulse" />
              </div>
              {/* Right side (Player 2) */}
              <div className="flex items-center justify-between pl-6 font-mono">
                <span className="h-3.5 w-6 bg-muted/15 rounded animate-pulse" />
                <div className="h-4 w-12 bg-muted/20 rounded animate-pulse" />
                <div className="h-5 w-16 bg-muted/25 rounded animate-pulse" />
              </div>
            </div>
          ))}

          {/* Current Active Turn Input Row */}
          <div className="grid grid-cols-2 divide-x divide-border/40 py-2.5 items-center bg-card/20 rounded-xl px-2">
            <div className="flex items-center justify-between pr-4">
              <span className="h-4 w-6 bg-primary/20 rounded animate-pulse" />
              <div className="h-9 w-28 rounded-lg bg-card border-2 border-primary/40 animate-pulse" />
              <div className="h-5 w-16 bg-muted/25 rounded animate-pulse" />
            </div>
            <div className="flex items-center justify-between pl-4 opacity-50">
              <span className="h-4 w-6 bg-muted/15 rounded" />
              <div className="h-4 w-12 bg-muted/15 rounded" />
              <div className="h-5 w-16 bg-muted/20 rounded" />
            </div>
          </div>
        </div>

        {/* Desktop Chalkboard Bottom Scoreboard */}
        <footer className="w-full border-t border-border/60 grid grid-cols-2 shrink-0 select-none bg-background/70 backdrop-blur-md">
          {/* Player 1 Half (Active thrower) */}
          <div className="p-4 lg:p-6 border-r border-border/40 border-t-2 border-t-primary bg-card shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="size-3.5 lg:size-4 rounded-full bg-red-500 shrink-0 inline-block animate-pulse" />
                <div className="h-7 sm:h-8 lg:h-9 w-40 sm:w-56 bg-muted/35 rounded-lg animate-pulse" />
              </div>
              <div className="h-9 w-9 rounded-lg bg-muted/30 animate-pulse" />
            </div>

            <div className="py-2 text-center flex items-center justify-center">
              <div className="h-16 lg:h-20 w-44 lg:w-56 bg-muted/30 rounded-2xl animate-pulse" />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border/30">
              <div className="h-4 w-28 bg-muted/20 rounded animate-pulse" />
              <div className="flex items-center gap-4">
                <div className="h-4 w-16 bg-muted/20 rounded animate-pulse" />
                <div className="h-4 w-14 bg-muted/20 rounded animate-pulse" />
              </div>
            </div>
          </div>

          {/* Player 2 Half */}
          <div className="p-4 lg:p-6 border-t-2 border-t-transparent opacity-80 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-7 sm:h-8 lg:h-9 w-40 sm:w-56 bg-muted/25 rounded-lg animate-pulse" />
              </div>
              <div className="h-9 w-9 rounded-lg bg-muted/25 animate-pulse" />
            </div>

            <div className="py-2 text-center flex items-center justify-center">
              <div className="h-16 lg:h-20 w-44 lg:w-56 bg-muted/20 rounded-2xl animate-pulse" />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border/30">
              <div className="h-4 w-28 bg-muted/20 rounded animate-pulse" />
              <div className="flex items-center gap-4">
                <div className="h-4 w-16 bg-muted/20 rounded animate-pulse" />
                <div className="h-4 w-14 bg-muted/20 rounded animate-pulse" />
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
