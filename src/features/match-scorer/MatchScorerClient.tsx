'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { PlayerScoreCard } from '@/features/match-scorer/PlayerScoreCard';
import { useMatchScorer } from '@/features/match-scorer/useMatchScorer';
import type { ThrowRow } from '@/app/match/actions';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';
import {
  Trophy,
  ArrowLeft,
  RotateCcw,
  Delete,
  Check,
  AlertTriangle,
  History,
  ChevronRight,
  Loader2,
  Scale,
  X,
  BarChart2,
} from 'lucide-react';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

interface MatchScorerClientProps {
  initialMatch: MatchRow;
  tournament: TournamentRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  referee?: PlayerRow | null;
  board: BoardRow | null;
  initialThrows: ThrowRow[];
  backHref?: string;
  returnHref?: string;
  onMatchFinalized?: () => void;
}

export function MatchScorerClient({
  initialMatch,
  tournament,
  player1,
  player2,
  referee,
  board,
  initialThrows,
  backHref,
  returnHref,
  onMatchFinalized,
}: MatchScorerClientProps) {
  const t = useTranslations('MatchScorer');
  const {
    match,
    throws,
    legsToWin,
    inputScore,
    isSubmitting,
    isUndoing,
    isFinalizing,
    errorMessage,
    bustAlert,
    legWonData,
    setLegWonData,
    matchWonData,
    showHistory,
    setShowHistory,
    showStats,
    setShowStats,
    p1Stats,
    p2Stats,
    isP1Active,
    previewCalculation,
    p1Checkout,
    p2Checkout,
    handleDigitPress,
    handleClear,
    handleBackspace,
    handleQuickScore,
    handleSubmitScore,
    handleManualBust,
    handleUndo,
    handleFinalizeMatch,
  } = useMatchScorer({
    initialMatch,
    tournament,
    player1,
    player2,
    initialThrows,
    returnHref,
    onMatchFinalized,
  });

  // Common dart turn score presets (organized into 5x2 grid for quick, zero-scroll access)
  const quickScorePresets = [26, 41, 45, 60, 81, 85, 100, 140, 180, 0];

  return (
    <div className="h-[100dvh] max-h-[100dvh] bg-transparent text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-y-auto sm:overflow-hidden font-sans relative z-10">
      {/* FLOATING FIXED BUST NOTIFICATION (ZERO LAYOUT DISPLACEMENT) */}
      {bustAlert && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none motion-safe:animate-in motion-safe:fade-in">
          <div className="px-4 py-2 rounded-full bg-destructive text-destructive-foreground text-xs sm:text-sm font-bold shadow-lg flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              {t('bustTitle')} {t('bustAlert', { score: bustAlert.restoredScore })}
            </span>
          </div>
        </div>
      )}

      {/* 1. FLAT INTENTIONAL HEADER */}
      <header className="h-14 sm:h-16 border-b border-border/70 bg-card/40 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl text-xs sm:text-sm font-semibold hover:bg-muted/40 shrink-0 gap-1.5"
          >
            <Link href={backHref || `/dashboard/tournaments/${tournament.id}`}>
              <ArrowLeft className="size-4 shrink-0 rtl:-scale-x-100" />
              <span className="truncate">
                {board ? t('board', { number: board.board_number }) : t('title')}
              </span>
            </Link>
          </Button>

          <span className="text-muted-foreground/40 text-xs sm:text-sm shrink-0">•</span>

          <span className="text-xs sm:text-sm font-mono font-semibold text-muted-foreground truncate">
            {t('leg', { current: match.current_leg })} ({t('firstToLegs', { count: legsToWin })})
          </span>

          {referee && (
            <>
              <span className="text-muted-foreground/40 text-xs sm:text-sm hidden md:inline shrink-0">•</span>
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/10 px-2.5 py-0.5 rounded-lg border border-primary/20 shrink-0">
                <Scale className="size-3.5" />
                <span>{t('referee', { name: referee.nickname })}</span>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Header Undo Button with throw counter and TooltipGuide */}
          <TooltipGuide content={t('undo')}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isUndoing || throws.length === 0}
              onClick={handleUndo}
              aria-label={t('undo')}
              className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold text-muted-foreground hover:text-foreground gap-1.5 disabled:opacity-40"
            >
              {isUndoing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RotateCcw className="size-4" />
              )}
              <span className="hidden sm:inline">{t('undo')}</span>
              {throws.length > 0 && (
                <span className="text-[11px] font-mono font-bold opacity-80">
                  ({throws.length})
                </span>
              )}
            </Button>
          </TooltipGuide>

          {/* Match Stats Button with TooltipGuide */}
          <TooltipGuide content={t('matchStats')}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowStats(true)}
              aria-label={t('matchStats')}
              className="size-9 sm:size-10 p-0 rounded-xl text-muted-foreground hover:text-foreground"
            >
              <BarChart2 className="size-4 sm:size-5" />
            </Button>
          </TooltipGuide>

          {/* Throw History Button with TooltipGuide */}
          <TooltipGuide content={t('history')}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowHistory(true)}
              aria-label={t('history')}
              className="size-9 sm:size-10 p-0 rounded-xl text-muted-foreground hover:text-foreground"
            >
              <History className="size-4 sm:size-5" />
            </Button>
          </TooltipGuide>

          <LanguageSwitcher />
        </div>
      </header>

      {/* 2. DUAL PLAYER SCOREBOARD (HIGH CONTRAST, ZERO CLUTTER) */}
      <section className="px-3 sm:px-4 pt-3 sm:pt-4 pb-2 shrink-0 max-w-xl w-full mx-auto">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <PlayerScoreCard
            name={player1?.nickname || 'Player 1'}
            score={match.player1_score}
            legsWon={match.player1_legs_won}
            legsToWin={legsToWin}
            isActive={isP1Active}
            checkout={p1Checkout}
            stats={p1Stats}
          />
          <PlayerScoreCard
            name={player2?.nickname || 'Player 2'}
            score={match.player2_score}
            legsWon={match.player2_legs_won}
            legsToWin={legsToWin}
            isActive={!isP1Active}
            checkout={p2Checkout}
            stats={p2Stats}
          />
        </div>
      </section>

      {/* 3. INPUT DISPLAY & REAL-TIME PROJECTION */}
      <section className="px-3 sm:px-4 shrink-0 max-w-xl w-full mx-auto">
        <div className="h-14 sm:h-16 px-4 sm:px-5 rounded-2xl bg-card/25 backdrop-blur-[2px] border border-border/60 flex items-center justify-between gap-3 shadow-xs">
          {/* Current entered digits */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="font-mono font-black text-2xl sm:text-3xl md:text-4xl text-primary tracking-wide">
              {inputScore !== '' ? inputScore : <span className="text-muted-foreground/25">0</span>}
            </span>

            {/* Live calculation preview without layout shifts */}
            {previewCalculation && (
              <div className="flex items-center gap-1.5 text-xs sm:text-sm md:text-base font-mono font-bold truncate">
                {previewCalculation.isBust ? (
                  <span className="text-destructive px-2 py-0.5 rounded-lg bg-destructive/10 border border-destructive/20 font-bold">
                    {t('bustTitle')}
                  </span>
                ) : previewCalculation.isWinningCheckout ? (
                  <span className="text-primary px-2 py-0.5 rounded-lg bg-primary/10 border border-primary/20 font-bold">
                    Checkout!
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    → <strong className="text-foreground">{previewCalculation.scoreAfter}</strong>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Quick Clear button */}
          {inputScore !== '' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="h-8 sm:h-9 px-2.5 sm:px-3 text-xs sm:text-sm font-semibold text-muted-foreground hover:text-foreground rounded-xl"
            >
              {t('clear')}
            </Button>
          )}
        </div>

        {/* Inline validation error if any */}
        {errorMessage && (
          <div className="mt-1.5 px-3 py-1.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold">
            {errorMessage}
          </div>
        )}
      </section>

      {/* 4. QUICK PRESET BUTTONS (LARGE 5x2 GRID, ZERO SCROLL) */}
      <section className="px-3 sm:px-4 py-1.5 shrink-0 max-w-xl w-full mx-auto">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {quickScorePresets.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => handleQuickScore(val)}
              className={`h-10 sm:h-12 md:h-13 rounded-xl sm:rounded-2xl text-xs sm:text-sm md:text-base font-mono font-bold border flex items-center justify-center enabled:active:scale-[0.96] transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:border-primary ${
                inputScore === val.toString()
                  ? 'border-primary bg-primary text-white shadow-xs'
                  : 'border-border/60 bg-card/25 hover:bg-card/45 text-foreground'
              }`}
            >
              {val}
            </button>
          ))}
        </div>
      </section>

      {/* 5. TACTILE NUMERIC KEYPAD & SUBMIT BUTTON (RESPONSIVE REACHABLE TARGETS) */}
      <section className="flex-1 px-3 sm:px-4 pb-3 sm:pb-4 flex flex-col justify-end gap-2 sm:gap-2.5 max-w-xl w-full mx-auto">
        {/* 3x4 Keypad Grid */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 flex-1 max-h-[240px] sm:max-h-[300px] md:max-h-[340px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isSubmitting}
              onClick={() => handleDigitPress(digit)}
              className="h-full min-h-[48px] sm:min-h-[58px] md:min-h-[66px] rounded-xl sm:rounded-2xl bg-card/30 hover:bg-card/50 enabled:active:scale-[0.96] border border-border/60 font-mono font-bold text-xl sm:text-2xl md:text-3xl text-foreground flex items-center justify-center transition-all duration-150 ease-out shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:border-primary"
            >
              {digit}
            </button>
          ))}

          {/* Bottom row: Manual Bust, 0, Backspace */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleManualBust}
            className="h-full min-h-[48px] sm:min-h-[58px] md:min-h-[66px] rounded-xl sm:rounded-2xl bg-destructive/10 hover:bg-destructive/20 border border-destructive/20 font-bold text-xs sm:text-sm uppercase text-destructive flex items-center justify-center enabled:active:scale-[0.96] transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-destructive/40"
          >
            {t('manualBust')}
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleDigitPress('0')}
            className="h-full min-h-[48px] sm:min-h-[58px] md:min-h-[66px] rounded-xl sm:rounded-2xl bg-card/30 hover:bg-card/50 enabled:active:scale-[0.96] border border-border/60 font-mono font-bold text-xl sm:text-2xl md:text-3xl text-foreground flex items-center justify-center transition-all duration-150 ease-out shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:border-primary"
          >
            0
          </button>

          <button
            type="button"
            disabled={isSubmitting || inputScore === ''}
            onClick={handleBackspace}
            aria-label={t('clear')}
            className="h-full min-h-[48px] sm:min-h-[58px] md:min-h-[66px] rounded-xl sm:rounded-2xl bg-muted/20 hover:bg-muted/35 border border-border/60 text-foreground flex items-center justify-center enabled:active:scale-[0.96] transition-all duration-150 ease-out disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40"
          >
            <Delete className="size-5 sm:size-6 text-muted-foreground" />
          </button>
        </div>

        {/* Full-width Submit Button */}
        <Button
          type="button"
          disabled={isSubmitting || inputScore === ''}
          onClick={handleSubmitScore}
          className="h-12 sm:h-14 md:h-15 rounded-xl sm:rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold text-sm sm:text-base md:text-lg uppercase tracking-wider flex items-center justify-center gap-2.5 enabled:active:scale-[0.96] transition-all duration-150 ease-out shadow-sm"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-5 animate-spin" />
              <span>{t('submitting')}</span>
            </>
          ) : (
            <>
              <Check className="size-5" />
              <span>{t('submitScore')}</span>
            </>
          )}
        </Button>
      </section>

      {/* 6. LEG WON MODAL (CALM & INTENTIONAL) */}
      {legWonData && !matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4 overscroll-contain motion-safe:animate-in motion-safe:fade-in">
          <div className="max-w-xs w-full p-6 rounded-2xl bg-card border border-primary/30 shadow-xl flex flex-col items-center text-center gap-4">
            <div className="size-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Check className="size-6" />
            </div>

            <div className="flex flex-col gap-1">
              <h3 className="text-xl font-bold tracking-tight text-foreground">
                {t('legWonTitle')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('legWonSubtitle', {
                  player: legWonData.winnerName,
                  leg: legWonData.legNumber,
                })}
              </p>
            </div>

            <div className="px-3.5 py-1.5 rounded-xl bg-background/50 border border-border/60 font-mono font-bold text-xs text-muted-foreground">
              {player1?.nickname} {match.player1_legs_won} - {match.player2_legs_won} {player2?.nickname}
            </div>

            <Button
              type="button"
              onClick={() => setLegWonData(null)}
              className="w-full h-11 sm:h-12 rounded-xl font-bold text-sm bg-primary hover:bg-primary/90 text-white gap-2 shadow-sm enabled:active:scale-[0.96] transition-all"
            >
              <span>{t('nextLegBtn')}</span>
              <ChevronRight className="size-4 rtl:-scale-x-100" />
            </Button>
          </div>
        </div>
      )}

      {/* 7. MATCH VICTORY OVERLAY & FINALIZE */}
      {matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/90 backdrop-blur-md flex items-center justify-center p-4 overscroll-contain motion-safe:animate-in motion-safe:fade-in">
          <div className="max-w-sm w-full p-6 sm:p-7 rounded-2xl bg-card border border-primary/40 shadow-xl flex flex-col items-center text-center gap-4">
            <div className="size-16 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
              <Trophy className="size-8" />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-primary">
                {t('victoryTitle')}
              </span>
              <h2 className="text-2xl font-black tracking-tight text-foreground">
                {matchWonData.winnerName}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t('victorySubtitle', {
                  player: matchWonData.winnerName,
                  score: `${matchWonData.p1Legs} - ${matchWonData.p2Legs}`,
                })}
              </p>
            </div>

            {/* Match Stats Summary */}
            <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
              <div className="p-3 rounded-xl bg-background/40 border border-border/60 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('totalDarts')}
                </span>
                <span className="font-mono font-black text-base text-foreground mt-0.5">
                  {throws.length * 3}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-background/40 border border-border/60 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('avgPerTurn')}
                </span>
                <span className="font-mono font-black text-base text-primary mt-0.5">
                  {throws.length > 0
                    ? (
                        throws.reduce((acc, th) => acc + (th.points_scored || 0), 0) /
                        throws.length
                      ).toFixed(1)
                    : '0.0'}
                </span>
              </div>
            </div>

            {/* Finalize Button */}
            <Button
              type="button"
              disabled={isFinalizing}
              onClick={handleFinalizeMatch}
              className="w-full h-12 sm:h-13 rounded-xl font-bold text-sm sm:text-base bg-primary hover:bg-primary/90 text-white flex items-center justify-center gap-2 mt-1 shadow-sm enabled:active:scale-[0.96] transition-all"
            >
              {isFinalizing ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('finalizing')}</span>
                </>
              ) : (
                <span>{t('finalizeMatchBtn')}</span>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* 8. THROW HISTORY DRAWER */}
      {showHistory && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex justify-end overscroll-contain motion-safe:animate-in motion-safe:fade-in">
          <div className="w-full max-w-xs sm:max-w-sm h-full bg-card/95 backdrop-blur-md border-l border-border/60 p-4 sm:p-5 flex flex-col justify-between overscroll-contain">
            <div className="flex items-center justify-between pb-3.5 border-b border-border/50">
              <div className="flex items-center gap-2">
                <History className="size-4 text-primary" />
                <h3 className="font-bold text-sm text-foreground">{t('historyTitle')}</h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowHistory(false)}
                aria-label={t('clear')}
                className="size-8 p-0 rounded-lg text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto stylized-scrollbar py-3 flex flex-col gap-2 pr-1 overscroll-contain">
              {throws.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  {t('noHistory')}
                </div>
              ) : (
                throws.map((th, idx) => {
                  const thrower = th.player_id === player1?.id ? player1 : player2;
                  return (
                    <div
                      key={th.id || idx}
                      className="p-3 rounded-xl bg-background/40 border border-border/50 flex items-center justify-between text-xs font-mono"
                    >
                      <div className="flex flex-col">
                        <span className="font-sans font-bold text-foreground">
                          {thrower?.nickname || 'Player'}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          Leg {th.leg_number} • R{th.round_number}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {th.is_bust ? (
                          <span className="text-[10px] text-destructive font-bold px-1.5 py-0.5 rounded bg-destructive/10 border border-destructive/20">
                            BUST
                          </span>
                        ) : (
                          <span className="font-black text-sm text-primary">
                            +{th.points_scored}
                          </span>
                        )}
                        <span className="text-muted-foreground/70 text-[11px]">
                          ({th.score_after})
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-border/50">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowHistory(false)}
                className="w-full h-10 rounded-xl text-xs sm:text-sm font-semibold"
              >
                {t('clear')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 9. HEAD-TO-HEAD MATCH STATS OVERLAY */}
      {showStats && (
        <div
          onClick={() => setShowStats(false)}
          className="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overscroll-contain motion-safe:animate-in motion-safe:fade-in select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl sm:rounded-3xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-2xl p-5 sm:p-7 flex flex-col justify-between max-h-[90dvh] relative overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-border/40">
              <div className="flex flex-col">
                <h3 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight">
                  {t('statsTitle')}
                </h3>
                <span className="text-xs text-muted-foreground font-mono">
                  {t('leg', { current: match.current_leg })} • {t('firstToLegs', { count: legsToWin })}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowStats(false)}
                aria-label={t('close')}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground"
              >
                <X className="size-5" />
              </Button>
            </div>

            {/* Players Header with Legs Won */}
            <div className="grid grid-cols-2 gap-4 py-3.5 border-b border-border/40">
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] uppercase font-bold tracking-widest text-muted-foreground/70 truncate">
                  {player1?.nickname || 'Player 1'}
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-mono font-black text-2xl sm:text-3xl text-foreground">
                    {match.player1_legs_won}
                  </span>
                  <span className="text-xs text-muted-foreground font-semibold">
                    {t('legsWon', { count: match.player1_legs_won })}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end min-w-0 text-right">
                <span className="text-[11px] uppercase font-bold tracking-widest text-muted-foreground/70 truncate">
                  {player2?.nickname || 'Player 2'}
                </span>
                <div className="flex items-baseline gap-2 mt-0.5 justify-end">
                  <span className="text-xs text-muted-foreground font-semibold">
                    {t('legsWon', { count: match.player2_legs_won })}
                  </span>
                  <span className="font-mono font-black text-2xl sm:text-3xl text-foreground">
                    {match.player2_legs_won}
                  </span>
                </div>
              </div>
            </div>

            {/* Stat rows separated by dividers (no boxes, no icons) */}
            <div className="flex-1 overflow-y-auto stylized-scrollbar divide-y divide-border/30 pr-1 py-1">
              {[
                {
                  label: t('avgPerTurn'),
                  v1: p1Stats.threeDartAvg.toFixed(1),
                  v2: p2Stats.threeDartAvg.toFixed(1),
                  p1Win: p1Stats.threeDartAvg > p2Stats.threeDartAvg,
                  p2Win: p2Stats.threeDartAvg > p1Stats.threeDartAvg,
                },
                {
                  label: t('currentLegAvg'),
                  v1: p1Stats.currentLegAvg.toFixed(1),
                  v2: p2Stats.currentLegAvg.toFixed(1),
                  p1Win: p1Stats.currentLegAvg > p2Stats.currentLegAvg,
                  p2Win: p2Stats.currentLegAvg > p1Stats.currentLegAvg,
                },
                {
                  label: t('totalDarts'),
                  v1: String(p1Stats.dartsThrown),
                  v2: String(p2Stats.dartsThrown),
                  p1Win: false,
                  p2Win: false,
                },
                {
                  label: t('legDartsShort'),
                  v1: String(p1Stats.currentLegDarts),
                  v2: String(p2Stats.currentLegDarts),
                  p1Win: false,
                  p2Win: false,
                },
                {
                  label: t('tons'),
                  v1: String(p1Stats.tons),
                  v2: String(p2Stats.tons),
                  p1Win: p1Stats.tons > p2Stats.tons,
                  p2Win: p2Stats.tons > p1Stats.tons,
                },
                {
                  label: t('highTons'),
                  v1: String(p1Stats.highTons),
                  v2: String(p2Stats.highTons),
                  p1Win: p1Stats.highTons > p2Stats.highTons,
                  p2Win: p2Stats.highTons > p1Stats.highTons,
                },
                {
                  label: t('maxes'),
                  v1: String(p1Stats.maxes),
                  v2: String(p2Stats.maxes),
                  p1Win: p1Stats.maxes > p2Stats.maxes,
                  p2Win: p2Stats.maxes > p1Stats.maxes,
                },
                {
                  label: t('highestCheckout'),
                  v1: p1Stats.highestCheckout > 0 ? String(p1Stats.highestCheckout) : t('noCheckoutsYet'),
                  v2: p2Stats.highestCheckout > 0 ? String(p2Stats.highestCheckout) : t('noCheckoutsYet'),
                  p1Win: p1Stats.highestCheckout > p2Stats.highestCheckout && p1Stats.highestCheckout > 0,
                  p2Win: p2Stats.highestCheckout > p1Stats.highestCheckout && p2Stats.highestCheckout > 0,
                },
                {
                  label: t('bestLeg'),
                  v1: p1Stats.bestLegDarts !== null ? t('bestLegDarts', { count: p1Stats.bestLegDarts }) : t('noCheckoutsYet'),
                  v2: p2Stats.bestLegDarts !== null ? t('bestLegDarts', { count: p2Stats.bestLegDarts }) : t('noCheckoutsYet'),
                  p1Win: p1Stats.bestLegDarts !== null && (p2Stats.bestLegDarts === null || p1Stats.bestLegDarts < p2Stats.bestLegDarts),
                  p2Win: p2Stats.bestLegDarts !== null && (p1Stats.bestLegDarts === null || p2Stats.bestLegDarts < p1Stats.bestLegDarts),
                },
              ].map((row, i) => (
                <div
                  key={i}
                  className="py-3.5 sm:py-4 flex items-center justify-between gap-3 first:pt-2 last:pb-2"
                >
                  {/* Player 1 value */}
                  <div
                    className={`w-1/3 text-left font-mono text-xl sm:text-2xl font-black truncate tracking-tight ${
                      row.p1Win ? 'text-primary' : 'text-foreground'
                    }`}
                  >
                    {row.v1}
                  </div>

                  {/* Stat label in center */}
                  <div className="w-1/3 text-center flex flex-col items-center min-w-0 px-1">
                    <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-muted-foreground truncate max-w-full">
                      {row.label}
                    </span>
                  </div>

                  {/* Player 2 value */}
                  <div
                    className={`w-1/3 text-right font-mono text-xl sm:text-2xl font-black truncate tracking-tight ${
                      row.p2Win ? 'text-primary' : 'text-foreground'
                    }`}
                  >
                    {row.v2}
                  </div>
                </div>
              ))}
            </div>

            {/* Close footer button */}
            <div className="pt-4 border-t border-border/40">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowStats(false)}
                className="w-full h-11 sm:h-12 rounded-xl text-xs sm:text-sm font-bold border-border/60 hover:bg-muted/30"
              >
                {t('close')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
