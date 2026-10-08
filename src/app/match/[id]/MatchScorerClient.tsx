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
import { getCheckoutGuide, validateDartThrow } from '@/lib/tournament/checkouts';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Trophy,
  ArrowLeft,
  RotateCcw,
  Delete,
  Check,
  Target,
  AlertTriangle,
  History,
  Sparkles,
  ChevronRight,
  Award,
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
}

export function MatchScorerClient({
  initialMatch,
  tournament,
  player1,
  player2,
  board,
  initialThrows,
}: MatchScorerClientProps) {
  const t = useTranslations('MatchScorer');
  const router = useRouter();
  const [, startTransition] = useTransition();

  // Match state
  const [match, setMatch] = useState<MatchRow>(initialMatch);
  const [throws, setThrows] = useState<ThrowRow[]>(initialThrows);

  // Input state
  const [inputScore, setInputScore] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Bust banner feedback
  const [bustAlert, setBustAlert] = useState<{
    show: boolean;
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
    triggerHaptic(12);
    setErrorMessage(null);
    if (inputScore.length >= 3) return;
    const nextVal = inputScore + digit;
    const num = parseInt(nextVal, 10);
    if (num > 180) return; // Disallow entering scores over 180 directly
    setInputScore(nextVal);
  };

  const handleClear = () => {
    triggerHaptic(15);
    setInputScore('');
    setErrorMessage(null);
  };

  const handleBackspace = () => {
    triggerHaptic(10);
    setInputScore((prev) => prev.slice(0, -1));
    setErrorMessage(null);
  };

  const handleQuickScore = (val: number) => {
    triggerHaptic(15);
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
    triggerHaptic(20);

    const targetPlayerId = activePlayerId!;
    const scoreVal = enteredNum;

    try {
      const res = await recordThrowAction(match.id, targetPlayerId, scoreVal, false);

      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setInputScore('');

        if (res.bust) {
          triggerHaptic(50);
          setBustAlert({
            show: true,
            restoredScore: res.restoredScore ?? activeScore,
            playerNickname: activePlayer?.nickname || 'Player',
          });
          setTimeout(() => setBustAlert(null), 3500);
        } else if (res.matchWon) {
          triggerHaptic(80);
          setMatchWonData({
            winnerName: activePlayer?.nickname || 'Champion',
            winnerId: targetPlayerId,
            p1Legs: res.player1LegsWon ?? match.player1_legs_won,
            p2Legs: res.player2LegsWon ?? match.player2_legs_won,
          });
        } else if (res.legWon) {
          triggerHaptic(40);
          setLegWonData({
            winnerName: activePlayer?.nickname || 'Player',
            legNumber: match.current_leg,
            checkoutScore: scoreVal,
          });
        }
      }
    } catch {
      setErrorMessage('Failed to record score. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Manual Bust Handler
  const handleManualBust = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    triggerHaptic(40);

    const targetPlayerId = activePlayerId!;
    try {
      const res = await recordThrowAction(match.id, targetPlayerId, 0, true);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setInputScore('');
        setBustAlert({
          show: true,
          restoredScore: activeScore,
          playerNickname: activePlayer?.nickname || 'Player',
        });
        setTimeout(() => setBustAlert(null), 3500);
      }
    } catch {
      setErrorMessage('Failed to record bust.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Undo Handler
  const handleUndo = async () => {
    if (isUndoing || throws.length === 0) return;
    setIsUndoing(true);
    setErrorMessage(null);
    triggerHaptic(25);

    try {
      const res = await undoLastThrowAction(match.id);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        // Dismiss any active overlays on undo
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

  // Finalize Match Handler (Board release & bracket advancement)
  const handleFinalizeMatch = async () => {
    if (!matchWonData || isFinalizing) return;
    setIsFinalizing(true);
    try {
      const res = await finalizeMatchScorerAction(match.id, matchWonData.winnerId);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        startTransition(() => {
          router.push(`/dashboard/tournaments/${tournament.id}`);
        });
      }
    } catch {
      setErrorMessage('Failed to finalize match.');
    } finally {
      setIsFinalizing(false);
    }
  };

  // Quick Score Presets
  const quickScorePresets = [0, 26, 41, 45, 60, 81, 85, 100, 140, 180];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none overflow-x-hidden">
      {/* 1. TOP STATUS HEADER */}
      <header className="border-b border-border/70 bg-card/70 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3 sticky top-0 z-40">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 rounded-xl hover:bg-muted/60 shrink-0"
          >
            <Link href={`/dashboard/tournaments/${tournament.id}`} title={t('returnToHub')}>
              <ArrowLeft className="w-4 h-4 text-muted-foreground" />
            </Link>
          </Button>

          {board ? (
            <Badge
              variant="outline"
              className="bg-amber-500/10 text-amber-400 border-amber-500/30 font-black font-mono text-xs px-2.5 py-0.5 rounded-lg shrink-0 flex items-center gap-1.5"
            >
              <Target className="w-3 h-3 text-amber-400" />
              <span>{t('board', { number: board.board_number })}</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-[10px] text-muted-foreground border-border/60 shrink-0"
            >
              {t('noBoard')}
            </Badge>
          )}

          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold truncate max-w-[140px] sm:max-w-[220px]">
              {tournament.name}
            </span>
            <span className="text-[10px] font-mono text-muted-foreground truncate">
              {t('roundMatch', { round: match.round, order: match.match_order })} • {tournament.game_mode} DO
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge
            variant="outline"
            className="bg-emerald-500/10 text-emerald-400 border-emerald-500/25 text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="hidden sm:inline">{t('liveConnected')}</span>
          </Badge>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowHistory(true)}
            className="h-8 px-2.5 rounded-xl border-border/70 text-xs gap-1.5 hover:bg-muted/50"
          >
            <History className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="hidden sm:inline">{t('history')}</span>
            <span className="font-mono text-[11px] font-bold text-muted-foreground">
              ({throws.length})
            </span>
          </Button>

          <LanguageSwitcher />
        </div>
      </header>

      {/* 2. MAIN SCORING ARENA */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-3 sm:px-4 py-3 flex flex-col justify-between gap-3">
        {/* MATCH PROGRESS BAR */}
        <div className="flex items-center justify-between px-2 text-xs font-bold text-muted-foreground">
          <span>
            {t('leg', { current: match.current_leg })} • {t('firstToLegs', { count: tournament.legs_to_win })}
          </span>
          <span className="font-mono">
            {player1?.nickname || 'P1'} ({match.player1_legs_won}) vs ({match.player2_legs_won}) {player2?.nickname || 'P2'}
          </span>
        </div>

        {/* BUST ALERT BANNER */}
        {bustAlert && bustAlert.show && (
          <div className="animate-in fade-in zoom-in-95 duration-200 p-3.5 rounded-2xl bg-destructive/15 border-2 border-destructive/40 text-destructive flex items-center justify-between gap-3 shadow-lg shadow-destructive/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-destructive/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-destructive animate-bounce" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-black text-sm tracking-wide uppercase">
                  {t('bustTitle')}
                </span>
                <span className="text-xs font-semibold text-destructive/90 truncate">
                  {t('bustAlert', { score: bustAlert.restoredScore })}
                </span>
              </div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setBustAlert(null)}
              className="h-7 w-7 p-0 rounded-lg text-destructive hover:bg-destructive/20"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        )}

        {/* ERROR MESSAGE CALLOUT */}
        {errorMessage && (
          <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center justify-between gap-2">
            <span className="font-semibold">{errorMessage}</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setErrorMessage(null)}
              className="h-6 w-6 p-0 rounded-md"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
        )}

        {/* 3. DUAL PLAYER BOARDS (LARGE & HIGH-CONTRAST) */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {/* PLAYER 1 CARD */}
          <div
            className={`relative rounded-3xl p-3.5 sm:p-5 flex flex-col justify-between transition-all duration-200 border-2 ${
              isP1Active
                ? 'border-primary bg-primary/10 shadow-lg shadow-primary/10 ring-2 ring-primary/30'
                : 'border-border/60 bg-card/40 opacity-75'
            }`}
          >
            {/* Header / Active Indicator */}
            <div className="flex items-center justify-between gap-1 mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-black text-sm sm:text-base tracking-tight truncate">
                  {player1 ? player1.nickname : 'Player 1'}
                </span>
                {player1?.seed_number && (
                  <span className="text-[10px] font-mono text-muted-foreground font-bold shrink-0">
                    #{player1.seed_number}
                  </span>
                )}
              </div>

              {isP1Active ? (
                <Badge className="bg-primary text-primary-foreground font-black text-[9px] px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                  <span>{t('throwing')}</span>
                </Badge>
              ) : (
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  {t('waiting')}
                </span>
              )}
            </div>

            {/* Huge Remaining Score */}
            <div className="my-auto py-2 flex flex-col items-center justify-center text-center">
              <span className="font-mono font-black text-4xl sm:text-6xl tracking-tight text-foreground drop-shadow-sm">
                {match.player1_score}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
                {t('ptsRemaining')}
              </span>
            </div>

            {/* Footer: Legs Won & Checkout Guide */}
            <div className="pt-2 border-t border-border/40 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-muted-foreground text-[11px]">{t('legsWon', { count: match.player1_legs_won })}</span>
                <div className="flex items-center gap-1">
                  {Array.from({ length: tournament.legs_to_win }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-2.5 h-2.5 rounded-full transition-all ${
                        idx < match.player1_legs_won
                          ? 'bg-primary ring-2 ring-primary/30'
                          : 'bg-muted-foreground/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Checkout Guide Pill */}
              {p1Checkout && (
                <div className="mt-1 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[11px] font-bold text-center truncate shadow-2xs">
                  🎯 {p1Checkout}
                </div>
              )}
            </div>
          </div>

          {/* PLAYER 2 CARD */}
          <div
            className={`relative rounded-3xl p-3.5 sm:p-5 flex flex-col justify-between transition-all duration-200 border-2 ${
              !isP1Active
                ? 'border-primary bg-primary/10 shadow-lg shadow-primary/10 ring-2 ring-primary/30'
                : 'border-border/60 bg-card/40 opacity-75'
            }`}
          >
            {/* Header / Active Indicator */}
            <div className="flex items-center justify-between gap-1 mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-black text-sm sm:text-base tracking-tight truncate">
                  {player2 ? player2.nickname : 'Player 2'}
                </span>
                {player2?.seed_number && (
                  <span className="text-[10px] font-mono text-muted-foreground font-bold shrink-0">
                    #{player2.seed_number}
                  </span>
                )}
              </div>

              {!isP1Active ? (
                <Badge className="bg-primary text-primary-foreground font-black text-[9px] px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                  <span>{t('throwing')}</span>
                </Badge>
              ) : (
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  {t('waiting')}
                </span>
              )}
            </div>

            {/* Huge Remaining Score */}
            <div className="my-auto py-2 flex flex-col items-center justify-center text-center">
              <span className="font-mono font-black text-4xl sm:text-6xl tracking-tight text-foreground drop-shadow-sm">
                {match.player2_score}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
                {t('ptsRemaining')}
              </span>
            </div>

            {/* Footer: Legs Won & Checkout Guide */}
            <div className="pt-2 border-t border-border/40 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-muted-foreground text-[11px]">{t('legsWon', { count: match.player2_legs_won })}</span>
                <div className="flex items-center gap-1">
                  {Array.from({ length: tournament.legs_to_win }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-2.5 h-2.5 rounded-full transition-all ${
                        idx < match.player2_legs_won
                          ? 'bg-primary ring-2 ring-primary/30'
                          : 'bg-muted-foreground/30'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Checkout Guide Pill */}
              {p2Checkout && (
                <div className="mt-1 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[11px] font-bold text-center truncate shadow-2xs">
                  🎯 {p2Checkout}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4. CURRENT SCORE INPUT DISPLAY & PROJECTION */}
        <div className="p-3 rounded-2xl bg-card/60 border border-border/70 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-bold uppercase text-muted-foreground tracking-wider shrink-0">
              {t('enterScore')}:
            </span>
            <div className="h-10 min-w-[70px] px-3 rounded-xl bg-background border border-border flex items-center justify-center font-mono font-black text-2xl tracking-wide text-primary">
              {inputScore !== '' ? inputScore : <span className="text-muted-foreground/40">_</span>}
            </div>
          </div>

          {/* Real-time Projected Score / Bust Warning */}
          {previewCalculation && (
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold shrink-0 truncate">
              {previewCalculation.isBust ? (
                <Badge variant="destructive" className="font-bold text-xs uppercase px-2 py-0.5 animate-pulse">
                  {t('bustTitle')}
                </Badge>
              ) : previewCalculation.isWinningCheckout ? (
                <Badge className="bg-emerald-500 text-white font-bold text-xs px-2 py-0.5 animate-bounce">
                  🎯 {t('checkout')}!
                </Badge>
              ) : (
                <span className="text-muted-foreground">
                  {t('scoreWillBe', { score: previewCalculation.scoreAfter })}
                </span>
              )}
            </div>
          )}

          {/* Quick Clear Button */}
          {inputScore !== '' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="h-8 px-2 rounded-xl text-xs font-bold text-muted-foreground hover:text-foreground shrink-0"
            >
              {t('clear')}
            </Button>
          )}
        </div>

        {/* 5. QUICK PRESET BUTTONS (POPULAR ROUND SCORES) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {quickScorePresets.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => handleQuickScore(val)}
              className={`h-8 min-w-[36px] px-2 rounded-xl text-xs font-mono font-bold transition-all shrink-0 border ${
                inputScore === val.toString()
                  ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                  : 'border-border/70 bg-card/50 hover:bg-card/90 text-foreground'
              }`}
            >
              {val}
            </button>
          ))}
        </div>

        {/* 6. TOUCH NUMERIC KEYPAD (3x4 GRID) */}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isSubmitting}
              onClick={() => handleDigitPress(digit)}
              className="h-13 sm:h-14 rounded-2xl bg-card hover:bg-card/80 active:bg-primary/20 active:scale-[0.98] border border-border/80 font-mono font-extrabold text-xl sm:text-2xl text-foreground flex items-center justify-center transition-all shadow-xs"
            >
              {digit}
            </button>
          ))}

          {/* Bottom row: Manual Bust, 0, Backspace */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleManualBust}
            className="h-13 sm:h-14 rounded-2xl bg-destructive/10 hover:bg-destructive/20 active:scale-[0.98] border border-destructive/30 font-bold text-xs uppercase text-destructive flex items-center justify-center transition-all shadow-xs"
          >
            {t('manualBust')}
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleDigitPress('0')}
            className="h-13 sm:h-14 rounded-2xl bg-card hover:bg-card/80 active:bg-primary/20 active:scale-[0.98] border border-border/80 font-mono font-extrabold text-xl sm:text-2xl text-foreground flex items-center justify-center transition-all shadow-xs"
          >
            0
          </button>

          <button
            type="button"
            disabled={isSubmitting || inputScore === ''}
            onClick={handleBackspace}
            className="h-13 sm:h-14 rounded-2xl bg-muted/30 hover:bg-muted/50 active:scale-[0.98] border border-border/70 text-foreground flex items-center justify-center transition-all shadow-xs disabled:opacity-40"
          >
            <Delete className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* 7. BOTTOM ACTION BUTTONS: UNDO & SUBMIT */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          {/* UNDO BUTTON */}
          <Button
            type="button"
            variant="outline"
            disabled={isUndoing || isSubmitting || throws.length === 0}
            onClick={handleUndo}
            className="col-span-1 h-13 rounded-2xl border-border/80 flex flex-col items-center justify-center gap-0.5 font-bold text-xs shadow-xs hover:bg-muted/40"
          >
            {isUndoing ? (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            ) : (
              <RotateCcw className="w-4 h-4 text-muted-foreground" />
            )}
            <span className="text-[10px] uppercase font-bold">{t('undo')}</span>
          </Button>

          {/* SUBMIT BUTTON */}
          <Button
            type="button"
            disabled={isSubmitting || inputScore === ''}
            onClick={handleSubmitScore}
            className="col-span-3 h-13 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-primary/20 active:scale-[0.99] transition-all"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>{t('submitting')}</span>
              </>
            ) : (
              <>
                <Check className="w-5 h-5 stroke-[3]" />
                <span>{t('submitScore')}</span>
              </>
            )}
          </Button>
        </div>
      </main>

      {/* 8. LEG WON MODAL */}
      {legWonData && !matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-sm w-full p-6 rounded-3xl bg-card border-2 border-emerald-500/40 shadow-2xl flex flex-col items-center text-center gap-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-8 h-8 animate-spin" />
            </div>

            <div className="flex flex-col gap-1">
              <h3 className="text-2xl font-black tracking-tight text-foreground">
                {t('legWonTitle')}
              </h3>
              <p className="text-sm font-semibold text-muted-foreground">
                {t('legWonSubtitle', {
                  player: legWonData.winnerName,
                  leg: legWonData.legNumber,
                })}
              </p>
            </div>

            <div className="px-4 py-2 rounded-2xl bg-background border border-border text-center font-mono font-bold text-sm">
              Score: {player1?.nickname} {match.player1_legs_won} - {match.player2_legs_won} {player2?.nickname}
            </div>

            <Button
              type="button"
              onClick={() => setLegWonData(null)}
              className="w-full h-11 rounded-2xl font-bold bg-emerald-600 hover:bg-emerald-500 text-white gap-2"
            >
              <span>{t('nextLegBtn')}</span>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* 9. MATCH VICTORY OVERLAY & FINALIZE (BOARD RELEASE & BRACKET ADVANCE) */}
      {matchWonData && (
        <div className="fixed inset-0 z-50 bg-background/90 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="max-w-md w-full p-6 sm:p-8 rounded-3xl bg-gradient-to-b from-card via-card to-background border-2 border-amber-500/50 shadow-2xl shadow-amber-500/10 flex flex-col items-center text-center gap-5 animate-in fade-in zoom-in-95 duration-300">
            <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border-2 border-amber-500/40 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-500/20 animate-bounce">
              <Trophy className="w-10 h-10 text-amber-400" />
            </div>

            <div className="flex flex-col gap-1.5">
              <Badge className="bg-amber-500 text-black font-black uppercase tracking-widest text-[10px] mx-auto px-3 py-0.5 rounded-full">
                {t('victoryTitle')}
              </Badge>
              <h2 className="text-3xl font-black tracking-tight text-foreground mt-1">
                {matchWonData.winnerName}
              </h2>
              <p className="text-sm font-semibold text-muted-foreground">
                {t('victorySubtitle', {
                  player: matchWonData.winnerName,
                  score: `${matchWonData.p1Legs} - ${matchWonData.p2Legs}`,
                })}
              </p>
            </div>

            {/* Match Stats Summary */}
            <div className="grid grid-cols-2 gap-3 w-full">
              <div className="p-3 rounded-2xl bg-background border border-border/70 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('totalDarts')}
                </span>
                <span className="font-mono font-black text-lg text-foreground mt-0.5">
                  {throws.length * 3}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-background border border-border/70 flex flex-col items-center">
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t('avgPerTurn')}
                </span>
                <span className="font-mono font-black text-lg text-primary mt-0.5">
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
              className="w-full h-12 rounded-2xl font-black text-sm bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-white shadow-lg shadow-amber-500/25 flex items-center justify-center gap-2"
            >
              {isFinalizing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('finalizing')}</span>
                </>
              ) : (
                <>
                  <Award className="w-4 h-4" />
                  <span>{t('finalizeMatchBtn')}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* 10. THROW HISTORY DRAWER / MODAL */}
      {showHistory && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex justify-end">
          <div className="w-full max-w-sm h-full bg-card border-l border-border p-5 flex flex-col justify-between animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-border/60">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-base">{t('historyTitle')}</h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowHistory(false)}
                className="h-8 w-8 p-0 rounded-xl"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar py-4 flex flex-col gap-2">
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
                      className="p-3 rounded-2xl bg-background/70 border border-border/60 flex items-center justify-between text-xs font-mono"
                    >
                      <div className="flex flex-col">
                        <span className="font-sans font-bold text-foreground">
                          {thrower?.nickname || 'Player'}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          Leg {th.leg_number} • Round {th.round_number}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {th.is_bust ? (
                          <Badge variant="destructive" className="text-[10px] px-1.5 py-0.5">
                            BUST
                          </Badge>
                        ) : (
                          <span className="font-black text-sm text-primary">
                            +{th.points_scored}
                          </span>
                        )}
                        <span className="text-muted-foreground font-semibold">
                          ({th.score_after} rem)
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-3 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowHistory(false)}
                className="w-full rounded-xl text-xs font-semibold"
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
