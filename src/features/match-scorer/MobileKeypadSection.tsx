'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw, RotateCw, Check, Delete, Loader2, ArrowRight } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ThrowRow } from '@/app/match/actions';
import type { ScoreInputMode } from '@/domain/match/scorer-expression';

interface MobileKeypadSectionProps {
  inputScore: string;
  inputColumn?: ScoreInputMode;
  previewCalculation?: {
    isValid?: boolean;
    isBust: boolean;
    isWinningCheckout: boolean;
    scoreAfter: number;
    mode?: ScoreInputMode;
    pointsScored?: number | null;
    targetRemaining?: number;
    reason?: string;
  } | null;
  lastThrow?: ThrowRow | null;
  throwsCount: number;
  isSubmitting: boolean;
  isUndoing: boolean;
  canRedo?: boolean;
  onDigitPress: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onQuickScore: (score: number) => void;
  onManualBust: () => void;
  onUndo: () => void;
  onRedo?: () => void;
  onSubmit: () => void;
}

const COMMON_PRESETS = [26, 60, 100, 140, 180];

export function MobileKeypadSection({
  inputScore,
  inputColumn = 'scored',
  previewCalculation,
  lastThrow,
  throwsCount,
  isSubmitting,
  isUndoing,
  canRedo = false,
  onDigitPress,
  onBackspace,
  onClear,
  onQuickScore,
  onManualBust,
  onUndo,
  onRedo,
  onSubmit,
}: MobileKeypadSectionProps) {
  const t = useTranslations('MatchScorer');

  const undoLabel = lastThrow
    ? lastThrow.is_bust
      ? t('undoWithScore', { score: t('bustShort') })
      : t('undoWithScore', { score: lastThrow.points_scored })
    : t('undo');

  const isRemainingMode = inputScore.startsWith('=') || inputColumn === 'toGo';
  const isPlusDisabled =
    inputScore === '' ||
    isRemainingMode ||
    inputScore.endsWith('+') ||
    (inputScore.match(/\+/g) || []).length >= 2;

  const isModifierDisabled =
    isRemainingMode ||
    (!inputScore.endsWith('+') && inputScore !== '');

  const isEqualsDisabled = inputScore !== '' && !inputScore.startsWith('=');

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between p-1.5 sm:p-3 select-none w-full gap-1 sm:gap-2 overflow-hidden">
      {/* Input Display Bar */}
      <div className="h-11 sm:h-16 px-3 sm:px-5 rounded-md border-2 border-border/80 bg-card backdrop-blur-md flex items-center justify-between font-mono shrink-0 w-full shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          {previewCalculation && inputScore !== '' && (
            <span className="text-xs sm:text-sm font-bold truncate">
              {previewCalculation.isBust ? (
                <span className="text-destructive font-bold px-2 py-0.5 rounded bg-destructive/15 font-mono">
                  {t('bustTitle')}
                </span>
              ) : previewCalculation.isWinningCheckout ? (
                <span className="text-primary font-mono font-black">
                  Checkout!
                </span>
              ) : previewCalculation.mode === 'toGo' ? (
                <span className="text-muted-foreground inline-flex items-center gap-1.5 font-mono">
                  <span className="text-foreground font-bold">
                    {t('remainingTarget', {
                      score: previewCalculation.targetRemaining ?? previewCalculation.scoreAfter,
                    })}
                  </span>
                  {previewCalculation.pointsScored !== null && (
                    <span className="text-primary font-black">
                      (-{previewCalculation.pointsScored})
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground inline-flex items-center gap-1">
                  <ArrowRight className="size-3 shrink-0 rtl:-scale-x-100" />
                  <strong className="text-foreground font-mono text-xs sm:text-base">
                    {previewCalculation.scoreAfter}
                  </strong>
                  {previewCalculation.pointsScored !== null && inputScore.includes('+') && (
                    <span className="text-primary font-mono font-bold ml-1 text-xs">
                      ({previewCalculation.pointsScored} pts)
                    </span>
                  )}
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="inline-flex items-center font-mono font-black text-2xl sm:text-5xl tracking-wide text-foreground">
            {inputScore !== '' ? (
              <>
                <span>{inputScore}</span>
                <span className="inline-block w-[3px] sm:w-[4px] h-6 sm:h-10 bg-primary rounded-[1px] animate-[pulse_1.2s_ease-in-out_infinite] ml-1" />
              </>
            ) : (
              <span className="inline-block w-[3px] sm:w-[4px] h-6 sm:h-10 bg-primary rounded-[1px] animate-[pulse_1.2s_ease-in-out_infinite]" />
            )}
          </span>

          {inputScore !== '' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClear}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground px-1.5 py-0.5 sm:px-2 sm:py-1 h-6 sm:h-7 rounded hover:bg-muted/30 ml-0.5"
            >
              {t('clear')}
            </Button>
          )}
        </div>
      </div>

      {/* Quick Modifier Strip & Presets (5x2 Grid) */}
      <div className="grid grid-cols-5 gap-1 sm:gap-2 shrink-0 w-full">
        {/* Row 1: Expression Modifiers (=, +, T, D, BULL) */}
        <Button
          type="button"
          variant="outline"
          static
          disabled={isEqualsDisabled}
          onClick={() => onDigitPress('=')}
          className={cn(
            'h-8 sm:h-11 w-full rounded-md text-[11px] sm:text-sm font-mono font-bold border transition-none shadow-xs',
            isRemainingMode
              ? 'border-primary bg-primary text-primary-foreground font-black'
              : 'border-border/70 bg-card hover:bg-card/90 text-foreground'
          )}
          title={t('switchToRemaining')}
        >
          =
        </Button>

        <Button
          type="button"
          variant="outline"
          static
          disabled={isPlusDisabled}
          onClick={() => onDigitPress('+')}
          className="h-8 sm:h-11 w-full rounded-md text-[11px] sm:text-sm font-mono font-bold border border-border/70 bg-card hover:bg-card/90 text-foreground transition-none shadow-xs disabled:opacity-40"
        >
          +
        </Button>

        <Button
          type="button"
          variant="outline"
          static
          disabled={isModifierDisabled}
          onClick={() => onDigitPress('T')}
          className="h-8 sm:h-11 w-full rounded-md text-[11px] sm:text-sm font-mono font-bold border border-border/70 bg-card hover:bg-card/90 text-foreground transition-none shadow-xs disabled:opacity-40"
        >
          T
        </Button>

        <Button
          type="button"
          variant="outline"
          static
          disabled={isModifierDisabled}
          onClick={() => onDigitPress('D')}
          className="h-8 sm:h-11 w-full rounded-md text-[11px] sm:text-sm font-mono font-bold border border-border/70 bg-card hover:bg-card/90 text-foreground transition-none shadow-xs disabled:opacity-40"
        >
          D
        </Button>

        <Button
          type="button"
          variant="outline"
          static
          disabled={isRemainingMode}
          onClick={() => onDigitPress('BULL')}
          className="h-8 sm:h-11 w-full rounded-md text-[10px] sm:text-xs font-mono font-bold border border-border/70 bg-card hover:bg-card/90 text-foreground transition-none shadow-xs disabled:opacity-40"
        >
          BULL
        </Button>

        {/* Row 2: Most Common Turn Presets */}
        {COMMON_PRESETS.map((val) => (
          <Button
            key={val}
            type="button"
            variant="outline"
            static
            onClick={() => onQuickScore(val)}
            className={cn(
              'h-8 sm:h-11 w-full rounded-md text-[11px] sm:text-sm font-mono font-bold border flex items-center justify-center transition-none shadow-xs',
              inputScore === val.toString()
                ? 'border-primary bg-primary text-primary-foreground font-black'
                : 'border-border/70 bg-card hover:bg-card/90 text-foreground'
            )}
          >
            {val}
          </Button>
        ))}
      </div>

      {/* 3x4 Tactile Keypad */}
      <div className="grid grid-cols-3 grid-rows-4 gap-1 sm:gap-2 flex-1 min-h-0 w-full">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <Button
            key={digit}
            type="button"
            variant="outline"
            static
            onClick={() => onDigitPress(digit)}
            className="h-full w-full min-h-0 rounded-lg sm:rounded-xl bg-card hover:bg-card/90 border border-border/80 font-mono font-black text-xl sm:text-3xl text-foreground flex items-center justify-center transition-none shadow-xs"
          >
            {digit}
          </Button>
        ))}

        {/* BUST button */}
        <Button
          type="button"
          variant="outline"
          static
          onClick={onManualBust}
          className="h-full w-full min-h-0 rounded-lg sm:rounded-xl bg-destructive/15 hover:bg-destructive/25 border border-destructive/30 font-black text-[11px] sm:text-sm uppercase text-destructive flex items-center justify-center transition-none shadow-xs"
        >
          {t('manualBust')}
        </Button>

        {/* 0 digit */}
        <Button
          type="button"
          variant="outline"
          static
          onClick={() => onDigitPress('0')}
          className="h-full w-full min-h-0 rounded-lg sm:rounded-xl bg-card hover:bg-card/90 border border-border/80 font-mono font-black text-xl sm:text-3xl text-foreground flex items-center justify-center transition-none shadow-xs"
        >
          0
        </Button>

        {/* Backspace button */}
        <Button
          type="button"
          variant="outline"
          static
          disabled={inputScore === '' && throwsCount === 0}
          onClick={onBackspace}
          aria-label={t('backspace')}
          className="h-full w-full min-h-0 rounded-lg sm:rounded-xl bg-card hover:bg-card/90 border border-border/80 text-foreground flex items-center justify-center transition-none disabled:opacity-40 shadow-xs"
        >
          <Delete className="size-4 sm:size-6 text-foreground" />
        </Button>
      </div>

      {/* Bottom Action Bar */}
      <div
        className={cn(
          'grid gap-1.5 sm:gap-2 pt-1 sm:pt-2.5 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shrink-0 w-full',
          canRedo && onRedo ? 'grid-cols-[auto_auto_1fr]' : 'grid-cols-[auto_1fr]'
        )}
      >
        <Button
          type="button"
          variant="outline"
          size="touch"
          disabled={isUndoing || throwsCount === 0}
          onClick={onUndo}
          className="h-11 sm:h-16 py-2 sm:py-4 px-2.5 sm:px-5 rounded-lg sm:rounded-xl border-border/80 bg-card hover:bg-card/90 text-foreground font-bold flex items-center justify-center gap-1.5 text-xs sm:text-sm disabled:opacity-40 shadow-xs"
        >
          {isUndoing ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RotateCcw className="size-4" />
          )}
          <span>{undoLabel}</span>
        </Button>

        {canRedo && onRedo && (
          <Button
            type="button"
            variant="outline"
            size="touch"
            onClick={onRedo}
            className="h-11 sm:h-16 py-2 sm:py-4 px-2.5 sm:px-4 rounded-lg sm:rounded-xl border-border/80 bg-card hover:bg-card/90 text-foreground font-bold flex items-center justify-center gap-1.5 text-xs sm:text-sm shadow-xs"
            title={t('redo')}
          >
            <RotateCw className="size-4 text-primary" />
            <span className="hidden sm:inline">{t('redo')}</span>
          </Button>
        )}

        <Button
          type="button"
          size="touch"
          disabled={
            inputScore === '' ||
            isSubmitting ||
            (previewCalculation != null && previewCalculation.isValid === false)
          }
          onClick={onSubmit}
          className="h-11 sm:h-16 py-2 sm:py-4 w-full rounded-lg sm:rounded-xl bg-primary-solid hover:bg-primary-solid/90 text-primary-foreground font-black text-xs sm:text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm disabled:opacity-40"
        >
          {isSubmitting ? (
            <Loader2 className="size-4 sm:size-5 animate-spin" />
          ) : (
            <Check className="size-4 sm:size-5" />
          )}
          <span>
            {previewCalculation?.pointsScored !== null &&
            previewCalculation?.pointsScored !== undefined &&
            previewCalculation.isValid
              ? t('confirmScoreWithPoints', { points: previewCalculation.pointsScored })
              : t('confirmScore')}
          </span>
        </Button>
      </div>
    </div>
  );
}
