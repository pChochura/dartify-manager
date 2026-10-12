'use client';

import React, { useState, useEffect, useTransition, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { Database } from '@/types/database';
import { verifyBoardPinAction, startMatchAction, revokeBoardSessionAction, ThrowRow } from '@/app/match/actions';
import { MatchScorerClient } from '@/features/match-scorer/MatchScorerClient';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Target,
  Lock,
  AlertCircle,
  Loader2,
  Delete,
  Clock,
  Play,
  AlertTriangle,
} from 'lucide-react';

type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type TournamentRow = Database['public']['Tables']['tournaments']['Row'];

interface BoardPanelClientProps {
  initialBoard: BoardRow;
  tournament: TournamentRow;
  initialMatch: MatchRow | null;
  initialPlayer1: PlayerRow | null;
  initialPlayer2: PlayerRow | null;
  initialThrows: ThrowRow[];
  isInitiallyUnlocked?: boolean;
  initialPinVersion?: number;
  isOrganizer?: boolean;
}

export function BoardPanelClient({
  initialBoard,
  tournament,
  initialMatch,
  initialPlayer1,
  initialPlayer2,
  initialThrows,
  isInitiallyUnlocked = false,
  initialPinVersion = 1,
  isOrganizer = false,
}: BoardPanelClientProps) {
  const t = useTranslations('Tournament.boardPanel');
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [board, setBoard] = useState<BoardRow>(initialBoard);
  const [currentMatch, setCurrentMatch] = useState<MatchRow | null>(initialMatch);
  const [player1, setPlayer1] = useState<PlayerRow | null>(initialPlayer1);
  const [player2, setPlayer2] = useState<PlayerRow | null>(initialPlayer2);
  const [throws, setThrows] = useState<ThrowRow[]>(initialThrows);

  useEffect(() => {
    setBoard(initialBoard);
  }, [initialBoard]);

  useEffect(() => {
    setCurrentMatch(initialMatch);
  }, [initialMatch]);

  useEffect(() => {
    setPlayer1(initialPlayer1);
  }, [initialPlayer1]);

  useEffect(() => {
    setPlayer2(initialPlayer2);
  }, [initialPlayer2]);

  useEffect(() => {
    setThrows(initialThrows);
  }, [initialThrows]);

  // Authentication & PIN State
  const storageKey = `dartify_board_unlocked_${board.id}`;
  const versionKey = `dartify_board_pin_version_${board.id}`;

  const [activePinVersion, setActivePinVersion] = useState<number>(initialPinVersion);
  const [isPinRevoked, setIsPinRevoked] = useState<boolean>(false);

  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    if (isOrganizer) return true;
    if (isInitiallyUnlocked) return true;
    if (typeof window !== 'undefined') {
      const storedVersion = localStorage.getItem(versionKey) || sessionStorage.getItem(versionKey);
      if (storedVersion && Number(storedVersion) === initialPinVersion) {
        return (
          sessionStorage.getItem(storageKey) === 'true' ||
          Boolean(localStorage.getItem(storageKey))
        );
      }
    }
    return false;
  });

  const [enteredPin, setEnteredPin] = useState<string>('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isStartingMatch, setIsStartingMatch] = useState(false);

  // Keypad Handlers
  const handleDigit = useCallback(
    (digit: string) => {
      if (enteredPin.length < 4) {
        setPinError(null);
        setEnteredPin((prev) => prev + digit);
      }
    },
    [enteredPin]
  );

  const handleDelete = useCallback(() => {
    setPinError(null);
    setEnteredPin((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setPinError(null);
    setEnteredPin('');
  }, []);

  // Physical keyboard support on PIN screen
  useEffect(() => {
    if (isUnlocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleDelete();
      } else if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') {
        handleClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isUnlocked, handleDigit, handleDelete, handleClear]);

  // Automatic verification on 4 digits
  useEffect(() => {
    if (isUnlocked || enteredPin.length !== 4) return;

    let isSubscribed = true;
    const verifyPin = async () => {
      setIsVerifying(true);
      setPinError(null);

      try {
        const result = await verifyBoardPinAction(board.id, enteredPin);
        if (!isSubscribed) return;

        if (result.success) {
          const newVer = result.pinVersion || activePinVersion;
          if (typeof window !== 'undefined') {
            sessionStorage.setItem(storageKey, 'true');
            sessionStorage.setItem(versionKey, String(newVer));
            localStorage.setItem(storageKey, Date.now().toString());
            localStorage.setItem(versionKey, String(newVer));
          }
          setActivePinVersion(newVer);
          setIsPinRevoked(false);
          setIsUnlocked(true);
        } else {
          setPinError(t('invalidPin'));
          setIsShaking(true);
          setTimeout(() => {
            if (isSubscribed) {
              setIsShaking(false);
              setEnteredPin('');
            }
          }, 700);
        }
      } catch {
        if (isSubscribed) {
          setPinError(t('invalidPin'));
          setEnteredPin('');
        }
      } finally {
        if (isSubscribed) {
          setIsVerifying(false);
        }
      }
    };

    verifyPin();

    return () => {
      isSubscribed = false;
    };
  }, [enteredPin, isUnlocked, board.id, storageKey, versionKey, activePinVersion, t]);

  // Lock station action
  const handleLockStation = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(storageKey);
      sessionStorage.removeItem(versionKey);
      localStorage.removeItem(storageKey);
      localStorage.removeItem(versionKey);
    }
    revokeBoardSessionAction(board.id);
    setEnteredPin('');
    setPinError(null);
    setIsUnlocked(false);
  };

  // Start match action (transition from calling to in_progress)
  const handleStartMatch = async () => {
    if (!currentMatch || isStartingMatch) return;
    setIsStartingMatch(true);
    try {
      await startMatchAction(currentMatch.id);
      setCurrentMatch((prev) => (prev ? { ...prev, status: 'in_progress' } : null));
      setBoard((prev) => ({ ...prev, status: 'active' }));
    } catch (err) {
      console.error('Failed to start match:', err);
    } finally {
      setIsStartingMatch(false);
    }
  };

  // Real-time listener for board and match changes
  useEffect(() => {
    const supabase = createClient();

    // 1. Listen for changes on this physical board
    const boardChannel = supabase
      .channel(`station_board_${board.id}_${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'boards',
          filter: `id=eq.${board.id}`,
        },
        async (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as BoardRow;
            setBoard(updated);

            // IMMEDIATE REVOCATION CHECK:
            // If the organizer generated a new PIN, updated.pin_version is incremented!
            if (updated.pin_version && updated.pin_version !== activePinVersion) {
              setIsUnlocked(false);
              setIsPinRevoked(true);
              setActivePinVersion(updated.pin_version);
              setEnteredPin('');
              setPinError(null);
              if (typeof window !== 'undefined') {
                sessionStorage.removeItem(storageKey);
                sessionStorage.removeItem(versionKey);
                localStorage.removeItem(storageKey);
                localStorage.removeItem(versionKey);
              }
              revokeBoardSessionAction(board.id);
              return;
            }

            // If match ID changed or assigned, fetch new match
            if (updated.current_match_id !== currentMatch?.id) {
              startTransition(() => {
                router.refresh();
              });
            }
          }
        }
      )
      .subscribe();

    // 2. Listen for changes to current match if active
    let matchChannel: ReturnType<typeof supabase.channel> | null = null;
    if (currentMatch) {
      matchChannel = supabase
        .channel(`station_match_${currentMatch.id}_${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'matches',
            filter: `id=eq.${currentMatch.id}`,
          },
          (payload) => {
            if (payload.eventType === 'UPDATE') {
              const updated = payload.new as MatchRow;
              setCurrentMatch(updated);
              if (updated.status === 'completed') {
                startTransition(() => {
                  router.refresh();
                });
              }
            }
          }
        )
        .subscribe();
    }

    return () => {
      supabase.removeChannel(boardChannel);
      if (matchChannel) {
        supabase.removeChannel(matchChannel);
      }
    };
  }, [board.id, currentMatch, activePinVersion, storageKey, versionKey, router]);

  // ---------------------------------------------------------------------------
  // SCREEN 1: PIN KEYPAD SCREEN (LOCKED)
  // ---------------------------------------------------------------------------
  if (!isUnlocked) {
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

  // ---------------------------------------------------------------------------
  // SCREEN 2: ACTIVE MATCH ON THIS BOARD (IN_PROGRESS OR CALLING)
  // ---------------------------------------------------------------------------
  if (currentMatch && (currentMatch.status === 'in_progress' || currentMatch.status === 'calling')) {
    const isCalling = currentMatch.status === 'calling';

    return (
      <div className="relative min-h-[100dvh] flex flex-col bg-background text-foreground">
        {/* Calling Top Banner if match was called and not yet started */}
        {isCalling && (
          <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-b border-amber-500/30 px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
              <span className="font-bold text-amber-300">
                {t('callingBanner', {
                  p1: player1?.nickname || t('playerFallback1'),
                  p2: player2?.nickname || t('playerFallback2'),
                })}
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={handleStartMatch}
              disabled={isStartingMatch}
              className="h-8 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs gap-1.5 shadow-xs"
            >
              {isStartingMatch ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>{t('startMatch')}</span>
            </Button>
          </div>
        )}

        {/* Render standard MatchScorerClient embedded with back to this station */}
        <div className="flex-1">
          <MatchScorerClient
            initialMatch={currentMatch}
            tournament={tournament}
            player1={player1}
            player2={player2}
            board={board}
            initialThrows={throws}
            backHref={`/board/${board.id}`}
            returnHref={`/board/${board.id}`}
            onMatchFinalized={() => {
              setCurrentMatch(null);
              startTransition(() => {
                router.refresh();
              });
            }}
          />
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // SCREEN 3: IDLE STATION (WAITING FOR NEXT MATCH ASSIGNMENT)
  // ---------------------------------------------------------------------------
  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col justify-between selection:bg-primary/20 select-none p-4 sm:p-6 font-sans">
      {/* Top Bar */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between pb-4 border-b border-border/60">
        <div className="flex items-center gap-2.5">
          <Badge
            variant="outline"
            className="font-mono text-xs sm:text-sm font-black px-3 py-1 bg-primary/10 border-primary/25 text-primary"
          >
            #{board.board_number}
          </Badge>
          <div>
            <h1 className="font-bold text-sm sm:text-base leading-tight">
              {t('boardTitle', { number: board.board_number })}
            </h1>
            <p className="text-[11px] text-muted-foreground truncate max-w-[180px] sm:max-w-xs">
              {tournament.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleLockStation}
            className="rounded-xl h-9 text-xs font-semibold gap-1.5 border-border/70 text-muted-foreground hover:text-foreground"
            title={t('lockPanel')}
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('lockPanel')}</span>
          </Button>

          <LanguageSwitcher />
        </div>
      </header>

      {/* Center Idle Waiting Graphics */}
      <div className="w-full max-w-md mx-auto flex flex-col items-center text-center gap-5 my-auto py-8">
        <div className="relative">
          <div className="w-24 h-24 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xl">
            <Target className="w-12 h-12 stroke-[1.5] animate-pulse" />
          </div>
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500" />
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            {t('idleTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-sm">
            {t('idleSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-card border border-border/80 text-xs font-semibold text-muted-foreground shadow-2xs">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          <span>{t('waitingNextMatch')}</span>
        </div>

        {/* Small venue instructions card */}
        <div className="w-full bg-card/60 border border-border/60 rounded-2xl p-4 flex flex-col gap-2 text-left shadow-xs mt-3">
          <div className="flex items-center justify-between text-xs font-bold text-foreground">
            <span>{t('stationActive')}</span>
            <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider">
              {t('onlineBadge')}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground/80 leading-relaxed">
            {t('stationActiveDesc', { number: board.board_number })}
          </p>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full max-w-xl mx-auto flex items-center justify-between pt-4 border-t border-border/50 text-[11px] text-muted-foreground">
        <span>{t('gameFormat', { format: currentMatch?.game_mode || tournament.game_mode })}</span>
        <span>{t('firstToLegs', { count: currentMatch?.legs_to_win ?? tournament.legs_to_win })}</span>
      </footer>
    </div>
  );
}
