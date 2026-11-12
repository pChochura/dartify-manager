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
} from '@/domain/match/cricket-engine';

interface CricketKeypadSectionProps {
  activeDarts: CricketDart[];
  selectedSlotIndex: number;
  selectedMultiplier: CricketMultiplier;
  previewResult: CricketTurnResult | null;
  isSubmitting?: boolean;
  canUndoDart?: boolean;
  canUndoTurn?: boolean;
  onSelectSlot: (index: number) => void;
  onSelectMultiplier: (multiplier: CricketMultiplier) => void;
  onTargetPress?: (target: CricketTarget) => void;
  onMissPress: () => void;
  onBackspace?: () => void;
  onClear?: () => void;
  onUndoDart: () => void;
  onSubmitTurn: () => void;
  deadTargets?: Set<CricketTarget>;
  className?: string;
}

function formatDartLabel(dart: CricketDart | undefined, tBull: string, tMiss: string): string {
  if (!dart) return '—';
  if (dart === 'miss') return tMiss;

  const prefix = dart.multiplier === 3 ? 'T' : dart.multiplier === 2 ? 'D' : 'S';
  const targetLabel = dart.target === 25 ? tBull : String(dart.target);
  return `${prefix}${targetLabel}`;
}

export function CricketKeypadSection({
  activeDarts,
  selectedSlotIndex,
  selectedMultiplier,
  previewResult,
  isSubmitting = false,
  canUndoDart = false,
  canUndoTurn = false,
  onSelectSlot,
  onSelectMultiplier,
  onMissPress,
  onUndoDart,
  onSubmitTurn,
  className,
}: CricketKeypadSectionProps) {
  const t = useTranslations('MatchScorer.cricket');

  const dartSlots = [0, 1, 2];
  const isTurnReady = activeDarts.length > 0;
  const pointsScored = previewResult?.pointsScoredByThrower ?? 0;
  const marksAdded = previewResult?.marksAddedThisTurn ?? 0;

  return (
    <div
      className={cn(
        'w-full border-t border-border/40 bg-background/70 p-2 sm:p-3 md:p-4 flex flex-col gap-2 md:gap-3 select-none shrink-0',
        className
      )}
    >
      {/* Tray: 3 Dart Slots + Multiplier Switcher (All in one unified row) */}
      <div className="grid grid-cols-[1fr_auto] items-stretch gap-2 md:gap-3">
        {/* 3 Dart Slots */}
        <div className="grid grid-cols-3 gap-1.5 md:gap-2.5">
          {dartSlots.map((slotIndex) => {
            const dart = activeDarts[slotIndex];
            const isCurrent = selectedSlotIndex === slotIndex;
            const isFilled = dart !== undefined;

            return (
              <Button
                key={slotIndex}
                type="button"
                variant="outline"
                static
                onClick={() => onSelectSlot(slotIndex)}
                className={cn(
                  'h-10 sm:h-11 md:h-13 lg:h-14 px-2 md:px-4 flex items-center justify-center gap-1.5 md:gap-2 rounded-lg md:rounded-xl border font-mono transition-none text-xs md:text-sm lg:text-base shadow-none cursor-pointer',
                  isCurrent
                    ? 'border-primary bg-primary/10 text-primary hover:bg-primary/15'
                    : isFilled
                    ? 'border-border/60 bg-card text-foreground font-bold hover:bg-muted/40 hover:border-border'
                    : 'border-dashed border-border/40 bg-muted/10 text-muted-foreground/50 hover:bg-muted/30 hover:border-border/60'
                )}
              >
                <span className="text-[10px] md:text-xs text-muted-foreground font-semibold">
                  D{slotIndex + 1}:
                </span>
                <span className="font-bold truncate">
                  {formatDartLabel(dart, t('bull'), t('miss'))}
                </span>
              </Button>
            );
          })}
        </div>

        {/* Multiplier Modifier Buttons (Segmented group: outer rounded container, contiguous inner buttons) */}
        <div className="flex items-stretch border border-border/40 divide-x divide-border/40 shrink-0 rounded-lg md:rounded-xl overflow-hidden bg-muted/15">
          {(
            [
              { value: 1 as CricketMultiplier, label: '1x', title: t('single') },
              { value: 2 as CricketMultiplier, label: '2x', title: t('double') },
              { value: 3 as CricketMultiplier, label: '3x', title: t('triple') },
            ] as const
          ).map(({ value, label, title }) => {
            const isActive = selectedMultiplier === value;
            return (
              <Button
                key={value}
                type="button"
                variant="ghost"
                static
                onClick={() => onSelectMultiplier(value)}
                className={cn(
                  'h-10 sm:h-11 md:h-13 lg:h-14 px-3 sm:px-4 md:px-6 rounded-none text-xs md:text-sm lg:text-base font-mono font-black transition-none shadow-none cursor-pointer border-0',
                  isActive
                    ? 'bg-card text-foreground font-black'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                )}
                title={title}
              >
                {label}
              </Button>
            );
          })}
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
          onClick={onMissPress}
          className="h-11 sm:h-12 md:h-14 lg:h-16 px-4 sm:px-6 md:px-8 lg:px-10 rounded-lg md:rounded-xl border border-border/60 bg-card hover:bg-muted/45 hover:border-border text-foreground/80 hover:text-foreground font-bold text-xs sm:text-sm md:text-base tracking-wide shadow-none cursor-pointer transition-none"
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
