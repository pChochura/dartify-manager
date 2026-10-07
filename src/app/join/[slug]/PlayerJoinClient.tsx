'use client';

import React, { useState, useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { 
  Target, 
  Users, 
  Flame, 
  Tv, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  UserPlus, 
  Loader2, 
  AlertCircle, 
  LogOut,
  Radio,
  UserX
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { joinTournamentBySlugAction, leaveTournamentAction } from '../actions';
import type { Database } from '@/types/database';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];

interface StoredPlayer {
  id: string;
  nickname: string;
  seed_number: number | null;
  tournament_id: string;
}

interface PlayerJoinClientProps {
  tournament: TournamentRow;
  players: PlayerRow[];
}

export function PlayerJoinClient({
  tournament,
  players,
}: PlayerJoinClientProps) {
  const t = useTranslations('PlayerJoin');
  const tTourn = useTranslations('Tournament');
  const tCommon = useTranslations('Common');
  const router = useRouter();
  const [, startTransition] = useTransition();

  // Local state
  const [nickname, setNickname] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [storedPlayer, setStoredPlayer] = useState<StoredPlayer | null>(null);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [removedNotice, setRemovedNotice] = useState<string | null>(null);

  const storageKey = `dartify_player_${tournament.id}`;
  const userInitiatedLeave = useRef(false);
  const storedPlayerRef = useRef<StoredPlayer | null>(storedPlayer);

  useEffect(() => {
    storedPlayerRef.current = storedPlayer;
  }, [storedPlayer]);

  // Read stored player session from localStorage on client mount & detect organizer removals
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed: StoredPlayer = JSON.parse(raw);
        // Verify that this player still exists in the tournament's player roster
        const stillInList = players.some((p) => p.id === parsed.id);
        if (stillInList) {
          setStoredPlayer(parsed);
        } else {
          // If organizer removed them or list changed while away
          localStorage.removeItem(storageKey);
          setStoredPlayer(null);
          if (!userInitiatedLeave.current) {
            setRemovedNotice(parsed.nickname);
          }
        }
      }
    } catch {
      localStorage.removeItem(storageKey);
    }
  }, [players, storageKey]);

  // Real-time Supabase Channel
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`player_lobby_${tournament.id}_${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
        },
        (payload) => {
          const oldPlayer = payload.old as { id?: string; tournament_id?: string; nickname?: string } | undefined;
          const newPlayer = payload.new as { id?: string; tournament_id?: string } | undefined;
          const oldId = oldPlayer?.id;
          const oldTournId = oldPlayer?.tournament_id;
          const newTournId = newPlayer?.tournament_id;

          const isForThisTournament =
            newTournId === tournament.id ||
            oldTournId === tournament.id ||
            (oldId && storedPlayerRef.current?.id === oldId);

          if (!isForThisTournament) return;

          if (payload.eventType === 'DELETE' && oldId) {
            // Check if the player removed by the organizer is ME
            if (
              !userInitiatedLeave.current &&
              storedPlayerRef.current &&
              storedPlayerRef.current.id === oldId
            ) {
              const removedNickname = storedPlayerRef.current.nickname || oldPlayer?.nickname || 'Player';
              localStorage.removeItem(storageKey);
              setStoredPlayer(null);
              setRemovedNotice(removedNickname);
            }
          }

          startTransition(() => {
            router.refresh();
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'tournaments',
          filter: `id=eq.${tournament.id}`,
        },
        () => {
          startTransition(() => {
            router.refresh();
          });
        }
      )
      .subscribe();

    // Fallback polling every 12 seconds in case WebSockets drop
    const pollInterval = setInterval(() => {
      startTransition(() => {
        router.refresh();
      });
    }, 12000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(pollInterval);
    };
  }, [tournament.id, storageKey, router]);

  const isOpen = tournament.status === 'open';
  const isInProgress = tournament.status === 'in_progress';
  const remainingSlots = Math.max(0, tournament.max_players - players.length);
  const isCapacityFull = players.length >= tournament.max_players;

  // Handle player registration
  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) return;

    if (trimmed.length < 2) {
      setJoinError(t('errors.tooShort'));
      return;
    }
    if (trimmed.length > 30) {
      setJoinError(t('errors.tooLong'));
      return;
    }
    if (isCapacityFull) {
      setJoinError(t('errors.full'));
      return;
    }

    setJoinError(null);
    setIsJoining(true);
    userInitiatedLeave.current = false;

    try {
      const res = await joinTournamentBySlugAction(tournament.public_slug, trimmed);
      if (res?.error) {
        setJoinError(res.error);
      } else if (res?.player) {
        // Save to localStorage
        localStorage.setItem(storageKey, JSON.stringify(res.player));
        setStoredPlayer(res.player);
        setNickname('');
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setJoinError('Failed to join tournament. Please try again.');
    } finally {
      setIsJoining(false);
    }
  };

  // Handle withdrawing from lobby
  const handleLeave = async () => {
    if (!storedPlayer) return;
    userInitiatedLeave.current = true;
    setIsLeaving(true);
    try {
      await leaveTournamentAction(tournament.public_slug, storedPlayer.id);
      localStorage.removeItem(storageKey);
      setStoredPlayer(null);
      setShowLeaveDialog(false);
      startTransition(() => {
        router.refresh();
      });
    } catch {
      // Ignore or clean up locally
      localStorage.removeItem(storageKey);
      setStoredPlayer(null);
      setShowLeaveDialog(false);
    } finally {
      setIsLeaving(false);
    }
  };

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case '501': return tTourn('modes.501');
      case '301': return tTourn('modes.301');
      case '701': return tTourn('modes.701');
      case 'cricket': return tTourn('modes.cricket');
      default: return mode;
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Top Mobile-Friendly Header */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-xl mx-auto px-5 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-rose-600 flex items-center justify-center text-sm shadow-sm">
              🎯
            </div>
            <span className="font-bold text-sm tracking-tight">
              Dartify
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-xl w-full mx-auto px-5 py-6 sm:py-10 flex flex-col gap-6">
        {/* VIEW 1: WAITING ROOM / LOBBY (When Player Is Already Joined) */}
        {storedPlayer ? (
          <div className="flex flex-col gap-6">
            {/* Joined Confirmation Card */}
            <Card className="border border-emerald-500/30 bg-gradient-to-b from-emerald-500/10 via-card/80 to-card/60 backdrop-blur-md shadow-lg rounded-3xl overflow-hidden">
              <CardHeader className="p-7 text-center flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div className="flex flex-col gap-1">
                  <Badge variant="outline" className="w-fit mx-auto font-mono text-xs border-emerald-500/40 text-emerald-400 bg-emerald-500/10 rounded-lg">
                    {t('seedBadge', { seed: storedPlayer.seed_number || 1 })}
                  </Badge>
                  <CardTitle className="text-2xl font-black tracking-tight mt-1">
                    {storedPlayer.nickname}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t('lobbySubtitle')}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="p-7 pt-0 flex flex-col gap-4">
                {/* Status Notice Banner */}
                {isInProgress ? (
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center gap-3">
                    <Radio className="w-5 h-5 shrink-0 animate-pulse text-amber-400" />
                    <p className="text-xs font-semibold leading-relaxed">
                      {t('tournamentStartedNotice')}
                    </p>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-muted/30 border border-border/60 flex items-center gap-3">
                    <Clock className="w-5 h-5 shrink-0 text-muted-foreground animate-spin-slow" />
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {t('waitingForHost')}
                    </p>
                  </div>
                )}

                {/* Tournament Quick Specs */}
                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  <div className="p-2.5 rounded-2xl bg-muted/20 border border-border/40 text-center flex flex-col items-center gap-0.5">
                    <Target className="w-3.5 h-3.5 text-primary mb-0.5" />
                    <span className="text-[10px] text-muted-foreground">{t('gameMode')}</span>
                    <span className="text-xs font-bold truncate max-w-full">{getModeLabel(tournament.game_mode)}</span>
                  </div>

                  <div className="p-2.5 rounded-2xl bg-muted/20 border border-border/40 text-center flex flex-col items-center gap-0.5">
                    <Flame className="w-3.5 h-3.5 text-amber-500 mb-0.5" />
                    <span className="text-[10px] text-muted-foreground">{tTourn('matchLength')}</span>
                    <span className="text-xs font-bold">{t('matchLength', { count: tournament.legs_to_win })}</span>
                  </div>

                  <div className="p-2.5 rounded-2xl bg-muted/20 border border-border/40 text-center flex flex-col items-center gap-0.5">
                    <Tv className="w-3.5 h-3.5 text-sky-400 mb-0.5" />
                    <span className="text-[10px] text-muted-foreground">{tTourn('boardsListTitle', { count: '' }).replace(/[()]/g, '')}</span>
                    <span className="text-xs font-bold">{t('boards', { count: tournament.boards_count })}</span>
                  </div>
                </div>

                {/* Leave / Change Nickname Button */}
                {isOpen && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowLeaveDialog(true)}
                    className="text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl mt-1 self-center"
                  >
                    <LogOut className="w-3.5 h-3.5 mr-1.5" />
                    <span>{t('leaveLobby')}</span>
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Live Players in Lobby Roster */}
            <Card className="border border-border/70 bg-card/50 backdrop-blur-md rounded-3xl shadow-md overflow-hidden">
              <CardHeader className="p-6 pb-3 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>{t('otherPlayers')}</span>
                  </CardTitle>
                </div>
                <Badge variant="outline" className="font-mono text-xs rounded-lg border-border/70">
                  {players.length} / {tournament.max_players}
                </Badge>
              </CardHeader>

              <CardContent className="p-5 pt-0">
                <div className="flex flex-col gap-2 max-h-[360px] overflow-y-auto stylized-scrollbar pr-1">
                  {players.map((player, index) => {
                    const isMe = player.id === storedPlayer.id;
                    return (
                      <div
                        key={player.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                          isMe
                            ? 'bg-emerald-500/10 border-emerald-500/40 shadow-sm'
                            : 'bg-muted/20 border-border/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                            isMe 
                              ? 'bg-emerald-500 text-black font-extrabold' 
                              : 'bg-muted border border-border/60 text-muted-foreground'
                          }`}>
                            #{index + 1}
                          </div>
                          <span className={`text-sm truncate ${isMe ? 'font-bold text-foreground' : 'font-medium text-muted-foreground'}`}>
                            {player.nickname} {isMe && <span className="text-xs text-emerald-400 font-normal"> (You)</span>}
                          </span>
                        </div>
                        <CheckCircle2 className={`w-4 h-4 ${isMe ? 'text-emerald-400' : 'text-muted-foreground/40'}`} />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          /* VIEW 2: REGISTRATION CHECK-IN SCREEN */
          <div className="flex flex-col gap-6">
            {/* Tournament Header Summary */}
            <div className="flex flex-col gap-2 text-center p-7 rounded-3xl border border-border/70 bg-card/50 backdrop-blur-md shadow-lg">
              <span className="text-[11px] uppercase tracking-widest text-primary font-extrabold">
                {t('pubTournament')}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                {tournament.name}
              </h1>

              <div className="flex items-center justify-center gap-2 flex-wrap pt-2">
                <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/70 bg-muted/20">
                  {getModeLabel(tournament.game_mode)}
                </Badge>
                <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/70 bg-muted/20">
                  {t('matchLength', { count: tournament.legs_to_win })}
                </Badge>
                <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border/70 bg-muted/20">
                  {t('boards', { count: tournament.boards_count })}
                </Badge>
              </div>
            </div>

            {/* Check-In Card */}
            <Card className="border border-border/70 bg-card/50 backdrop-blur-md shadow-xl rounded-3xl">
              <CardHeader className="p-7 pb-4">
                <div className="flex items-center justify-between mb-1">
                  <CardTitle className="text-lg font-bold flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-primary" />
                    <span>{t('pageTitle')}</span>
                  </CardTitle>
                  <Badge 
                    variant="outline" 
                    className={`font-mono text-xs px-2.5 py-0.5 rounded-lg ${
                      isCapacityFull 
                        ? 'border-amber-500/30 text-amber-400 bg-amber-500/10' 
                        : 'border-border/70 bg-muted/20'
                    }`}
                  >
                    {players.length} / {tournament.max_players}
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  {isOpen 
                    ? t('slotsLeft', { count: remainingSlots, max: tournament.max_players })
                    : t('statusClosed')
                  }
                </CardDescription>
              </CardHeader>

              <CardContent className="p-6 pt-2">
                {removedNotice && (
                  <div className="p-3.5 mb-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserX className="w-4 h-4 shrink-0" />
                      <span className="leading-relaxed">
                        {t('removedByOrganizerDesc', { name: removedNotice })}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setRemovedNotice(null)}
                      className="h-7 text-xs px-2 text-destructive hover:bg-destructive/20 shrink-0 rounded-lg"
                    >
                      ✕
                    </Button>
                  </div>
                )}
                {!isOpen ? (
                  <div className="p-6 rounded-xl border border-dashed border-border/70 bg-muted/20 text-center flex flex-col items-center gap-2">
                    <AlertCircle className="w-6 h-6 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground font-medium">
                      {isInProgress ? t('statusInProgress') : t('statusClosed')}
                    </p>
                  </div>
                ) : isCapacityFull ? (
                  <div className="p-6 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/10 text-center flex flex-col items-center gap-2">
                    <AlertCircle className="w-6 h-6 text-amber-400" />
                    <p className="text-xs text-amber-400 font-medium">
                      {t('capacityFull', { max: tournament.max_players })}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleJoin} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                      <label htmlFor="nickname" className="text-xs font-semibold text-foreground">
                        {t('nicknameLabel')} <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="nickname"
                        value={nickname}
                        onChange={(e) => {
                          setNickname(e.target.value);
                          if (joinError) setJoinError(null);
                        }}
                        placeholder={t('nicknamePlaceholder')}
                        maxLength={30}
                        autoFocus
                        disabled={isJoining}
                        className="h-12 text-base rounded-xl bg-background/50"
                      />
                      <span className="text-[11px] text-muted-foreground leading-normal">
                        {t('nicknameHelp')}
                      </span>
                    </div>

                    {joinError && (
                      <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{joinError}</span>
                      </div>
                    )}

                    <Button
                      type="submit"
                      size="lg"
                      disabled={isJoining || nickname.trim().length < 2}
                      className="rounded-xl h-12 text-sm font-bold shadow-md shadow-primary/20 gap-2 mt-2"
                    >
                      {isJoining ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t('joining')}</span>
                        </>
                      ) : (
                        <>
                          <span>{t('joinBtn')}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            {/* Registered Players Teaser List */}
            {players.length > 0 && (
              <Card className="border border-border/70 bg-card/60 backdrop-blur-sm">
                <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    {t('otherPlayers')} ({players.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 pt-0">
                  <div className="flex flex-wrap gap-2">
                    {players.map((p, idx) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-muted/30 border border-border/50 text-xs font-medium"
                      >
                        <span className="text-[10px] text-muted-foreground font-mono">#{idx + 1}</span>
                        <span>{p.nickname}</span>
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </main>

      {/* Confirmation Dialog: Leave / Withdraw from Lobby */}
      <Dialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
        <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold min-w-0">
              <LogOut className="w-5 h-5 text-destructive shrink-0" />
              <span className="truncate">{t('leaveLobby')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground break-words">
              {t('leaveConfirm')}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 mt-4 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isLeaving}
              onClick={() => setShowLeaveDialog(false)}
              className="rounded-xl text-xs"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isLeaving}
              onClick={handleLeave}
              className="rounded-xl text-xs gap-1.5"
            >
              {isLeaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('leaving')}</span>
                </>
              ) : (
                <>
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('leaveLobby')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Informed When Removed by Organizer */}
      <Dialog open={Boolean(removedNotice)} onOpenChange={(open) => !open && setRemovedNotice(null)}>
        <DialogContent className="max-w-md w-full min-w-0 overflow-x-hidden">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-destructive min-w-0">
              <UserX className="w-5 h-5 shrink-0" />
              <span className="truncate">{t('removedByOrganizerTitle')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed mt-2 text-muted-foreground break-words">
              {t('removedByOrganizerDesc', { name: removedNotice || '' })}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="mt-4 min-w-0">
            <Button
              type="button"
              onClick={() => setRemovedNotice(null)}
              className="rounded-xl text-xs w-full sm:w-auto px-5 font-semibold"
            >
              {t('dismissAndRejoin')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
