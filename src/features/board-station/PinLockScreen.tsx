'use client';

import { DartifyLogo } from '@/components/DartifyLogo';
import { AlertCircle, AlertTriangle, Delete, Loader2, Target } from '@/components/icons';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Translator } from './model';
import type { BoardRow, TournamentRow } from '@/types/rows';

interface Props {
  t: Translator;
  board: BoardRow;
  tournament: TournamentRow;
  enteredPin: string;
  pinError: string | null;
  isVerifying: boolean;
  isShaking: boolean;
  isPinRevoked: boolean;
  onDigit: (digit: string) => void;
  onDelete: () => void;
  onClear: () => void;
}

/** Touch keypad shown while the station is locked. */
export function PinLockScreen({
  t,
  board,
  tournament,
  enteredPin,
  pinError,
  isVerifying,
  isShaking,
  isPinRevoked,
  onDigit: handleDigit,
  onDelete: handleDelete,
  onClear: handleClear,
}: Props) {
  return (
    <div className="min-h-[100dvh] bg-transparent text-foreground flex flex-col justify-between selection:bg-primary/20 select-none font-sans relative z-10 pb-safe overflow-y-auto">
      {/* Top Header */}
      <header className="w-full border-b border-border/40 bg-background/80 backdrop-blur-md pt-safe shrink-0">
        <div className="w-full max-w-[480px] mx-auto h-14 sm:h-16 flex items-center justify-between px-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <DartifyLogo size={28} />
            <span className="font-extrabold tracking-tight text-base sm:text-lg text-foreground">
              Dartify
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Center Translucent Glass Card */}
      <main className="w-full flex-1 flex flex-col items-center justify-center p-3.5 sm:p-6 my-auto shrink-0">
        <div className="w-full max-w-[420px] mx-auto rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] p-4 sm:p-7 flex flex-col items-center gap-4 sm:gap-6">
        {/* Realtime Revocation Notice Banner */}
        {isPinRevoked && (
          <div className="w-full p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold flex items-start gap-2.5 motion-safe:animate-in motion-safe:fade-in">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              {t('pinRevokedNotice')}
            </span>
          </div>
        )}

        {/* Station Badge */}
        <div className="flex flex-col items-center gap-2 text-center">
          <Badge
            variant="outline"
            className="font-mono text-xs font-bold px-3 py-1 bg-primary/10 border-primary/30 text-primary gap-1.5"
          >
            <Target className="size-3.5" />
            <span>{t('boardTitle', { number: board.board_number })}</span>
          </Badge>

          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1 text-foreground">
            {t('pinRequired', { number: board.board_number })}
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-[300px]">
            {t('pinSubtitle')}
          </p>
        </div>

        {/* 4-Digit PIN Indicators with Larger Numbers */}
        <div
          className={`flex items-center gap-2.5 sm:gap-4 my-1 transition-transform duration-150 ${
            isShaking ? 'translate-x-[-8px] motion-safe:animate-pulse' : ''
          }`}
        >
          {[0, 1, 2, 3].map((index) => {
            const isFilled = index < enteredPin.length;
            return (
              <div
                key={index}
                className={`w-12 h-14 sm:w-16 sm:h-20 rounded-xl sm:rounded-2xl border flex items-center justify-center font-mono text-2xl sm:text-4xl font-black transition-all duration-200 ${
                  isFilled
                    ? 'border-primary bg-primary/20 text-primary scale-105'
                    : 'border-border/60 bg-background/40 text-muted-foreground/30'
                }`}
              >
                {isFilled ? enteredPin[index] : '•'}
              </div>
            );
          })}
        </div>

        {/* Error / Verifying Message */}
        <div className="h-6 flex items-center justify-center text-center">
          {isVerifying ? (
            <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
              <Loader2 className="size-3.5 animate-spin" />
              <span>{t('verifying')}</span>
            </span>
          ) : pinError ? (
            <span className="text-xs font-semibold text-destructive flex items-center gap-1.5">
              <AlertCircle className="size-3.5" />
              <span>{pinError}</span>
            </span>
          ) : null}
        </div>

        {/* Touch Numeric Keypad with Larger Keypad Targets & Numbers */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <Button
              key={digit}
              type="button"
              variant="outline"
              disabled={isVerifying}
              onClick={() => handleDigit(digit)}
              className="h-14 sm:h-16 md:h-17 rounded-xl sm:rounded-2xl bg-card/30 hover:bg-card/50 border-border/60 font-mono font-black text-2xl sm:text-3xl text-foreground enabled:active:scale-[0.96] transition-all duration-150 ease-out flex items-center justify-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:border-primary p-0 w-full"
            >
              {digit}
            </Button>
          ))}

          <Button
            type="button"
            variant="outline"
            disabled={isVerifying || enteredPin.length === 0}
            onClick={handleClear}
            className="h-14 sm:h-16 md:h-17 rounded-xl sm:rounded-2xl bg-muted/20 hover:bg-muted/35 border-border/60 text-xs sm:text-sm font-bold text-muted-foreground enabled:active:scale-[0.96] transition-all duration-150 ease-out flex items-center justify-center uppercase tracking-wider disabled:opacity-30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 p-0 w-full"
          >
            C
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={isVerifying}
            onClick={() => handleDigit('0')}
            className="h-14 sm:h-16 md:h-17 rounded-xl sm:rounded-2xl bg-card/30 hover:bg-card/50 border-border/60 font-mono font-black text-2xl sm:text-3xl text-foreground enabled:active:scale-[0.96] transition-all duration-150 ease-out flex items-center justify-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:border-primary p-0 w-full"
          >
            0
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={isVerifying || enteredPin.length === 0}
            onClick={handleDelete}
            aria-label="Delete"
            className="h-14 sm:h-16 md:h-17 rounded-xl sm:rounded-2xl bg-muted/20 hover:bg-muted/35 border-border/60 text-muted-foreground enabled:active:scale-[0.96] transition-all duration-150 ease-out flex items-center justify-center disabled:opacity-30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 p-0 w-full"
          >
            <Delete className="size-6 sm:size-7" />
          </Button>
        </div>
        </div>
      </main>

      {/* Footer info */}
      <footer className="w-full max-w-[480px] mx-auto text-center px-4 py-3 shrink-0">
        <p className="text-[11px] text-muted-foreground font-mono">
          {tournament.name} • {t('refereeStation')}
        </p>
      </footer>
    </div>
  );
}
