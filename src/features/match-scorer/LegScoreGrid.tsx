'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { ThrowRow } from '@/app/match/actions';
import type { PlayerRow } from '@/types/rows';

export interface LegScoreGridProps {
  player: PlayerRow | null;
  opponent?: PlayerRow | null;
  legsWon: number;
  isActive: boolean;
  throws: ThrowRow[];
  currentLeg: number;
  selectedLeg: number;
  onSelectLeg: (leg: number) => void;
  startingScore: number;
  inputScore?: string;
  previewCalculation?: {
    isBust: boolean;
    isWinningCheckout: boolean;
    scoreAfter: number;
  } | null;
  className?: string;
}

export function LegScoreGrid({
  player,
  legsWon,
  isActive,
  throws,
  currentLeg,
  selectedLeg,
  onSelectLeg,
  startingScore,
  inputScore,
  previewCalculation,
  className = '',
}: LegScoreGridProps) {
  const t = useTranslations('MatchScorer');
  const scrollEndRef = useRef<HTMLDivElement>(null);

  // Chronologically sorted throws for this player in the selected leg
  const playerLegThrows = useMemo(() => {
    if (!player) return [];
    return throws
      .filter((th) => th.leg_number === selectedLeg && th.player_id === player.id)
      .slice()
      .sort((a, b) => {
        if (a.round_number !== b.round_number) {
          return a.round_number - b.round_number;
        }
        const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
        return aTime - bTime;
      });
  }, [throws, selectedLeg, player]);

  const isCurrentLeg = selectedLeg === currentLeg;
  const lastRemaining =
    playerLegThrows.length > 0
      ? playerLegThrows[playerLegThrows.length - 1].score_after
      : startingScore;

  // Darts thrown and average in this leg
  const legDartsCount = playerLegThrows.length * 3;
  const legPointsSum = playerLegThrows.reduce(
    (sum, th) => sum + (th.points_scored || 0),
    0
  );
  const legAvg =
    playerLegThrows.length > 0 ? legPointsSum / playerLegThrows.length : 0;

  // Auto-scroll when new throws are recorded or user types
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [playerLegThrows.length, inputScore, isActive, selectedLeg]);

  return (
    <div
      className={`h-full min-h-0 flex flex-col rounded-2xl border transition-colors bg-card/20 backdrop-blur-[2px] p-2.5 sm:p-3 overflow-hidden select-none ${
        isActive && isCurrentLeg
          ? 'border-primary/40 shadow-xs'
          : 'border-border/40'
      } ${className}`}
    >
      {/* 1. Header: Player Name + Legs Won + Live status indicator */}
      <div className="flex items-center justify-between pb-2 border-b border-border/30 shrink-0 gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isActive && isCurrentLeg ? (
            <span
              className="size-1.5 rounded-full bg-primary shrink-0 motion-safe:animate-pulse"
              aria-hidden="true"
            />
          ) : (
            <span
              className="size-1.5 rounded-full bg-muted-foreground/30 shrink-0"
              aria-hidden="true"
            />
          )}
          <span className="font-semibold text-xs text-foreground truncate max-w-[120px]">
            {player?.nickname || 'Player'}
          </span>
        </div>

        <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-muted/20 text-muted-foreground border border-border/30 shrink-0">
          {t('legsWon', { count: legsWon })}
        </span>
      </div>

      {/* 2. Leg Selector Strip (if match has progressed beyond Leg 1) */}
      {currentLeg > 1 && (
        <div className="flex items-center gap-1 py-1.5 border-b border-border/20 overflow-x-auto stylized-scrollbar shrink-0">
          {Array.from({ length: currentLeg }, (_, i) => i + 1).map((legNum) => {
            const isSelected = selectedLeg === legNum;
            const isLive = legNum === currentLeg;
            return (
              <button
                key={legNum}
                type="button"
                onClick={() => onSelectLeg(legNum)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold transition-all shrink-0 ${
                  isSelected
                    ? 'bg-primary/20 text-primary border border-primary/30 shadow-2xs'
                    : 'bg-muted/10 text-muted-foreground/60 hover:text-foreground hover:bg-muted/25 border border-transparent'
                }`}
              >
                {t('leg', { current: legNum })}
                {isLive && <span className="ml-1 text-[8px] text-primary">•</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Column Headers matching Nakka n01 */}
      <div className="grid grid-cols-[40px_1fr_1fr] text-[10px] uppercase font-mono font-semibold text-muted-foreground/50 py-1.5 border-b border-border/30 shrink-0">
        <span className="text-center">{t('dartsShort')}</span>
        <span className="text-center">{t('scored')}</span>
        <span className="text-right pr-2">{t('toGo')}</span>
      </div>

      {/* 4. Scrollable Leg Rows */}
      <div className="flex-1 overflow-y-auto stylized-scrollbar py-1 space-y-0.5 divide-y divide-border/10 min-h-0 text-xs font-mono">
        {/* Row 0: Starting Score */}
        <div className="grid grid-cols-[40px_1fr_1fr] items-center py-1 text-muted-foreground/40">
          <span className="text-center text-[10px]">-</span>
          <span className="text-center text-[10px]">-</span>
          <span className="text-right pr-2 font-medium text-foreground/70">
            {startingScore}
          </span>
        </div>

        {/* Throws Rows */}
        {playerLegThrows.map((th, idx) => {
          const dartsThrown = (idx + 1) * 3;
          const isTon = th.points_scored >= 100;
          const isHighTon = th.points_scored >= 140;
          const isMax = th.points_scored === 180;
          const isFinished = th.score_after === 0;

          return (
            <div
              key={th.id || idx}
              className={`grid grid-cols-[40px_1fr_1fr] items-center py-1 transition-colors ${
                isFinished ? 'bg-primary/5 rounded-md' : ''
              }`}
            >
              {/* Darts count (center column in Nakka n01) */}
              <span className="text-center text-[11px] text-muted-foreground/50">
                {dartsThrown}
              </span>

              {/* Scored Column (with Nakka n01 oval ring for tons) */}
              <div className="text-center flex items-center justify-center">
                {th.is_bust ? (
                  <span className="text-[10px] font-bold text-destructive px-1 py-0.5 rounded bg-destructive/10 border border-destructive/20">
                    BUST
                  </span>
                ) : isMax ? (
                  <span className="px-1.5 py-0.2 rounded-full border border-amber-400/60 bg-amber-400/15 text-amber-300 font-bold text-[11px]">
                    180
                  </span>
                ) : isHighTon ? (
                  <span className="px-1.5 py-0.2 rounded-full border border-foreground/50 text-foreground font-bold text-[11px]">
                    {th.points_scored}
                  </span>
                ) : isTon ? (
                  <span className="px-1.5 py-0.2 rounded-full border border-foreground/30 text-foreground/90 font-semibold text-[11px]">
                    {th.points_scored}
                  </span>
                ) : (
                  <span className="text-foreground/80 font-medium">
                    {th.points_scored}
                  </span>
                )}
              </div>

              {/* To Go Column */}
              <span
                className={`text-right pr-2 font-medium ${
                  isFinished
                    ? 'text-primary font-bold'
                    : 'text-muted-foreground/80'
                }`}
              >
                {th.score_after}
              </span>
            </div>
          );
        })}

        {/* Active Throw Indicator (Nakka n01 soft highlight cell) */}
        {isCurrentLeg && isActive && (
          <div className="grid grid-cols-[40px_1fr_1fr] items-center py-1 rounded-md bg-primary/5 border border-primary/20">
            <span className="text-center text-[11px] text-primary/80 font-bold">
              {(playerLegThrows.length + 1) * 3}
            </span>

            <div className="text-center flex items-center justify-center">
              {inputScore && inputScore !== '' ? (
                previewCalculation?.isBust ? (
                  <span className="text-[10px] font-bold text-destructive px-1 py-0.5 rounded bg-destructive/10 border border-destructive/20">
                    BUST
                  </span>
                ) : (
                  <span className="font-bold text-primary text-xs sm:text-sm">
                    {inputScore}
                  </span>
                )
              ) : (
                /* Subtle Nakka n01-style active turn highlight */
                <span
                  className="w-8 h-4 rounded bg-amber-400/20 border border-amber-400/40 inline-flex items-center justify-center motion-safe:animate-pulse"
                  aria-label="Active turn"
                >
                  <span className="size-1 rounded-full bg-amber-400/80" />
                </span>
              )}
            </div>

            <span className="text-right pr-2 font-medium">
              {previewCalculation ? (
                previewCalculation.isBust ? (
                  <span className="text-muted-foreground/60">{lastRemaining}</span>
                ) : previewCalculation.isWinningCheckout ? (
                  <span className="text-primary font-bold">0</span>
                ) : (
                  <span className="text-foreground font-semibold">
                    {previewCalculation.scoreAfter}
                  </span>
                )
              ) : (
                <span className="text-muted-foreground/30">···</span>
              )}
            </span>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* 5. Minimal, Muted Footer: Leg Darts & Leg Average */}
      <div className="flex items-center justify-between pt-1.5 border-t border-border/30 text-[10px] font-mono text-muted-foreground/50 shrink-0">
        <span>
          {t('dartsShort')}: <strong className="font-medium text-muted-foreground/80">{legDartsCount}</strong>
        </span>
        <span>
          {t('avgShort')}: <strong className="font-medium text-muted-foreground/80">{legAvg.toFixed(1)}</strong>
        </span>
      </div>
    </div>
  );
}
