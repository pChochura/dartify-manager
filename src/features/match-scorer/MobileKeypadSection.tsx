'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw, Check, Delete, Loader2, ArrowRight } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ThrowRow } from '@/app/match/actions';

interface MobileKeypadSectionProps {
  inputScore: string;
  previewCalculation?: {
    isBust: boolean;
    isWinningCheckout: boolean;
    scoreAfter: number;
  } | null;
  lastThrow?: ThrowRow | null;
  throwsCount: number;
  isSubmitting: boolean;
  isUndoing: boolean;
  onDigitPress: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onQuickScore: (score: number) => void;
  onManualBust: () => void;
  onUndo: () => void;
  onSubmit: () => void;
}

const QUICK_PRESETS = [26, 41, 45, 60, 81, 85, 100, 140, 180, 0];

export function MobileKeypadSection({
  inputScore,
  previewCalculation,
  lastThrow,
  throwsCount,
  isSubmitting,
  isUndoing,
  onDigitPress,
  onBackspace,
  onClear,
  onQuickScore,
  onManualBust,
  onUndo,
  onSubmit,
}: MobileKeypadSectionProps) {
  const t = useTranslations('MatchScorer');

  const undoLabel = lastThrow
    ? lastThrow.is_bust
      ? t('undoWithScore', { score: t('bustShort') })
      : t('undoWithScore', { score: lastThrow.points_scored })
    : t('undo');

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between p-2 sm:p-3 select-none w-full gap-1.5 sm:gap-2">
      {/* Input Display Bar (Bigger, less rounded, slow caret flicker, white component style) */}
      <div className="h-14 sm:h-16 px-4 sm:px-5 rounded-md border-2 border-border/80 bg-card backdrop-blur-md flex items-center justify-between font-mono shrink-0 w-full shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          {previewCalculation && inputScore !== '' && (
            <span className="text-xs sm:text-sm font-bold">
              {previewCalculation.isBust ? (
                <span className="text-destructive font-bold px-2 py-0.5 rounded bg-destructive/15 font-mono">
                  {t('bustTitle')}
                </span>
              ) : previewCalculation.isWinningCheckout ? (
                <span className="text-primary font-mono font-black">
                  Checkout!
                </span>
              ) : (
                <span className="text-muted-foreground inline-flex items-center gap-1">
                  <ArrowRight className="size-3 shrink-0 rtl:-scale-x-100" />
                  <strong className="text-foreground font-mono text-sm sm:text-base">{previewCalculation.scoreAfter}</strong>
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center font-mono font-black text-4xl sm:text-5xl tracking-wide text-foreground">
            {inputScore !== '' ? (
              <>
                <span>{inputScore}</span>
                <span className="inline-block w-[3.5px] sm:w-[4px] h-8 sm:h-10 bg-primary rounded-[1px] animate-[pulse_1.2s_ease-in-out_infinite] ml-1.5" />
              </>
            ) : (
              <span className="inline-block w-[3.5px] sm:w-[4px] h-8 sm:h-10 bg-primary rounded-[1px] animate-[pulse_1.2s_ease-in-out_infinite]" />
            )}
          </span>

          {inputScore !== '' && (
            <button
              type="button"
              onClick={onClear}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded hover:bg-muted/30 transition-colors ml-1"
            >
              {t('clear')}
            </button>
          )}
        </div>
      </div>

      {/* Quick Score Presets (5x2 Grid stretching full width) */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2 shrink-0 w-full">
        {QUICK_PRESETS.map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => onQuickScore(val)}
            className={cn(
              'h-10 sm:h-11 w-full rounded-md text-xs sm:text-sm font-mono font-bold border flex items-center justify-center transition-all enabled:active:scale-[0.96] shadow-xs',
              inputScore === val.toString()
                ? 'border-primary bg-primary text-primary-foreground font-black'
                : 'border-border/70 bg-card hover:bg-card/90 text-foreground'
            )}
          >
            {val}
          </button>
        ))}
      </div>

      {/* 3x4 Tactile Keypad (stretching to fill all remaining vertical space) */}
      <div className="grid grid-cols-3 grid-rows-4 gap-1.5 sm:gap-2 flex-1 min-h-0 w-full">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => onDigitPress(digit)}
            className="h-full w-full min-h-[48px] rounded-lg sm:rounded-xl bg-card hover:bg-card/90 enabled:active:scale-[0.96] border border-border/80 font-mono font-black text-2xl sm:text-3xl text-foreground flex items-center justify-center transition-all shadow-xs"
          >
            {digit}
          </button>
        ))}

        {/* BUST button */}
        <button
          type="button"
          onClick={onManualBust}
          className="h-full w-full min-h-[48px] rounded-lg sm:rounded-xl bg-destructive/15 hover:bg-destructive/25 border border-destructive/30 font-black text-xs sm:text-sm uppercase text-destructive flex items-center justify-center enabled:active:scale-[0.96] transition-all shadow-xs"
        >
          {t('manualBust')}
        </button>

        {/* 0 digit */}
        <button
          type="button"
          onClick={() => onDigitPress('0')}
          className="h-full w-full min-h-[48px] rounded-lg sm:rounded-xl bg-card hover:bg-card/90 enabled:active:scale-[0.96] border border-border/80 font-mono font-black text-2xl sm:text-3xl text-foreground flex items-center justify-center transition-all shadow-xs"
        >
          0
        </button>

        {/* Backspace button */}
        <button
          type="button"
          disabled={inputScore === '' && throwsCount === 0}
          onClick={onBackspace}
          aria-label={t('backspace')}
          className="h-full w-full min-h-[48px] rounded-lg sm:rounded-xl bg-card hover:bg-card/90 border border-border/80 text-foreground flex items-center justify-center enabled:active:scale-[0.96] transition-all disabled:opacity-40 shadow-xs"
        >
          <Delete className="size-5 sm:size-6 text-foreground" />
        </button>
      </div>

      {/* Bottom Action Bar: [ Cofnij (pts) ] | [ ZATWIERDŹ WYNIK ] (stretching full width) */}
      <div className="grid grid-cols-[auto_1fr] gap-2 pt-2.5 sm:pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shrink-0 w-full">
        <Button
          type="button"
          variant="outline"
          size="touch"
          disabled={isUndoing || throwsCount === 0}
          onClick={onUndo}
          className="h-14 sm:h-16 py-3.5 sm:py-4 px-4 sm:px-6 rounded-lg sm:rounded-xl border-border/80 bg-card hover:bg-card/90 text-foreground font-bold flex items-center justify-center gap-2 enabled:active:scale-[0.96] text-xs sm:text-sm disabled:opacity-40 shadow-xs"
        >
          {isUndoing ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RotateCcw className="size-4" />
          )}
          <span>{undoLabel}</span>
        </Button>

        <Button
          type="button"
          size="touch"
          disabled={inputScore === '' || isSubmitting}
          onClick={onSubmit}
          className="h-14 sm:h-16 py-3.5 sm:py-4 w-full rounded-lg sm:rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm sm:text-base uppercase tracking-wider flex items-center justify-center gap-2 enabled:active:scale-[0.96] shadow-sm disabled:opacity-40"
        >
          {isSubmitting ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <Check className="size-5" />
          )}
          <span>{t('confirmScore')}</span>
        </Button>
      </div>
    </div>
  );
}
