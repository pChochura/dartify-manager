'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import type { PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';
import type { PlayerLiveStats } from '@/domain/match/stats';

interface MobileTopScoreboardProps {
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  p1Score: number;
  p2Score: number;
  p1LegsWon: number;
  p2LegsWon: number;
  legsToWin: number;
  isP1Active: boolean;
  p1Checkout: string | null;
  p2Checkout: string | null;
  p1Stats?: PlayerLiveStats;
  p2Stats?: PlayerLiveStats;
  canChangeStarter?: boolean;
  onSelectPlayer?: (playerSlot: 1 | 2) => void;
  startsLegP1?: boolean;
  startsLegP2?: boolean;
  isDoubles?: boolean;
  p1ActiveThrower?: string;
  p2ActiveThrower?: string;
  p1NextThrower?: string;
  p2NextThrower?: string;
}

export function MobileTopScoreboard({
  player1,
  player2,
  p1Score,
  p2Score,
  p1LegsWon,
  p2LegsWon,
  legsToWin,
  isP1Active,
  p1Checkout,
  p2Checkout,
  p1Stats,
  p2Stats,
  canChangeStarter = false,
  onSelectPlayer,
  startsLegP1 = false,
  startsLegP2 = false,
  isDoubles = false,
  p1ActiveThrower,
  p2ActiveThrower,
  p1NextThrower,
  p2NextThrower,
}: MobileTopScoreboardProps) {
  const t = useTranslations('MatchScorer');

  return (
    <div className="w-full grid grid-cols-2 border-b border-border/60 select-none shrink-0 bg-background/80 backdrop-blur-md">
      {/* Player 1 Card */}
      <div
        onClick={() => onSelectPlayer?.(1)}
        className={cn(
          'p-2 sm:p-4 border-r border-border/60 border-b-2 flex flex-col justify-between transition-colors relative cursor-pointer',
          isP1Active ? 'bg-card border-b-primary shadow-xs' : 'bg-transparent border-b-transparent opacity-75',
          canChangeStarter && !isP1Active && 'hover:bg-muted/15'
        )}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            {isP1Active && (
              <span
                className="size-2 sm:size-2.5 rounded-full bg-primary ring-2 ring-primary/40 shrink-0 inline-block animate-pulse"
                title="Current thrower"
              />
            )}
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={cn(
                    'text-xs sm:text-base font-bold truncate transition-colors',
                    isP1Active ? 'text-foreground font-black' : 'text-muted-foreground'
                  )}
                >
                  {player1?.nickname || 'Player 1'}
                </span>
                {startsLegP1 && (
                  <span className="text-[8px] sm:text-[9px] font-mono font-bold text-primary bg-primary/10 border border-primary/30 rounded-full px-1.5 py-0.2 whitespace-nowrap shrink-0">
                    🎯 {t('startsLeg')}
                  </span>
                )}
              </div>
              {isDoubles && (
                <span className="text-[10px] font-semibold truncate text-muted-foreground">
                  {isP1Active && p1ActiveThrower
                    ? t('activeThrower', { name: p1ActiveThrower })
                    : p1NextThrower
                    ? t('nextThrower', { name: p1NextThrower })
                    : null}
                </span>
              )}
            </div>
          </div>
          {canChangeStarter && !isP1Active && (
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-primary border border-primary/30 rounded-full px-1.5 py-0.2 shrink-0">
              {t('tapToStart')}
            </span>
          )}
        </div>

        <div className="py-0.5 sm:py-1 text-center">
          <span
            className={cn(
              'font-mono font-black text-3xl sm:text-5xl lg:text-6xl leading-none tracking-tight block transition-all',
              isP1Active ? 'text-foreground' : 'text-muted-foreground/50'
            )}
          >
            {p1Score}
          </span>
        </div>

        <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono text-muted-foreground pt-0.5 sm:pt-1">
          <span>{t('avgShort')}: {p1Stats?.threeDartAvg.toFixed(1) ?? '0.0'}</span>
          <span>{t('dartsShort')}: {p1Stats?.currentLegDarts ?? 0}</span>
        </div>

        <div className="flex items-center justify-between pt-0.5 sm:pt-1.5">
          {/* Leg dots */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {Array.from({ length: legsToWin }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'size-2 sm:size-2.5 rounded-full transition-all',
                  i < p1LegsWon ? 'bg-primary' : 'border border-border/60 bg-transparent'
                )}
              />
            ))}
          </div>

          {p1Checkout ? (
            <span className="text-[10px] sm:text-[11px] font-mono font-black text-foreground px-1 sm:px-1.5 py-0.5 rounded-md bg-card border border-border/80 shadow-xs flex items-center gap-1">
              <span className="text-[8px] sm:text-[9px] uppercase font-bold text-muted-foreground tracking-wider">{t('checkout')}:</span>
              <span>{p1Checkout}</span>
            </span>
          ) : (
            <span className="text-[10px] sm:text-[11px] font-mono text-muted-foreground/60">—</span>
          )}
        </div>
      </div>

      {/* Player 2 Card */}
      <div
        onClick={() => onSelectPlayer?.(2)}
        className={cn(
          'p-2 sm:p-4 border-b-2 flex flex-col justify-between transition-colors relative cursor-pointer',
          !isP1Active ? 'bg-card border-b-primary shadow-xs' : 'bg-transparent border-b-transparent opacity-75',
          canChangeStarter && isP1Active && 'hover:bg-muted/15'
        )}
      >
        <div className="flex items-center justify-between gap-1.5">
          {canChangeStarter && isP1Active ? (
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-primary border border-primary/30 rounded-full px-1.5 py-0.2 shrink-0">
              {t('tapToStart')}
            </span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1.5 min-w-0 justify-end">
            <div className="flex flex-col items-end min-w-0">
              <div className="flex items-center gap-1.5 min-w-0 justify-end">
                {startsLegP2 && (
                  <span className="text-[8px] sm:text-[9px] font-mono font-bold text-primary bg-primary/10 border border-primary/30 rounded-full px-1.5 py-0.2 whitespace-nowrap shrink-0">
                    🎯 {t('startsLeg')}
                  </span>
                )}
                <span
                  className={cn(
                    'text-xs sm:text-base font-bold text-right truncate transition-colors',
                    !isP1Active ? 'text-foreground font-black' : 'text-muted-foreground'
                  )}
                >
                  {player2?.nickname || 'Player 2'}
                </span>
              </div>
              {isDoubles && (
                <span className="text-[10px] font-semibold truncate text-muted-foreground text-right">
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
                className="size-2 sm:size-2.5 rounded-full bg-primary ring-2 ring-primary/40 shrink-0 inline-block animate-pulse"
                title="Current thrower"
              />
            )}
          </div>
        </div>

        <div className="py-0.5 sm:py-1 text-center">
          <span
            className={cn(
              'font-mono font-black text-3xl sm:text-5xl lg:text-6xl leading-none tracking-tight block transition-all',
              !isP1Active ? 'text-foreground' : 'text-muted-foreground/50'
            )}
          >
            {p2Score}
          </span>
        </div>

        <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono text-muted-foreground pt-0.5 sm:pt-1">
          <span>{t('avgShort')}: {p2Stats?.threeDartAvg.toFixed(1) ?? '0.0'}</span>
          <span>{t('dartsShort')}: {p2Stats?.currentLegDarts ?? 0}</span>
        </div>

        <div className="flex items-center justify-between pt-0.5 sm:pt-1.5">
          {/* Leg dots */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            {Array.from({ length: legsToWin }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  'size-2 sm:size-2.5 rounded-full transition-all',
                  i < p2LegsWon ? 'bg-primary' : 'border border-border/60 bg-transparent'
                )}
              />
            ))}
          </div>

          {p2Checkout ? (
            <span className="text-[10px] sm:text-[11px] font-mono font-black text-foreground px-1 sm:px-1.5 py-0.5 rounded-md bg-card border border-border/80 shadow-xs flex items-center gap-1">
              <span className="text-[8px] sm:text-[9px] uppercase font-bold text-muted-foreground tracking-wider">{t('checkout')}:</span>
              <span>{p2Checkout}</span>
            </span>
          ) : (
            <span className="text-[10px] sm:text-[11px] font-mono text-muted-foreground/60">—</span>
          )}
        </div>
      </div>
    </div>
  );
}
