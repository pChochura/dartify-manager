'use client';

import React, { useState, useEffect, useTransition, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Database } from '@/types/database';
import {
  recordThrowAction,
  undoLastThrowAction,
  finalizeMatchScorerAction,
  ThrowRow,
} from '@/app/match/actions';
import { getCheckoutGuide, validateDartThrow } from '@/domain/tournament/checkouts';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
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
  X
} from 'lucide-react';

type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type BoardRow = Database['public']['Tables']['boards']['Row'];
type TournamentRow = Database['public']['Tables']['tournaments']['Row'];

interface MatchScorerClientProps {
  initialMatch: MatchRow;
  tournament: TournamentRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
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
  board,
  initialThrows,
  backHref,
  returnHref,
  onMatchFinalized,
}: MatchScorerClientProps) {
  const t = useTranslations('MatchScorer');
  const router = useRouter();
  const [, startTransition] = useTransition();

  // Match state
  const [match, setMatch] = useState<MatchRow>(initialMatch);
  const [throws, setThrows] = useState<ThrowRow[]>(initialThrows);
  const legsToWin = match.legs_to_win ?? tournament.legs_to_win;

  // Input state
  const [inputScore, setInputScore] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fixed floating bust alert (zero layout shift)
  const [bustAlert, setBustAlert] = useState<{
    restoredScore: number;
    playerNickname: string;
  } | null>(null);

  // Leg Won overlay
  const [legWonData, setLegWonData] = useState<{
    winnerName: string;
    legNumber: number;
    checkoutScore: number;
  } | null>(null);

  // Match Victory celebration overlay
  const [matchWonData, setMatchWonData] = useState<{
    winnerName: string;
    winnerId: string;
    p1Legs: number;
    p2Legs: number;
  } | null>(() => {
    if (initialMatch.status === 'completed' && initialMatch.winner_id) {
      const winP = initialMatch.winner_id === player1?.id ? player1 : player2;
      return {
        winnerName: winP?.nickname || 'Champion',
        winnerId: initialMatch.winner_id,
        p1Legs: initialMatch.player1_legs_won,
        p2Legs: initialMatch.player2_legs_won,
      };
    }
    return null;
  });

  // History sheet state
  const [showHistory, setShowHistory] = useState(false);

  // Active Thrower Determination
  const activePlayerId = match.current_turn_player_id || match.player1_id;
  const isP1Active = activePlayerId === match.player1_id;
  const activePlayer = isP1Active ? player1 : player2;
  const activeScore = isP1Active ? match.player1_score : match.player2_score;

  // Real-time Supabase subscription
  useEffect(() => {
    const supabase = createClient();
    const channelId = `scorer_match_${match.id}_${Date.now()}`;

    const channel = supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `id=eq.${match.id}`,
        },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as MatchRow;
            setMatch(updated);
            if (updated.status === 'completed' && updated.winner_id) {
              const winP = updated.winner_id === player1?.id ? player1 : player2;
              setMatchWonData({
                winnerName: winP?.nickname || 'Champion',
                winnerId: updated.winner_id,
                p1Legs: updated.player1_legs_won,
                p2Legs: updated.player2_legs_won,
              });
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'throws',
          filter: `match_id=eq.${match.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newThrow = payload.new as ThrowRow;
            setThrows((prev) => [newThrow, ...prev.filter((th) => th.id !== newThrow.id)]);
          } else if (payload.eventType === 'DELETE') {
            const deleted = payload.old as { id: string };
            setThrows((prev) => prev.filter((th) => th.id !== deleted.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [match.id, player1, player2]);

  // Haptic feedback helper
  const triggerHaptic = (duration = 10) => {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(duration);
      } catch {
        // Ignore if unsupported
      }
    }
  };

  // Live calculation of remaining score preview
  const enteredNum = inputScore === '' ? null : parseInt(inputScore, 10);
  const previewCalculation = useMemo(() => {
    if (enteredNum === null || isNaN(enteredNum)) return null;
    return validateDartThrow(activeScore, enteredNum);
  }, [activeScore, enteredNum]);

  // Checkout hints
  const p1Checkout = getCheckoutGuide(match.player1_score);
  const p2Checkout = getCheckoutGuide(match.player2_score);

  // Keypad Handlers
  const handleDigitPress = (digit: string) => {
    triggerHaptic(10);
    setErrorMessage(null);
    if (inputScore.length >= 3) return;
    const nextVal = inputScore + digit;
    const num = parseInt(nextVal, 10);
    if (num > 180) return;
    setInputScore(nextVal);
  };

  const handleClear = () => {
    triggerHaptic(12);
    setInputScore('');
    setErrorMessage(null);
  };

  const handleBackspace = () => {
    triggerHaptic(8);
    setInputScore((prev) => prev.slice(0, -1));
    setErrorMessage(null);
  };

  const handleQuickScore = (val: number) => {
    triggerHaptic(12);
    setErrorMessage(null);
    setInputScore(val.toString());
  };

  // Submit Score Handler
  const handleSubmitScore = async () => {
    if (inputScore === '' || enteredNum === null || isSubmitting) return;

    if (enteredNum < 0 || enteredNum > 180) {
      setErrorMessage('Score must be between 0 and 180.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    triggerHaptic(15);

    const targetPlayerId = activePlayerId!;
    const scoreVal = enteredNum;
    setInputScore('');

    // Optimistic immediate UI update
    const validation = validateDartThrow(activeScore, scoreVal, false);
    const opponentId = isP1Active ? match.player2_id : match.player1_id;

    if (validation.isValid) {
      if (validation.isBust) {
        setMatch((prev) => ({
          ...prev,
          current_turn_player_id: opponentId,
        }));
      } else if (!validation.isWinningCheckout) {
        setMatch((prev) => ({
          ...prev,
          player1_score: isP1Active ? validation.scoreAfter : prev.player1_score,
          player2_score: !isP1Active ? validation.scoreAfter : prev.player2_score,
          current_turn_player_id: opponentId,
        }));
      }
    }

    try {
      const res = await recordThrowAction(match.id, targetPlayerId, scoreVal, false);

      if (res.error) {
        setErrorMessage(res.error);
        router.refresh();
      } else {
        // Authoritative server state update
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.newThrow) {
          setThrows((prev) => [res.newThrow!, ...prev.filter((th) => th.id !== res.newThrow!.id)]);
        }

        if (res.bust) {
          triggerHaptic(40);
          setBustAlert({
            restoredScore: res.restoredScore ?? activeScore,
            playerNickname: activePlayer?.nickname || 'Player',
          });
          setTimeout(() => setBustAlert(null), 2500);
        } else if (res.matchWon) {
          triggerHaptic(60);
          setMatchWonData({
            winnerName: activePlayer?.nickname || 'Champion',
            winnerId: targetPlayerId,
            p1Legs: res.player1LegsWon ?? match.player1_legs_won,
            p2Legs: res.player2LegsWon ?? match.player2_legs_won,
          });
        } else if (res.legWon) {
          triggerHaptic(30);
          setLegWonData({
            winnerName: activePlayer?.nickname || 'Player',
            legNumber: match.current_leg,
            checkoutScore: scoreVal,
          });
        }
      }
    } catch {
      setErrorMessage('Failed to record score. Please try again.');
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  // Manual Bust Handler
  const handleManualBust = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    triggerHaptic(30);

    const targetPlayerId = activePlayerId!;
    const opponentId = isP1Active ? match.player2_id : match.player1_id;
    setInputScore('');

    // Optimistic turn switch
    setMatch((prev) => ({
      ...prev,
      current_turn_player_id: opponentId,
    }));

    try {
      const res = await recordThrowAction(match.id, targetPlayerId, 0, true);
      if (res.error) {
        setErrorMessage(res.error);
        router.refresh();
      } else {
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.newThrow) {
          setThrows((prev) => [res.newThrow!, ...prev.filter((th) => th.id !== res.newThrow!.id)]);
        }
        setBustAlert({
          restoredScore: activeScore,
          playerNickname: activePlayer?.nickname || 'Player',
        });
        setTimeout(() => setBustAlert(null), 2500);
      }
    } catch {
      setErrorMessage('Failed to record bust.');
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  // Undo Handler
  const handleUndo = async () => {
    if (isUndoing || throws.length === 0) return;
    setIsUndoing(true);
    setErrorMessage(null);
    triggerHaptic(20);

    try {
      const res = await undoLastThrowAction(match.id);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        if (res.updatedMatch) {
          setMatch(res.updatedMatch);
        }
        if (res.undoneThrowId) {
          setThrows((prev) => prev.filter((th) => th.id !== res.undoneThrowId));
        }
        setLegWonData(null);
        setMatchWonData(null);
        setBustAlert(null);
        setInputScore('');
      }
    } catch {
      setErrorMessage('Failed to undo last throw.');
    } finally {
      setIsUndoing(false);
    }
  };

  // Finalize Match Handler
  const handleFinalizeMatch = async () => {
    if (!matchWonData || isFinalizing) return;
    setIsFinalizing(true);
    try {
      const res = await finalizeMatchScorerAction(match.id, matchWonData.winnerId);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        if (onMatchFinalized) {
          onMatchFinalized();
        } else {
          startTransition(() => {
            router.push(returnHref || `/dashboard/tournaments/${tournament.id}`);
          });
        }
      }
    } catch {
      setErrorMessage('Failed to finalize match.');
    } finally {
      setIsFinalizing(false);
    }
  };

  // Common dart turn score presets (organized into 5x2 grid for quick, zero-scroll access)
  const quickScorePresets = [26, 41, 45, 60, 81, 85, 100, 140, 180, 0];

  return (
    <div className="h-[100dvh] max-h-[100dvh] bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-y-auto sm:overflow-hidden font-sans">
      {/* FLOATING FIXED BUST NOTIFICATION (ZERO LAYOUT DISPLACEMENT) */}
      {bustAlert && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
          <div className="px-4 py-2 rounded-full bg-destructive text-destructive-foreground text-xs sm:text-sm font-bold shadow-lg flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>
              {t('bustTitle')} {t('bustAlert', { score: bustAlert.restoredScore })}
            </span>
          </div>
        </div>
      )}

      {/* 1. COMPACT INTENTIONAL HEADER */}
      <header className="h-13 sm:h-14 border-b border-border/70 bg-card/60 px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl text-xs sm:text-sm font-semibold hover:bg-muted/60 shrink-0 gap-1.5"
          >
            <Link href={backHref || `/dashboard/tournaments/${tournament.id}`}>
              <ArrowLeft className="w-4 h-4" />
              <span>
                {board ? t('board', { number: board.board_number }) : t('title')}
              </span>
            </Link>
          </Button>

          <span className="text-muted-foreground/40 text-xs sm:text-sm">•</span>

          <span className="text-xs sm:text-sm font-semibold text-muted-foreground truncate">
            {t('leg', { current: match.current_leg })} ({t('firstToLegs', { count: legsToWin })})
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Header Undo Button with throw counter */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isUndoing || throws.length === 0}
            onClick={handleUndo}
            className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold text-muted-foreground hover:text-foreground gap-1.5 disabled:opacity-40"
            title={t('undo')}
          >
            {isUndoing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">{t('undo')}</span>
            {throws.length > 0 && (
              <span className="text-[11px] font-mono font-bold opacity-80">
                ({throws.length})
              </span>
            )}
          </Button>

          {/* Throw History Button */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowHistory(true)}
            className="h-9 w-9 sm:h-10 sm:w-10 p-0 rounded-xl text-muted-foreground hover:text-foreground"
            title={t('history')}
          >
            <History className="w-4 h-4 sm:w-5 sm:h-5" />
          </Button>

          <LanguageSwitcher />
        </div>
      </header>

      {/* 2. DUAL PLAYER SCOREBOARD (HIGH CONTRAST, ZERO CLUTTER) */}
      <section className="px-3 pt-3 pb-2 flex-shrink-0 max-w-xl w-full mx-auto">
        <div className="grid grid-cols-2 gap-2.5">
          {/* PLAYER 1 CARD */}
          <div
            className={`rounded-2xl p-3 sm:p-4 flex flex-col justify-between transition-colors border ${
              isP1Active
                ? 'border-primary/80 bg-primary/5 shadow-sm'
                : 'border-border/60 bg-card/40 opacity-70'
            }`}
          >
            {/* Top row: Name & Turn Dot */}
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-bold text-xs sm:text-sm truncate">
                {player1?.nickname || 'Player 1'}
              </span>
              {isP1Active ? (
                <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
              ) : (
                <span className="w-2 h-2 shrink-0" />
              )}
            </div>

            {/* Remaining Score */}
            <div className="py-2.5 sm:py-3.5 text-center">
              <div
                className={`font-mono font-black text-4xl sm:text-5xl tracking-tight ${
                  isP1Active ? 'text-foreground' : 'text-muted-foreground/80'
                }`}
              >
                {match.player1_score}
              </div>
            </div>

            {/* Bottom Row: Legs Won & Stable Checkout Chip */}
            <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-border/40 text-xs">
              {/* Legs won dots */}
              <div className="flex items-center gap-1">
                {Array.from({ length: legsToWin }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2 h-2 rounded-full ${
                      idx < match.player1_legs_won
                        ? 'bg-primary'
                        : 'bg-muted-foreground/20'
                    }`}
                  />
                ))}
              </div>

              {/* Checkout route (or empty spacer to keep exact layout height) */}
              <div className="h-5 flex items-center justify-end">
                {p1Checkout ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                    {p1Checkout}
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground/40 font-mono">-</span>
                )}
              </div>
            </div>
          </div>

          {/* PLAYER 2 CARD */}
          <div
            className={`rounded-2xl p-3 sm:p-4 flex flex-col justify-between transition-colors border ${
              !isP1Active
                ? 'border-primary/80 bg-primary/5 shadow-sm'
                : 'border-border/60 bg-card/40 opacity-70'
            }`}
          >
            {/* Top row: Name & Turn Dot */}
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-bold text-xs sm:text-sm truncate">
                {player2?.nickname || 'Player 2'}
              </span>
              {!isP1Active ? (
                <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
              ) : (
                <span className="w-2 h-2 shrink-0" />
              )}
            </div>

            {/* Remaining Score */}
            <div className="py-2.5 sm:py-3.5 text-center">
              <div
                className={`font-mono font-black text-4xl sm:text-5xl tracking-tight ${
                  !isP1Active ? 'text-foreground' : 'text-muted-foreground/80'
                }`}
              >
                {match.player2_score}
              </div>
            </div>

            {/* Bottom Row: Legs Won & Stable Checkout Chip */}
            <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-border/40 text-xs">
              {/* Legs won dots */}
              <div className="flex items-center gap-1">
                {Array.from({ length: legsToWin }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2 h-2 rounded-full ${
                      idx < match.player2_legs_won
                        ? 'bg-primary'
                        : 'bg-muted-foreground/20'
                    }`}
                  />
                ))}
              </div>

              {/* Checkout route (or empty spacer to keep exact layout height) */}
              <div className="h-5 flex items-center justify-end">
                {p2Checkout ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-300 font-mono text-[10px] font-bold">
                    {p2Checkout}
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground/40 font-mono">-</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. INPUT DISPLAY & REAL-TIME PROJECTION */}
      <section className="px-3 flex-shrink-0 max-w-xl w-full mx-auto">
        <div className="h-14 sm:h-16 px-4 sm:px-5 rounded-2xl bg-card/80 border border-border/80 flex items-center justify-between gap-3 shadow-xs">
          {/* Current entered digits */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="font-mono font-black text-2xl sm:text-3xl md:text-4xl text-primary tracking-wide">
              {inputScore !== '' ? inputScore : <span className="text-muted-foreground/25">0</span>}
            </span>

            {/* Live calculation preview without layout shifts */}
            {previewCalculation && (
              <div className="flex items-center gap-1.5 text-xs sm:text-sm md:text-base font-mono font-bold truncate">
                {previewCalculation.isBust ? (
                  <span className="text-destructive px-2 py-0.5 rounded-md bg-destructive/10 border border-destructive/20">{t('bustTitle')}</span>
                ) : previewCalculation.isWinningCheckout ? (
                  <span className="text-emerald-400 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20">Checkout!</span>
                ) : (
                  <span className="text-muted-foreground">→ <strong className="text-foreground">{previewCalculation.scoreAfter}</strong></span>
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
          <div className="mt-1.5 px-3 py-1 rounded-lg bg-destructive/10 text-destructive text-xs font-semibold">
            {errorMessage}
          </div>
        )}
      </section>

      {/* 4. QUICK PRESET BUTTONS (LARGE 5x2 GRID, ZERO SCROLL) */}
      <section className="px-3 py-1.5 flex-shrink-0 max-w-xl w-full mx-auto">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {quickScorePresets.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => handleQuickScore(val)}
              className={`h-10 sm:h-12 md:h-13 rounded-xl sm:rounded-2xl text-xs sm:text-sm md:text-base font-mono font-bold transition-all border flex items-center justify-center active:scale-[0.97] ${
                inputScore === val.toString()
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-border/70 bg-card/60 hover:bg-card/90 text-foreground hover:border-border'
              }`}
            >
              {val}
            </button>
          ))}
        </div>
      </section>

      {/* 5. TACTILE NUMERIC KEYPAD & SUBMIT BUTTON (RESPONSIVE REACHABLE TARGETS) */}
      <section className="flex-1 px-3 pb-3 flex flex-col justify-end gap-2 sm:gap-2.5 max-w-xl w-full mx-auto">
        {/* 3x4 Keypad Grid */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 flex-1 max-h-[240px] sm:max-h-[300px] md:max-h-[340px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isSubmitting}
              onClick={() => handleDigitPress(digit)}
              className="h-full min-h-[48px] sm:min-h-[58px] md:min-h-[66px] rounded-xl sm:rounded-2xl bg-card hover:bg-card/80 active:bg-muted/80 active:scale-[0.98] border border-border/70 font-mono font-black text-xl sm:text-2xl md:text-3xl text-foreground flex items-center justify-center transition-transform shadow-xs"
            >
              {digit}
            </button>
          ))}

          {/* Bottom row: Manual Bust, 0, Backspace */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleManualBust}
            className="h-full min-h-[48px] sm:min-h-[58px] md:min-h-[66px] rounded-xl sm:rounded-2xl bg-destructive/10 hover:bg-destructive/15 active:scale-[0.98] border border-destructive/20 font-bold text-xs sm:text-sm uppercase text-destructive flex items-center justify-center transition-transform"
          >
            {t('manualBust')}
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleDigitPress('0')}
            className="h-full min-h-[48px] sm:min-h-[58px] md:min-h-[66px] rounded-xl sm:rounded-2xl bg-card hover:bg-card/80 active:bg-muted/80 active:scale-[0.98] border border-border/70 font-mono font-black text-xl sm:text-2xl md:text-3xl text-foreground flex items-center justify-center transition-transform shadow-xs"
          >
            0
          </button>

          <button
            type="button"
            disabled={isSubmitting || inputScore === ''}
            onClick={handleBackspace}
            className="h-full min-h-[48px] sm:min-h-[58px] md:min-h-[66px] rounded-xl sm:rounded-2xl bg-muted/20 hover:bg-muted/40 active:scale-[0.98] border border-border/60 text-foreground flex items-center justify-center transition-transform disabled:opacity-40"
          >
            <Delete className="w-5 h-5 sm:w-6 sm:h-6 text-muted-foreground" />
          </button>
        </div>

        {/* Full-width Submit Button */}
        <Button
          type="button"
          disabled={isSubmitting || inputScore === ''}
          onClick={handleSubmitScore}
          className="h-12 sm:h-14 md:h-15 rounded-xl sm:rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm sm:text-base md:text-lg uppercase tracking-wider flex items-center justify-center gap-2.5 active:scale-[0.99] transition-transform shadow-md"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
              <span>{t('submitting')}</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" />
              <span>{t('submitScore')}</span>
            </>
          )}
        </Button>
      </section>

      {/* 6. LEG WON MODAL (CALM & INTENTIONAL) */}
      {legWonData && !matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-xs w-full p-6 rounded-2xl bg-card border border-emerald-500/30 shadow-xl flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Check className="w-6 h-6 stroke-[3]" />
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

            <div className="px-3 py-1.5 rounded-xl bg-background border border-border font-mono font-bold text-xs text-muted-foreground">
              {player1?.nickname} {match.player1_legs_won} - {match.player2_legs_won} {player2?.nickname}
            </div>

            <Button
              type="button"
              onClick={() => setLegWonData(null)}
              className="w-full h-11 sm:h-12 rounded-xl sm:rounded-2xl font-bold text-sm bg-emerald-600 hover:bg-emerald-500 text-white gap-2 shadow-md active:scale-[0.99] transition-all"
            >
              <span>{t('nextLegBtn')}</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* 7. MATCH VICTORY OVERLAY & FINALIZE */}
      {matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-6 sm:p-7 rounded-3xl bg-card border border-amber-500/40 shadow-xl flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Trophy className="w-8 h-8" />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-400">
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
            <div className="grid grid-cols-2 gap-2 w-full pt-1">
              <div className="p-2.5 rounded-xl bg-background border border-border flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('totalDarts')}
                </span>
                <span className="font-mono font-black text-base text-foreground mt-0.5">
                  {throws.length * 3}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-background border border-border flex flex-col items-center">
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
              className="w-full h-12 sm:h-13 rounded-xl sm:rounded-2xl font-bold text-sm sm:text-base bg-primary hover:bg-primary/90 text-primary-foreground flex items-center justify-center gap-2 mt-1 shadow-md active:scale-[0.99] transition-all"
            >
              {isFinalizing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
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
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-xs h-full bg-card border-l border-border p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-border/60">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-sm">{t('historyTitle')}</h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowHistory(false)}
                className="h-7 w-7 p-0 rounded-lg"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar py-3 flex flex-col gap-2">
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
                      className="p-2.5 rounded-xl bg-background border border-border/60 flex items-center justify-between text-xs font-mono"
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
                          <span className="text-[10px] text-destructive font-bold">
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

            <div className="pt-2 border-t border-border/60">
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
    </div>
  );
}
