'use client';

import { AlertCircle, AlertTriangle, Delete, Loader2, Target } from 'lucide-react';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Badge } from '@/components/ui/badge';
import type { Database } from '@/types/database';
import type { Translator } from './model';

type BoardRow = Database['public']['Tables']['boards']['Row'];
type TournamentRow = Database['public']['Tables']['tournaments']['Row'];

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
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none p-4 sm:p-6 font-sans">
      {/* Top Header */}
      <header className="w-full max-w-sm mx-auto flex items-center justify-between pb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black">
            🎯
          </div>
          <span className="font-extrabold tracking-tight text-base sm:text-lg">
            DARTIFY
          </span>
        </div>

        <LanguageSwitcher />
      </header>

      {/* Center Card */}
      <div className="w-full max-w-sm mx-auto flex flex-col items-center gap-5 my-auto">
        {/* Realtime Revocation Notice Banner */}
        {isPinRevoked && (
          <div className="w-full p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-semibold flex items-start gap-2.5 shadow-sm animate-in fade-in duration-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              {t('pinRevokedNotice')}
            </span>
          </div>
        )}

        {/* Station Badge */}
        <div className="flex flex-col items-center gap-2 text-center">
          <Badge
            variant="outline"
            className="font-mono text-sm font-bold px-3 py-1 bg-amber-500/15 border-amber-500/30 text-amber-400 gap-1.5"
          >
            <Target className="w-4 h-4" />
            <span>{t('boardTitle', { number: board.board_number })}</span>
          </Badge>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight mt-1">
            {t('pinRequired', { number: board.board_number })}
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-[280px]">
            {t('pinSubtitle')}
          </p>
        </div>

        {/* 4-Digit PIN Indicators */}
        <div
          className={`flex items-center gap-3.5 my-2 transition-transform duration-150 ${
            isShaking ? 'translate-x-[-8px] animate-pulse' : ''
          }`}
        >
          {[0, 1, 2, 3].map((index) => {
            const isFilled = index < enteredPin.length;
            return (
              <div
                key={index}
                className={`w-12 h-14 rounded-2xl border flex items-center justify-center font-mono text-2xl font-black transition-all duration-200 ${
                  isFilled
                    ? 'border-amber-500 bg-amber-500/15 text-amber-400 shadow-md shadow-amber-500/10 scale-105'
                    : 'border-border/70 bg-card/50 text-muted-foreground/30'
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
            <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t('verifying')}</span>
            </span>
          ) : pinError ? (
            <span className="text-xs font-semibold text-destructive flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{pinError}</span>
            </span>
          ) : null}
        </div>

        {/* Touch Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isVerifying}
              onClick={() => handleDigit(digit)}
              className="h-14 sm:h-16 rounded-2xl bg-card border border-border/80 font-mono font-bold text-xl sm:text-2xl text-foreground hover:bg-muted active:scale-95 transition-all shadow-xs flex items-center justify-center"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            disabled={isVerifying || enteredPin.length === 0}
            onClick={handleClear}
            className="h-14 sm:h-16 rounded-2xl bg-muted/40 border border-border/60 text-xs sm:text-sm font-bold text-muted-foreground hover:bg-muted active:scale-95 transition-all flex items-center justify-center uppercase tracking-wider disabled:opacity-30"
          >
            C
          </button>

          <button
            type="button"
            disabled={isVerifying}
            onClick={() => handleDigit('0')}
            className="h-14 sm:h-16 rounded-2xl bg-card border border-border/80 font-mono font-bold text-xl sm:text-2xl text-foreground hover:bg-muted active:scale-95 transition-all shadow-xs flex items-center justify-center"
          >
            0
          </button>

          <button
            type="button"
            disabled={isVerifying || enteredPin.length === 0}
            onClick={handleDelete}
            className="h-14 sm:h-16 rounded-2xl bg-muted/40 border border-border/60 text-muted-foreground hover:bg-muted active:scale-95 transition-all flex items-center justify-center disabled:opacity-30"
          >
            <Delete className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>
      </div>

      {/* Footer info */}
      <footer className="w-full max-w-sm mx-auto text-center pt-4">
        <p className="text-[11px] text-muted-foreground/70">
          {tournament.name} • {t('refereeStation')}
        </p>
      </footer>
    </div>
  );
}
