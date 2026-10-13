'use client';

import Link from 'next/link';
import { Target, Users, Flame, Tv, CheckCircle2, Clock, LogOut, Radio, Banknote, UserX, Scale, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
      <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
        {/* Header Section */}
        <div className="p-6 sm:p-7 text-center flex flex-col items-center gap-3 border-b border-border/40 bg-card/10">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div className="flex flex-col gap-1 items-center">
            <Badge variant="outline" className="w-fit mx-auto font-mono text-xs border-border/60 text-muted-foreground bg-muted/20 rounded-md px-2 py-0.5">
              {t('seedBadge', { seed: storedPlayer.seed_number || 1 })}
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
              {storedPlayer.nickname}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t('lobbySubtitle')}
            </p>

            {/* Attendance & Fee Status Chips */}
            <div className="flex items-center justify-center gap-2 flex-wrap pt-2">
              {isConfirmed ? (
                <Badge variant="outline" className="font-semibold text-xs border-primary/30 text-foreground bg-primary/10 rounded-lg gap-1.5 py-1 px-3">
                  <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                  <span>{t('checkInStatusConfirmed')}</span>
                </Badge>
              ) : isAbsent ? (
                <Badge variant="outline" className="font-semibold text-xs border-destructive/40 text-destructive bg-destructive/10 rounded-lg gap-1.5 py-1 px-3">
                  <UserX className="w-3.5 h-3.5" />
                  <span>{t('checkInStatusAbsent')}</span>
                </Badge>
              ) : (
                <Badge variant="outline" className="font-semibold text-xs border-border/60 text-muted-foreground bg-muted/20 rounded-lg gap-1.5 py-1 px-3">
                  <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{t('checkInStatusWaiting')}</span>
                </Badge>
              )}

              {storedPlayer.fee_paid ? (
                <Badge variant="outline" className="font-semibold text-xs border-primary/30 text-foreground bg-primary/10 rounded-lg gap-1.5 py-1 px-3">
                  <Banknote className="w-3.5 h-3.5 text-primary" />
                  <span>{t('feeStatusPaid')}</span>
                </Badge>
              ) : (
                <Badge variant="outline" className="font-semibold text-xs border-border/60 text-muted-foreground bg-muted/20 rounded-lg gap-1.5 py-1 px-3">
                  <Banknote className="w-3.5 h-3.5 text-muted-foreground/60" />
                  <span>{t('feeStatusUnpaid')}</span>
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-7 flex flex-col gap-4">
          {/* Status Notice Banner */}
          {isInProgress ? (
            <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 text-foreground flex items-center gap-3">
              <Radio className="w-5 h-5 shrink-0 motion-safe:animate-pulse text-primary" />
              <p className="text-xs font-semibold leading-relaxed">
                {t('tournamentStartedNotice')}
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-card/15 border border-border/40 flex items-center gap-3">
              <Clock className="w-5 h-5 shrink-0 text-muted-foreground" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('waitingForHost')}
              </p>
            </div>
          )}

          {/* Tournament Quick Specs */}
          <div className={`grid grid-cols-2 gap-2.5 pt-1 ${tournament.has_group_referees ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
            <div className="p-2.5 rounded-xl bg-muted/15 border border-border/40 text-center flex flex-col items-center gap-0.5">
              <Target className="w-3.5 h-3.5 text-primary mb-0.5" />
              <span className="text-[10px] text-muted-foreground">{t('gameMode')}</span>
              <span className="text-xs font-bold truncate max-w-full text-foreground">{modeLabel}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-muted/15 border border-border/40 text-center flex flex-col items-center gap-0.5">
              <Flame className="w-3.5 h-3.5 text-foreground mb-0.5" />
              <span className="text-[10px] text-muted-foreground">{tTourn('matchLength')}</span>
              <span className="text-xs font-bold text-foreground">{t('matchLength', { count: tournament.legs_to_win })}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-muted/15 border border-border/40 text-center flex flex-col items-center gap-0.5">
              <Tv className="w-3.5 h-3.5 text-foreground mb-0.5" />
              <span className="text-[10px] text-muted-foreground">{tTourn('boardsListTitle', { count: '' }).replace(/[()]/g, '')}</span>
              <span className="text-xs font-bold text-foreground">{t('boards', { count: tournament.boards_count })}</span>
            </div>

            {tournament.has_group_referees && (
              <div className="p-2.5 rounded-xl bg-muted/15 border border-border/40 text-center flex flex-col items-center gap-0.5">
                <Scale className="w-3.5 h-3.5 text-primary mb-0.5" />
                <span className="text-[10px] text-muted-foreground">{t('groupRefereeing')}</span>
                <span className="text-xs font-bold text-primary">{t('groupRefereeingActive')}</span>
              </div>
            )}
          </div>

          {/* Player Actions: Dashboard link & Leave */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
            {currentUser && (
              <Button asChild variant="outline" size="sm" className="h-9 rounded-xl text-xs gap-1.5 w-full sm:w-auto">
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
                className="h-9 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl"
              >
                <LogOut className="w-3.5 h-3.5 mr-1.5 rtl:-scale-x-100" />
                <span>{t('leaveLobby')}</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Live Players in Lobby Roster */}
      <div className="rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
        <div className="px-6 py-3.5 border-b border-border/40 bg-card/10 flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2 text-foreground">
            <Users className="w-4 h-4 text-primary" />
            <span>{t('otherPlayers')}</span>
          </h2>
          <Badge variant="outline" className="font-mono text-xs rounded-lg border-border/60 bg-muted/20 text-muted-foreground">
            {players.length} / {tournament.max_players}
          </Badge>
        </div>

        <div className="p-5 flex flex-col gap-2 max-h-[360px] overflow-y-auto stylized-scrollbar pr-1">
          {players.map((player, index) => {
            const isMe = player.id === storedPlayer.id;
            return (
              <div
                key={player.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between transition-colors ${
                  isMe
                    ? 'bg-primary/10 border-primary/30 shadow-xs'
                    : 'bg-muted/15 border-border/40'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-6 h-6 rounded-md text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                    isMe 
                      ? 'bg-primary text-white font-extrabold' 
                      : 'bg-muted/30 border border-border/50 text-muted-foreground'
                  }`}>
                    #{index + 1}
                  </div>
                  <span className={`text-sm truncate ${isMe ? 'font-bold text-foreground' : 'font-medium text-muted-foreground'}`}>
                    {player.nickname} {isMe && <span className="text-xs text-primary font-normal"> (You)</span>}
                  </span>
                </div>
                <CheckCircle2 className={`w-4 h-4 ${isMe ? 'text-primary' : 'text-muted-foreground/40'}`} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
