'use client';

import React from 'react';
import Link from 'next/link';
import {
  Banknote,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MoreVertical,
  RotateCcw,
  Trash2,
  User,
  UserX,
  ExternalLink,
  ArrowLeftRight,
  Search,
} from '@/components/icons';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/EmptyState';
import { TooltipGuide } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { IconButton } from '@/components/ui/icon-button';
import { resolveCheckInStatus } from '@/domain/tournament/roster';
import type { RosterPlayer, Translator } from './model';

interface Props {
  t: Translator;
  players: RosterPlayer[];
  filteredPlayers: RosterPlayer[];
  isOpen: boolean;
  tournamentStatus?: string;
  requiresFee?: boolean;
  removingId: string | null;
  updatingCheckInId?: string | null;
  updatingFeeId?: string | null;
  onRemove: (playerId: string) => void;
  onToggleCheckIn?: (playerId: string) => void;
  onToggleFee?: (playerId: string) => void;
  onMarkAbsent?: (playerId: string) => void;
  onSelectPlayer?: (player: RosterPlayer) => void;
  onSubstitutePlayer?: (player: RosterPlayer) => void;
  playedPlayerIds?: Set<string>;
  onUnpairPlayer?: (playerId: string) => void;
  isDoubles?: boolean;
}

export function PlayerRosterList({
  t,
  players: localPlayers,
  filteredPlayers,
  isOpen,
  tournamentStatus,
  requiresFee = true,
  removingId,
  updatingCheckInId,
  updatingFeeId,
  onRemove: handleRemovePlayer,
  onToggleCheckIn,
  onToggleFee,
  onMarkAbsent,
  onSelectPlayer,
  onSubstitutePlayer,
  playedPlayerIds,
  onUnpairPlayer,
  isDoubles = false,
}: Props) {
  const tCommon = useTranslations('Common');

  const effectiveTotal = isDoubles ? localPlayers.filter((p) => !p.is_unpaired) : localPlayers;
  const effectiveList = isDoubles ? filteredPlayers.filter((p) => !p.is_unpaired) : filteredPlayers;

  if (effectiveTotal.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={<Clock />}
        title={t('noPlayersYet')}
      />
    );
  }

  if (effectiveList.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={<Search />}
        title={t('playersManagement.noSearchResults') || 'Nie znaleziono graczy pasujących do wyszukiwania.'}
      />
    );
  }

  return (
    <div className="divide-y divide-border/40">
      {effectiveList.map((player) => {
        const originalIndex = effectiveTotal.findIndex((p) => p.id === player.id);
        const isRemoving = removingId === player.id;
        const isUpdatingCheckIn = updatingCheckInId === player.id;
        const isUpdatingFee = updatingFeeId === player.id;
        const status = resolveCheckInStatus(player);
        const isConfirmed = status === 'confirmed';
        const isAbsent = status === 'absent';
        const hasFeePaid = Boolean(player.fee_paid);

        return (
          <div
            key={player.id}
            className={cn(
              'px-4 sm:px-5 py-2.5 sm:py-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between group gap-2 sm:gap-3 hover:bg-muted/10',
              isAbsent
                ? 'opacity-60 bg-muted/5'
                : isConfirmed
                ? 'bg-emerald-500/[0.02]'
                : '',
              isRemoving ? 'opacity-40 pointer-events-none' : '',
              player.id.startsWith('temp-') ? 'opacity-80' : ''
            )}
          >
            {/* Top row on mobile / Left section on desktop: Number & Name */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="font-mono text-xs font-bold text-muted-foreground/50 w-6 text-right shrink-0">
                #{originalIndex + 1}
              </span>

              {player.is_unpaired && (
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 shrink-0">
                  {t('soloFreeAgentBadge') || 'Solo'}
                </span>
              )}

              {player.team_name && player.team_player1_name && player.team_player2_name ? (
                <div className="flex flex-col min-w-0 flex-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onSelectPlayer?.(player)}
                    className="h-auto p-0 text-left font-semibold text-sm truncate hover:text-primary hover:bg-transparent group-hover:text-foreground justify-start"
                    title={t('playerDetails.open') || 'Szczegóły zawodnika'}
                  >
                    <span className={cn('truncate', isAbsent ? 'line-through text-muted-foreground' : 'text-foreground')}>
                      {player.team_name}
                    </span>
                  </Button>
                  <span className="text-[11px] text-muted-foreground truncate">
                    {player.team_player1_name} & {player.team_player2_name}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onSelectPlayer?.(player)}
                    className="h-auto p-0 text-left font-semibold text-sm truncate hover:text-primary hover:bg-transparent group-hover:text-foreground justify-start min-w-0 flex-1"
                    title={t('playerDetails.open') || 'Szczegóły zawodnika'}
                  >
                    <span className={cn('truncate', isAbsent ? 'line-through text-muted-foreground' : 'text-foreground')}>
                      {player.nickname}
                    </span>
                  </Button>
                </div>
              )}

              {player.user_id && (
                <TooltipGuide content={t('playerDetails.viewProfile') || 'Zobacz profil'}>
                  <Link
                    href={`/player/${player.user_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 transition-opacity p-1 text-muted-foreground hover:text-primary rounded-md hover:bg-muted/30"
                    aria-label={t('playerDetails.viewProfile') || 'Zobacz profil'}
                  >
                    <ExternalLink className="size-3.5" />
                  </Link>
                </TooltipGuide>
              )}
            </div>

            {/* Bottom row on mobile (indented) / Right section on desktop: Badges & Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 pl-[34px] sm:pl-0 flex-wrap sm:flex-nowrap">
              {player.is_unpaired && (
                <span className="sm:hidden px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 shrink-0">
                  {t('soloFreeAgentBadge') || 'Solo'}
                </span>
              )}

              {/* Attendance Interactive Pill */}
              {isOpen && onToggleCheckIn ? (
                <TooltipGuide
                  content={
                    isConfirmed
                      ? t('checkIn.toggleRegistered') || 'Cofnij potwierdzenie obecności'
                      : isAbsent
                      ? t('checkIn.restorePresence') || 'Przywróć obecność'
                      : t('checkIn.toggleConfirmed') || 'Potwierdź obecność'
                  }
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isUpdatingCheckIn}
                    onClick={() => onToggleCheckIn(player.id)}
                    className={cn(
                      'h-7 sm:h-8 px-2.5 sm:px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all enabled:active:scale-[0.96]',
                      isConfirmed
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/40'
                        : isAbsent
                        ? 'border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20 hover:border-destructive/40'
                        : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 hover:border-amber-500/40'
                    )}
                  >
                    {isUpdatingCheckIn ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : isConfirmed ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : isAbsent ? (
                      <UserX className="size-3.5" />
                    ) : (
                      <Clock className="size-3.5" />
                    )}
                    <span>
                      {isConfirmed
                        ? t('checkIn.confirmed') || 'Potwierdzony'
                        : isAbsent
                        ? t('checkIn.absent') || 'Nieobecny'
                        : t('checkIn.registered') || 'Oczekujący'}
                    </span>
                  </Button>
                </TooltipGuide>
              ) : (
                <Badge
                  variant="outline"
                  className={cn(
                    'h-7 sm:h-8 text-xs font-medium px-2.5 rounded-full gap-1.5',
                    isConfirmed
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : isAbsent
                      ? 'border-destructive/30 bg-destructive/10 text-destructive'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                  )}
                >
                  {isConfirmed ? (
                    <CheckCircle2 className="size-3.5" />
                  ) : isAbsent ? (
                    <UserX className="size-3.5" />
                  ) : (
                    <Clock className="size-3.5" />
                  )}
                  <span>
                    {isConfirmed
                      ? t('checkIn.confirmed') || 'Potwierdzony'
                      : isAbsent
                      ? t('checkIn.absent') || 'Nieobecny'
                      : t('checkIn.registered') || 'Oczekujący'}
                  </span>
                </Badge>
              )}

              {/* Fee Interactive Pill / Badge */}
              {requiresFee && (
                isOpen && onToggleFee ? (
                  <TooltipGuide
                    content={
                      hasFeePaid
                        ? t('feeStatusPaidToggle') || 'Opłacone (kliknij, aby cofnąć)'
                        : t('feeStatusUnpaidToggle') || 'Oznacz wpisowe jako opłacone'
                    }
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isUpdatingFee}
                      onClick={() => onToggleFee(player.id)}
                      className={cn(
                        'h-7 sm:h-8 px-2 sm:px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all enabled:active:scale-[0.96]',
                        hasFeePaid
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-500/40'
                          : 'border-border/50 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/40 hover:border-border'
                      )}
                    >
                      {isUpdatingFee ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Banknote className={cn('size-3.5', hasFeePaid ? '' : 'opacity-50')} />
                      )}
                      <span className="hidden sm:inline">
                        {hasFeePaid ? t('feeStatusPaid') || 'Opłacone' : t('feeStatusUnpaid') || 'Brak wpłaty'}
                      </span>
                    </Button>
                  </TooltipGuide>
                ) : hasFeePaid ? (
                  <Badge
                    variant="outline"
                    className="h-7 sm:h-8 text-xs font-medium px-2.5 rounded-full border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 gap-1.5"
                  >
                    <Banknote className="size-3.5" />
                    <span className="hidden sm:inline">{t('feeStatusPaid') || 'Opłacone'}</span>
                  </Badge>
                ) : null
              )}

              {/* Action Dropdown Menu */}
              <div className="ml-auto sm:ml-0">
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <IconButton label={tCommon('moreActions')}>
                      <MoreVertical />
                    </IconButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    {onSelectPlayer && (
                      <DropdownMenuItem onClick={() => onSelectPlayer(player)}>
                        <FileText className="size-4 mr-2" />
                        <span>{t('playerDetails.open') || 'Szczegóły zawodnika'}</span>
                      </DropdownMenuItem>
                    )}

                    {player.user_id && (
                      <DropdownMenuItem asChild>
                        <Link
                          href={`/player/${player.user_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cursor-pointer"
                        >
                          <User className="size-4 mr-2" />
                          <span>{t('playerDetails.viewProfile') || 'Zobacz profil'}</span>
                        </Link>
                      </DropdownMenuItem>
                    )}

                    {tournamentStatus === 'in_progress' && onSubstitutePlayer && (() => {
                      const hasPlayed = playedPlayerIds?.has(player.id) ?? false;
                      return (
                        <DropdownMenuItem
                          disabled={hasPlayed}
                          onClick={() => {
                            if (!hasPlayed) onSubstitutePlayer(player);
                          }}
                          className={cn(
                            hasPlayed && 'opacity-50 cursor-not-allowed text-muted-foreground'
                          )}
                          title={
                            hasPlayed
                              ? t('roster.substituteDisabledPlayedMatch') || 'Gracz rozegrał już mecz w tym turnieju'
                              : undefined
                          }
                        >
                          <ArrowLeftRight className={cn('size-4 mr-2', hasPlayed ? 'text-muted-foreground' : 'text-primary')} />
                          <span>{t('roster.substituteBtn') || 'Zastąp gracza'}</span>
                        </DropdownMenuItem>
                      );
                    })()}

                    {isOpen && onMarkAbsent && !isAbsent && (
                      <DropdownMenuItem onClick={() => onMarkAbsent(player.id)}>
                        <UserX className="size-4 mr-2 text-destructive" />
                        <span>{t('checkIn.markAbsent') || 'Oznacz jako nieobecny'}</span>
                      </DropdownMenuItem>
                    )}

                    {isOpen && onUnpairPlayer && player.team_player2_name && !player.is_unpaired && (
                      <DropdownMenuItem onClick={() => onUnpairPlayer(player.id)}>
                        <ArrowLeftRight className="size-4 mr-2 text-amber-400" />
                        <span>{t('unpairTeamBtn') || 'Rozdziel parę'}</span>
                      </DropdownMenuItem>
                    )}

                    {isOpen && onToggleCheckIn && isAbsent && (
                      <DropdownMenuItem onClick={() => onToggleCheckIn(player.id)}>
                        <RotateCcw className="size-4 mr-2 text-emerald-400" />
                        <span>{t('checkIn.restorePresence') || 'Przywróć obecność'}</span>
                      </DropdownMenuItem>
                    )}

                    {isOpen && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => handleRemovePlayer(player.id)}
                          disabled={isRemoving}
                          className="text-destructive focus:text-destructive focus:bg-destructive/10"
                        >
                          {isRemoving ? (
                            <Loader2 className="size-4 mr-2 animate-spin" />
                          ) : (
                            <Trash2 className="size-4 mr-2" />
                          )}
                          <span>{t('playersManagement.removePlayer')}</span>
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
