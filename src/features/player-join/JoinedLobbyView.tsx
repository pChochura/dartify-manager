'use client';

import Link from 'next/link';
import { Target, Users, Flame, Tv, CheckCircle2, Clock, LogOut, Radio, Banknote, UserX, Scale, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import type { Translator } from './model';

import type { StoredPlayer } from './usePlayerLobby';
import type { PlayerRow, TournamentRow } from '@/types/rows';

interface Props {
  t: Translator;
  tTourn: Translator;
  tournament: TournamentRow;
  players: PlayerRow[];
  storedPlayer: StoredPlayer;
  isOpen: boolean;
  isInProgress: boolean;
  modeLabel: string;
  currentUser?: { id: string; nickname?: string | null } | null;
  onRequestLeave: () => void;
}

/** Waiting room shown once the player has checked in. */
export function JoinedLobbyView({
  t,
  tTourn,
  tournament,
  players,
  storedPlayer,
  isOpen,
  isInProgress,
  modeLabel,
  currentUser,
  onRequestLeave,
}: Props) {
  const isConfirmed = storedPlayer.check_in_status === 'confirmed';
  const isAbsent = storedPlayer.check_in_status === 'absent';

  return (
    <div className="flex flex-col gap-6">
      {/* Joined Confirmation Card */}
      <Card className="border border-emerald-500/30 bg-gradient-to-b from-emerald-500/10 via-card/80 to-card/60 backdrop-blur-md shadow-lg rounded-3xl overflow-hidden">
        <CardHeader className="p-7 text-center flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="flex flex-col gap-1 items-center">
            <Badge variant="outline" className="w-fit mx-auto font-mono text-xs border-emerald-500/40 text-emerald-400 bg-emerald-500/10 rounded-lg">
              {t('seedBadge', { seed: storedPlayer.seed_number || 1 })}
            </Badge>
            <CardTitle className="text-2xl font-black tracking-tight mt-1">
              {storedPlayer.nickname}
            </CardTitle>
            <CardDescription className="text-xs">
              {t('lobbySubtitle')}
            </CardDescription>

            {/* Attendance & Fee Status Chips */}
            <div className="flex items-center justify-center gap-2 flex-wrap pt-2">
              {isConfirmed ? (
                <Badge variant="outline" className="font-semibold text-xs border-emerald-500/40 text-emerald-400 bg-emerald-500/10 rounded-lg gap-1.5 py-1 px-3">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t('checkInStatusConfirmed') || 'Obecność potwierdzona'}</span>
                </Badge>
              ) : isAbsent ? (
                <Badge variant="outline" className="font-semibold text-xs border-destructive/40 text-destructive bg-destructive/10 rounded-lg gap-1.5 py-1 px-3">
                  <UserX className="w-3.5 h-3.5" />
                  <span>{t('checkInStatusAbsent') || 'Nieobecny'}</span>
                </Badge>
              ) : (
                <Badge variant="outline" className="font-semibold text-xs border-amber-500/40 text-amber-400 bg-amber-500/10 rounded-lg gap-1.5 py-1 px-3">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t('checkInStatusWaiting') || 'Oczekuje na potwierdzenie obecności'}</span>
                </Badge>
              )}

              {storedPlayer.fee_paid ? (
                <Badge variant="outline" className="font-semibold text-xs border-emerald-500/40 text-emerald-400 bg-emerald-500/10 rounded-lg gap-1.5 py-1 px-3">
                  <Banknote className="w-3.5 h-3.5" />
                  <span>{t('feeStatusPaid') || 'Wpisowe opłacone'}</span>
                </Badge>
              ) : (
                <Badge variant="outline" className="font-semibold text-xs border-border/70 text-muted-foreground bg-muted/20 rounded-lg gap-1.5 py-1 px-3">
                  <Banknote className="w-3.5 h-3.5 text-muted-foreground/60" />
                  <span>{t('feeStatusUnpaid') || 'Wpisowe nieopłacone'}</span>
                </Badge>
              )}
            </div>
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
          <div className={`grid grid-cols-2 gap-2.5 pt-1 ${tournament.has_group_referees ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
            <div className="p-2.5 rounded-2xl bg-muted/20 border border-border/40 text-center flex flex-col items-center gap-0.5">
              <Target className="w-3.5 h-3.5 text-primary mb-0.5" />
              <span className="text-[10px] text-muted-foreground">{t('gameMode')}</span>
              <span className="text-xs font-bold truncate max-w-full">{modeLabel}</span>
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

            {tournament.has_group_referees && (
              <div className="p-2.5 rounded-2xl bg-muted/20 border border-border/40 text-center flex flex-col items-center gap-0.5">
                <Scale className="w-3.5 h-3.5 text-emerald-400 mb-0.5" />
                <span className="text-[10px] text-muted-foreground">{t('groupRefereeing')}</span>
                <span className="text-xs font-bold text-emerald-400">{t('groupRefereeingActive')}</span>
              </div>
            )}
          </div>

          {/* Player Actions: Dashboard link & Leave */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            {currentUser && (
              <Button asChild variant="outline" size="sm" className="rounded-xl text-xs gap-1.5 w-full sm:w-auto">
                <Link href="/player">
                  <Trophy className="size-3.5 text-primary" />
                  <span>{t('viewDashboardBtn')}</span>
                </Link>
              </Button>
            )}
            {isOpen && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRequestLeave}
                className="text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl"
              >
                <LogOut className="w-3.5 h-3.5 mr-1.5" />
                <span>{t('leaveLobby')}</span>
              </Button>
            )}
          </div>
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
  );
}
