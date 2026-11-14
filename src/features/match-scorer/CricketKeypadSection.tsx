'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw, Check, Loader2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  type CricketTarget,
  type CricketMultiplier,
  type CricketDart,
  type CricketTurnResult,
  calculateMinimumDartsForCricketHits,
  canAddCricketDart,
} from '@/domain/match/cricket-engine';

interface CricketKeypadSectionProps {
  activeDarts: CricketDart[];
  selectedSlotIndex?: number;
  selectedMultiplier?: CricketMultiplier;
  previewResult: CricketTurnResult | null;
  isSubmitting?: boolean;
  canUndoDart?: boolean;
  canUndoTurn?: boolean;
  onSelectSlot?: (index: number) => void;
  onSelectMultiplier?: (multiplier: CricketMultiplier) => void;
  onTargetPress?: (target: CricketTarget) => void;
  onMissPress: () => void;
  onBackspace?: () => void;
  onClear?: () => void;
  onRemoveDart?: (index: number) => void;
  onUndoDart: () => void;
  onSubmitTurn: () => void;
  deadTargets?: Set<CricketTarget>;
  className?: string;
}

export function CricketKeypadSection({
  activeDarts,
  previewResult,
  isSubmitting = false,
  canUndoDart = false,
  canUndoTurn = false,
  onMissPress,
  onClear,
  onRemoveDart,
  onUndoDart,
  onSubmitTurn,
  className,
}: CricketKeypadSectionProps) {
  const t = useTranslations('MatchScorer.cricket');

  const isTurnReady = activeDarts.length > 0;
  const dartsUsed = calculateMinimumDartsForCricketHits(activeDarts);
  const canMiss = canAddCricketDart(activeDarts, 'miss');
  const pointsScored = previewResult?.pointsScoredByThrower ?? 0;
  const marksAdded = previewResult?.marksAddedThisTurn ?? 0;

  return (
    <div
      className={cn(
        'w-full border-t border-border/40 bg-background/70 p-2 sm:p-3 md:p-4 flex flex-col gap-2 md:gap-3 select-none shrink-0',
        className
      )}
    >
      {/* Tray: Hits In Progress (Up to 9 clicks, ignoring throw multipliers) */}
      <div className="w-full flex items-center justify-between gap-2 px-3 py-2 md:py-2.5 rounded-lg md:rounded-xl border border-border/40 bg-card/60 backdrop-blur-xs min-h-[44px] md:min-h-[50px]">
        {/* Left: Hits chip strip or prompt */}
        <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-0.5">
          {activeDarts.length === 0 ? (
            <span className="text-xs md:text-sm text-muted-foreground/70 font-medium truncate select-none">
              {t('tapTargetPrompt')}
            </span>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              {activeDarts.map((dart, idx) => {
                const isMiss = dart === 'miss';
                const label = isMiss ? t('miss') : dart.target === 25 ? t('bull') : String(dart.target);
                return (
                  <Button
                    key={idx}
                    type="button"
                    variant="ghost"
                    static
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onRemoveDart) {
                        onRemoveDart(idx);
                      } else {
                        onUndoDart();
                      }
                    }}
                    title={t('removeHit')}
                    className={cn(
                      'h-7 sm:h-8 px-2 sm:px-2.5 rounded-md flex items-center gap-1 text-xs sm:text-sm font-mono font-bold select-none cursor-pointer border transition-colors shadow-none group',
                      isMiss
                        ? 'border-border/60 bg-muted/30 text-muted-foreground hover:bg-destructive/15 hover:border-destructive/40 hover:text-destructive'
                        : 'border-primary/50 bg-primary/10 text-primary hover:bg-destructive/15 hover:border-destructive/40 hover:text-destructive'
                    )}
                  >
                    <span>{label}</span>
                    <span className="text-[10px] opacity-40 group-hover:opacity-100 group-hover:text-destructive font-sans">
                      ×
                    </span>
                  </Button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Counter badge & optional Clear button */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeDarts.length > 0 && onClear && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              static
              onClick={onClear}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive font-medium border-0 shadow-none cursor-pointer"
            >
              {t('clearTurn')}
            </Button>
          )}
          <span
            className={cn(
              'px-2 py-0.5 rounded-full text-xs font-mono font-bold border select-none',
              activeDarts.length > 0
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border/40 bg-muted/20 text-muted-foreground/60'
            )}
          >
            {t('turnProgress', { darts: dartsUsed, hits: activeDarts.length })}
          </span>
        </div>
      </div>

      {/* Primary Action Buttons (Generous Size, Rounded when standalone, High Hover Contrast) */}
      <div className="grid grid-cols-[auto_auto_1fr] items-stretch gap-2 md:gap-3">
        {/* Miss Button */}
        <Button
          type="button"
          variant="outline"
          size="lg"
          static
          disabled={!canMiss}
          onClick={onMissPress}
          className="h-11 sm:h-12 md:h-14 lg:h-16 px-4 sm:px-6 md:px-8 lg:px-10 rounded-lg md:rounded-xl border border-border/60 bg-card hover:bg-muted/45 hover:border-border text-foreground/80 hover:text-foreground font-bold text-xs sm:text-sm md:text-base tracking-wide shadow-none cursor-pointer transition-none disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {t('miss')}
        </Button>

        {/* Undo / Backspace Button */}
        <Button
          type="button"
          variant="outline"
          size="lg"
          static
          onClick={onUndoDart}
          disabled={!canUndoDart && !canUndoTurn}
          className="h-11 sm:h-12 md:h-14 lg:h-16 px-3.5 sm:px-5 md:px-6 lg:px-8 rounded-lg md:rounded-xl border border-border/60 bg-card hover:bg-muted/45 hover:border-border text-foreground font-semibold flex items-center justify-center gap-2 shadow-none cursor-pointer text-xs sm:text-sm md:text-base transition-none"
          aria-label={t('undoDart')}
        >
          <RotateCcw className="w-4 h-4 md:w-5 md:h-5 shrink-0" />
          <span className="text-xs md:text-sm font-bold hidden sm:inline">{t('undoDart')}</span>
        </Button>

        {/* Confirm Turn Button */}
        <Button
          type="button"
          variant="default"
          size="lg"
          onClick={onSubmitTurn}
          disabled={!isTurnReady || isSubmitting}
          className={cn(
            'h-11 sm:h-12 md:h-14 lg:h-16 px-4 sm:px-6 md:px-8 lg:px-10 rounded-lg md:rounded-xl bg-primary-solid text-primary-foreground font-black text-xs sm:text-sm md:text-base lg:text-lg flex items-center justify-center gap-2.5 shadow-none cursor-pointer border border-primary-solid hover:bg-primary-solid/90 hover:brightness-110 active:scale-[0.98] transition-all',
            !isTurnReady && 'opacity-50'
          )}
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 md:w-5 md:h-5 animate-spin shrink-0" />
          ) : (
            <Check className="w-4 h-4 md:w-5 md:h-5 shrink-0" />
          )}
          <span className="truncate">
            {pointsScored > 0
              ? `${t('confirmTurn')} (+${pointsScored})`
              : marksAdded > 0
              ? `${t('confirmTurn')} (+${marksAdded})`
              : t('confirmTurn')}
          </span>
        </Button>
      </div>
    </div>
  );
}
