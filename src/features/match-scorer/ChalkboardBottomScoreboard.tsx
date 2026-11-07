'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import type { PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';
import type { PlayerLiveStats } from '@/domain/match/stats';

interface ChalkboardBottomScoreboardProps {
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  p1Score: number;
  p2Score: number;
  p1LegsWon: number;
  p2LegsWon: number;
  isP1Active: boolean;
  p1Checkout: string | null;
  p2Checkout: string | null;
  p1Stats?: PlayerLiveStats;
  p2Stats?: PlayerLiveStats;
  canChangeStarter?: boolean;
  onSelectStarter?: (playerId: string) => void;
  startsLegP1?: boolean;
  startsLegP2?: boolean;
  isDoubles?: boolean;
  p1ActiveThrower?: string;
  p2ActiveThrower?: string;
  p1NextThrower?: string;
  p2NextThrower?: string;
}

export function ChalkboardBottomScoreboard({
  player1,
  player2,
  p1Score,
  p2Score,
  p1LegsWon,
  p2LegsWon,
  isP1Active,
  p1Checkout,
  p2Checkout,
  p1Stats,
  p2Stats,
  canChangeStarter = false,
  onSelectStarter,
  startsLegP1 = false,
  startsLegP2 = false,
  isDoubles = false,
  p1ActiveThrower,
  p2ActiveThrower,
  p1NextThrower,
  p2NextThrower,
}: ChalkboardBottomScoreboardProps) {
  const t = useTranslations('MatchScorer');
  return (
    <footer className="w-full border-t border-border/60 grid grid-cols-2 shrink-0 select-none bg-background/70 backdrop-blur-md">
      {/* Player 1 Half */}
      <div
        onClick={() => {
          if (canChangeStarter && !isP1Active) {
            onSelectStarter?.(player1?.id ?? 'p1');
          }
        }}
        className={cn(
          'p-3 sm:p-5 lg:p-6 border-r border-border/40 border-t-2 flex flex-col justify-between transition-colors relative overflow-hidden',
          isP1Active ? 'bg-card border-t-primary shadow-sm' : 'bg-transparent border-t-transparent',
          canChangeStarter && !isP1Active && 'cursor-pointer hover:bg-muted/15 active:scale-[0.99]'
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {isP1Active && (
              <span
                className="size-3.5 sm:size-4 lg:size-5 rounded-full bg-primary ring-2 ring-primary/40 shrink-0 inline-block animate-pulse"
                title="Current thrower"
              />
            )}
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black truncate transition-colors leading-tight tracking-tight',
                    isP1Active ? 'text-foreground' : 'text-foreground/90'
                  )}
                >
                  {player1?.nickname || 'Player 1'}
                </span>
                {startsLegP1 && (
                  <span className="text-[10px] sm:text-xs font-mono font-bold text-primary bg-primary/10 border border-primary/30 rounded-full px-2 py-0.5 whitespace-nowrap">
                    🎯 {t('startsLeg')}
                  </span>
                )}
              </div>
              {isDoubles && (
                <span className="text-xs sm:text-sm font-semibold truncate text-muted-foreground mt-0.5">
                  {isP1Active && p1ActiveThrower
                    ? t('activeThrower', { name: p1ActiveThrower })
                    : p1NextThrower
                    ? t('nextThrower', { name: p1NextThrower })
                    : null}
                </span>
              )}
            </div>
          </div>
          <span className="text-3xl sm:text-4xl lg:text-5xl font-mono font-black text-foreground shrink-0">
            {p1LegsWon}
          </span>
        </div>

        <div className="py-1 sm:py-2 text-center relative flex items-center justify-center">
          <div
            className={cn(
              'font-mono font-black leading-none tracking-tight text-7xl sm:text-8xl lg:text-9xl transition-all',
              isP1Active ? 'text-foreground' : 'text-foreground/85'
            )}
          >
            {p1Score}
          </div>
          {canChangeStarter && !isP1Active && (
            <div className="absolute bottom-0 translate-y-1/2 left-1/2 -translate-x-1/2 pointer-events-none z-10 whitespace-nowrap">
              <span className="text-xs uppercase font-mono font-bold tracking-wider text-primary border border-primary/40 rounded-full px-3 py-0.5 bg-background/90 backdrop-blur-xs shadow-xs">
                {t('tapToStart')}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 sm:pt-2">
          <div className="flex items-baseline gap-1.5 sm:gap-2 font-mono">
            <span className="text-xs sm:text-sm lg:text-base font-bold text-muted-foreground uppercase tracking-wider">
              {t('avgShort')}:
            </span>
            <span className="text-lg sm:text-xl lg:text-2xl font-black text-foreground tracking-tight">
              {p1Stats?.threeDartAvg.toFixed(1) ?? '0.0'}
            </span>
          </div>
          {p1Checkout && (
            <div className="flex items-center gap-2 font-mono px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-lg bg-card border border-border/80 shadow-xs">
              <span className="text-xs sm:text-sm text-muted-foreground uppercase font-bold tracking-wider">
                {t('checkout')}:
              </span>
              <span className="font-black text-primary text-base sm:text-lg lg:text-xl tracking-wide">
                {p1Checkout}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Player 2 Half */}
      <div
        onClick={() => {
          if (canChangeStarter && isP1Active) {
            onSelectStarter?.(player2?.id ?? 'p2');
          }
        }}
        className={cn(
          'p-3 sm:p-5 lg:p-6 border-t-2 flex flex-col justify-between transition-colors relative overflow-hidden',
          !isP1Active ? 'bg-card border-t-primary shadow-sm' : 'bg-transparent border-t-transparent',
          canChangeStarter && isP1Active && 'cursor-pointer hover:bg-muted/15 active:scale-[0.99]'
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-3xl sm:text-4xl lg:text-5xl font-mono font-black text-foreground shrink-0">
            {p2LegsWon}
          </span>
          <div className="flex items-center gap-3 min-w-0 justify-end">
            <div className="flex flex-col items-end min-w-0">
              <div className="flex items-center gap-2 justify-end">
                {startsLegP2 && (
                  <span className="text-[10px] sm:text-xs font-mono font-bold text-primary bg-primary/10 border border-primary/30 rounded-full px-2 py-0.5 whitespace-nowrap">
                    🎯 {t('startsLeg')}
                  </span>
                )}
                <span
                  className={cn(
                    'text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-right truncate transition-colors leading-tight tracking-tight',
                    !isP1Active ? 'text-foreground' : 'text-foreground/90'
                  )}
                >
                  {player2?.nickname || 'Player 2'}
                </span>
              </div>
              {isDoubles && (
                <span className="text-xs sm:text-sm font-semibold truncate text-muted-foreground mt-0.5 text-right">
                  {!isP1Active && p2ActiveThrower
                    ? t('activeThrower', { name: p2ActiveThrower })
                    : p2NextThrower
                    ? t('nextThrower', { name: p2NextThrower })
                    : null}
                </span>
              )}
            </div>
            {!isP1Active && (
              <span
                className="size-3.5 sm:size-4 lg:size-5 rounded-full bg-primary ring-2 ring-primary/40 shrink-0 inline-block animate-pulse"
                title="Current thrower"
              />
            )}
          </div>
        </div>

        <div className="py-1 sm:py-2 text-center relative flex items-center justify-center">
          <div
            className={cn(
              'font-mono font-black leading-none tracking-tight text-7xl sm:text-8xl lg:text-9xl transition-all',
              !isP1Active ? 'text-foreground' : 'text-foreground/85'
            )}
          >
            {p2Score}
          </div>
          {canChangeStarter && isP1Active && (
            <div className="absolute bottom-0 translate-y-1/2 left-1/2 -translate-x-1/2 pointer-events-none z-10 whitespace-nowrap">
              <span className="text-xs uppercase font-mono font-bold tracking-wider text-primary border border-primary/40 rounded-full px-3 py-0.5 bg-background/90 backdrop-blur-xs shadow-xs">
                {t('tapToStart')}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 sm:pt-2">
          {p2Checkout ? (
            <div className="flex items-center gap-2 font-mono px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-lg bg-card border border-border/80 shadow-xs">
              <span className="text-xs sm:text-sm text-muted-foreground uppercase font-bold tracking-wider">
                {t('checkout')}:
              </span>
              <span className="font-black text-primary text-base sm:text-lg lg:text-xl tracking-wide">
                {p2Checkout}
              </span>
            </div>
          ) : (
            <span />
          )}
          <div className="flex items-baseline gap-1.5 sm:gap-2 font-mono">
            <span className="text-xs sm:text-sm lg:text-base font-bold text-muted-foreground uppercase tracking-wider">
              {t('avgShort')}:
            </span>
            <span className="text-lg sm:text-xl lg:text-2xl font-black text-foreground tracking-tight">
              {p2Stats?.threeDartAvg.toFixed(1) ?? '0.0'}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
