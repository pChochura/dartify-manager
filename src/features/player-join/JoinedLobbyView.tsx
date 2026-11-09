'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Target,
  Users,
  Flame,
  Tv,
  CheckCircle2,
  Clock,
  LogOut,
  Radio,
  Banknote,
  User,
  Check,
  Trash,
  Sliders,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EditRegistrationDialog } from './EditRegistrationDialog';
import type { Translator } from './model';
import type { StoredPlayer } from './usePlayerLobby';
import type { PlayerRow, TournamentRow } from '@/types/rows';
import type { PlayerIdentity } from '@/domain/player/identity';

interface Props {
  t: Translator;
  tournament: TournamentRow;
  players: PlayerRow[];
  storedPlayer: StoredPlayer;
  isOpen: boolean;
  isInProgress: boolean;
  modeLabel: string;
  currentUser?: { id: string; nickname?: string | null; fullName?: string | null } | null;
  onRequestLeave: () => void;
  onUpdateRegistration?: (
    newNickname: string,
    registrationData?: Record<string, string | number | boolean>,
    extra?: {
      teamName?: string;
      teamPlayer1Name?: string;
      teamPlayer2Name?: string;
    },
    identity?: PlayerIdentity
  ) => Promise<{ ok: boolean; error?: string }>;
}

/** Waiting room shown once the player has checked in. */
export function JoinedLobbyView({
  t,
  tournament,
  players,
  storedPlayer,
  isOpen,
  isInProgress,
  modeLabel,
  currentUser,
  onRequestLeave,
  onUpdateRegistration,
}: Props) {
  const isDoubles = tournament.team_format === 'doubles';
  const isConfirmed = storedPlayer.check_in_status === 'confirmed';
  const isAbsent = storedPlayer.check_in_status === 'absent';
  const [showEditDialog, setShowEditDialog] = useState(false);

  return (
    <div className="rounded-2xl sm:rounded-3xl border border-border/40 bg-card/20 backdrop-blur-[2px] shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-12">
      {/* Left Column (md:col-span-5): Player Pass, Badges & Tournament Specs */}
      <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-border/40 bg-card/10 p-5 sm:p-6 flex flex-col justify-between gap-6">
        <div className="flex flex-col gap-6">
          {/* Header Ticket Section */}
          <div className="flex flex-col items-start gap-3">
            <Check className="size-8 text-primary" />

            <div className="flex flex-col gap-1 items-start w-full">
              <div className="flex items-center justify-between gap-2 w-full mt-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground truncate">
                  {storedPlayer.nickname}
                </h1>
                {isOpen && onUpdateRegistration && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowEditDialog(true)}
                    className="h-8 px-2.5 rounded-xl text-xs font-semibold gap-1.5 border-border/60 hover:bg-muted/30 text-muted-foreground hover:text-foreground shrink-0 enabled:active:scale-[0.96]"
                  >
                    <Sliders className="size-3 text-muted-foreground" />
                    <span>{t('editRegistrationBtn')}</span>
                  </Button>
                )}
              </div>
              {isDoubles && !storedPlayer.is_unpaired && (storedPlayer.team_player1_name || storedPlayer.team_player2_name) && (
                <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
                  <Users className="size-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">
                    {storedPlayer.team_player1_name || storedPlayer.nickname} & {storedPlayer.team_player2_name}
                  </span>
                </div>
              )}
              {isDoubles && storedPlayer.is_unpaired && (
                <Badge
                  variant="outline"
                  className="font-semibold text-xs border-amber-500/30 text-amber-400 bg-amber-500/10 rounded-xl gap-1.5 py-1 px-2.5 mt-1 inline-flex items-center"
                >
                  <User className="size-3.5 shrink-0" />
                  <span>{t('soloFreeAgentBadge')}</span>
                </Badge>
              )}
              <p className="text-xs text-muted-foreground">{t('lobbySubtitle')}</p>

              {/* Attendance & Fee Status Chips */}
              <div className="grid grid-cols-2 gap-2 pt-2 sm:flex sm:items-center sm:gap-2.5 w-full sm:w-auto">
                {isConfirmed ? (
                  <Badge
                    variant="outline"
                    className="font-semibold text-xs border-primary/30 text-foreground bg-primary/10 rounded-xl gap-1.5 py-1.5 px-3 inline-flex items-center justify-center text-center leading-tight w-full sm:w-auto"
                  >
                    <Check className="size-3.5 text-primary shrink-0" />
                    <span className="line-clamp-2">{t('checkInStatusConfirmed')}</span>
                  </Badge>
                ) : isAbsent ? (
                  <Badge
                    variant="outline"
                    className="font-semibold text-xs border-destructive/40 text-destructive bg-destructive/10 rounded-xl gap-1.5 py-1.5 px-3 inline-flex items-center justify-center text-center leading-tight w-full sm:w-auto"
                  >
                    <Trash className="size-3.5 shrink-0" />
                    <span className="line-clamp-2">{t('checkInStatusAbsent')}</span>
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="font-semibold text-xs border-border/60 text-muted-foreground bg-muted/20 rounded-xl gap-1.5 py-1.5 px-3 inline-flex items-center justify-center text-center leading-tight w-full sm:w-auto"
                  >
                    <Clock className="size-3.5 text-muted-foreground shrink-0" />
                    <span className="line-clamp-2">{t('checkInStatusWaiting')}</span>
                  </Badge>
                )}

                {(tournament.requires_fee ?? true) && (
                  storedPlayer.fee_paid ? (
                    <Badge
                      variant="outline"
                      className="font-semibold text-xs border-primary/30 text-foreground bg-primary/10 rounded-xl gap-1.5 py-1.5 px-3 inline-flex items-center justify-center text-center leading-tight w-full sm:w-auto"
                    >
                      <Banknote className="size-3.5 text-primary shrink-0" />
                      <span className="line-clamp-2">
                        {tournament.entry_fee_amount?.trim()
                          ? t('feeStatusPaidWithAmount', { amount: tournament.entry_fee_amount.trim() })
                          : t('feeStatusPaid')}
                      </span>
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="font-semibold text-xs border-border/60 text-muted-foreground bg-muted/20 rounded-xl gap-1.5 py-1.5 px-3 inline-flex items-center justify-center text-center leading-tight w-full sm:w-auto"
                    >
                      <Banknote className="size-3.5 text-muted-foreground/60 shrink-0" />
                      <span className="line-clamp-2">
                        {tournament.entry_fee_amount?.trim()
                          ? t('feeStatusUnpaidWithAmount', { amount: tournament.entry_fee_amount.trim() })
                          : t('feeStatusUnpaid')}
                      </span>
                    </Badge>
                  )
                )}
                {storedPlayer.registration_data?._is_late && (
                  <Badge
                    variant="outline"
                    className="col-span-2 sm:col-span-1 font-semibold text-xs border-amber-500/40 text-amber-500 dark:text-amber-400 bg-amber-500/10 rounded-xl gap-1.5 py-1.5 px-3 inline-flex items-center justify-center text-center leading-tight w-full sm:w-auto"
                  >
                    <Clock className="size-3.5 shrink-0" />
                    <span className="line-clamp-2">{t('lateRegistrationBadge')}</span>
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Tournament Specifications with icons & dividers */}
          <div className="flex flex-col divide-y divide-border/30">
            {/* Match Format */}
            <div className="py-3.5 first:pt-0 flex items-center gap-3.5">
              <Users className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('formatLabel') || 'Format'}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {tournament.team_format === 'doubles'
                    ? (t('formatDoubles') || 'Debel (2v2)')
                    : (t('formatSingles') || 'Singiel (1v1)')}
                </span>
              </div>
            </div>

            <div className="py-3.5 flex items-center gap-3.5">
              <Target className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('gameMode')}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {modeLabel}
                </span>
              </div>
            </div>

            <div className="py-3.5 flex items-center gap-3.5">
              <Flame className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('matchLengthLabel')}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {t('matchLength', { count: tournament.legs_to_win })}
                </span>
              </div>
            </div>

            <div className="py-3.5 flex items-center gap-3.5">
              <Tv className="size-5 text-muted-foreground shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('boardsLabel')}
                </span>
                <span className="text-sm sm:text-base font-bold text-foreground truncate">
                  {t('boards', { count: tournament.boards_count })}
                </span>
              </div>
            </div>

            {tournament.has_group_referees && (
              <div className="py-3.5 flex items-center gap-3.5">
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('groupRefereeing')}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-primary truncate">
                    {t('groupRefereeingActive')}
                  </span>
                </div>
              </div>
            )}

            {/* Check-in Deadline (if set) */}
            {tournament.check_in_deadline && (
              <div className="py-3.5 last:pb-0 flex items-center gap-3.5">
                <Clock className="size-5 text-muted-foreground shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('checkInDeadlineLabel')}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-foreground font-mono truncate">
                    {new Date(tournament.check_in_deadline).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Player Actions: Profile link & Leave */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {currentUser ? (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-xl text-xs font-semibold gap-1.5 border-border/60 hover:bg-muted/30"
            >
              <Link href="/player">
                <User className="size-3.5 text-muted-foreground" />
                <span>{t('viewProfileBtn')}</span>
              </Link>
            </Button>
          ) : null}
          {isOpen ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRequestLeave}
              className="h-9 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl px-3 ml-auto sm:ml-0"
            >
              <LogOut className="size-3.5 mr-1.5 rtl:-scale-x-100" />
              <span>{t('leaveLobby')}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Right Column (md:col-span-7): Status Banner & Live Players Roster */}
      <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-6">
        <div className="flex flex-col gap-5">
          {/* Status Notice Banner */}
          {isInProgress ? (
            <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 text-foreground flex items-center gap-3">
              <Radio className="size-5 shrink-0 text-muted-foreground" />
              <p className="text-xs sm:text-sm font-semibold leading-relaxed">
                {t('tournamentStartedNotice')}
              </p>
            </div>
          ) : isDoubles && storedPlayer.is_unpaired ? (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 dark:text-amber-400 flex items-center gap-3">
              <Clock className="size-5 shrink-0" />
              <p className="text-xs sm:text-sm font-semibold leading-relaxed">
                {t('unpairedBanner')}
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-card/15 border border-border/40 flex items-center gap-3">
              <Clock className="size-5 shrink-0 text-muted-foreground" />
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t('waitingForHost')}
              </p>
            </div>
          )}

          {/* Live Players in Lobby Roster */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-border/30">
              <h2 className="text-sm font-bold flex items-center gap-2 text-foreground">
                <Users className="size-4 text-muted-foreground" />
                <span>{t('otherPlayers')}</span>
              </h2>
              <Badge
                variant="outline"
                className="font-mono text-xs rounded-lg border-border/60 bg-muted/20 text-muted-foreground"
              >
                {isDoubles
                  ? `${players.filter((p) => !p.deleted_at).reduce((sum, p) => sum + (p.is_unpaired ? 1 : 2), 0)} / ${tournament.max_players * 2}`
                  : `${players.length} / ${tournament.max_players}`}
              </Badge>
            </div>

            <div className="flex flex-col gap-2">
              {players.map((player, index) => {
                const isMe = player.id === storedPlayer.id;
                const regData = player.registration_data && typeof player.registration_data === 'object'
                  ? (player.registration_data as Record<string, unknown>)
                  : null;
                const photoUrl = (regData?.avatar_url as string) || (regData?.photo_url as string) || null;

                const cardContent = (
                  <>
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div
                        className={`size-7 rounded-lg text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                          isMe
                            ? 'bg-primary text-white font-extrabold'
                            : 'bg-muted/30 border border-border/50 text-muted-foreground group-hover:text-foreground'
                        }`}
                      >
                        #{index + 1}
                      </div>

                      {photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photoUrl}
                          alt={player.nickname}
                          className="size-7 rounded-full object-cover border border-border/50 shrink-0"
                        />
                      ) : (
                        <div className="size-7 rounded-full bg-muted/40 border border-border/50 flex items-center justify-center text-[11px] font-bold text-foreground font-mono shrink-0">
                          {player.nickname.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <span
                        className={`text-sm truncate ${
                          isMe
                            ? 'font-bold text-foreground'
                            : 'font-medium text-muted-foreground group-hover:text-foreground'
                        }`}
                      >
                        {player.nickname}{' '}
                        {isMe && <span className="text-xs text-primary font-normal"> (You)</span>}
                      </span>
                    </div>
                    <CheckCircle2
                      className={`size-4 ${isMe ? 'text-primary' : 'text-muted-foreground/40'}`}
                    />
                  </>
                );

                if (player.user_id) {
                  return (
                    <Link
                      key={player.id}
                      href={`/player/${player.user_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all group ${
                        isMe
                          ? 'bg-primary/10 border-primary/30 shadow-xs'
                          : 'bg-muted/15 hover:bg-muted/30 border-border/40 hover:border-border/70'
                      }`}
                    >
                      {cardContent}
                    </Link>
                  );
                }

                return (
                  <div
                    key={player.id}
                    className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                      isMe
                        ? 'bg-primary/10 border-primary/30 shadow-xs'
                        : 'bg-muted/15 border-border/40'
                    }`}
                  >
                    {cardContent}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {isOpen && onUpdateRegistration && (
        <EditRegistrationDialog
          storedPlayer={storedPlayer}
          tournament={tournament}
          currentUser={currentUser}
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          onSave={onUpdateRegistration}
          t={t}
        />
      )}
    </div>
  );
}
