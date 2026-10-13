'use client';

import React from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MoreVertical,
  RotateCcw,
  Trash2,
  UserX,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TooltipGuide } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { resolveCheckInStatus } from '@/domain/tournament/roster';
import type { RosterPlayer, Translator } from './model';

interface Props {
  t: Translator;
  players: RosterPlayer[];
  filteredPlayers: RosterPlayer[];
  isOpen: boolean;
  removingId: string | null;
  updatingCheckInId?: string | null;
  updatingFeeId?: string | null;
  onRemove: (playerId: string) => void;
  onToggleCheckIn?: (playerId: string) => void;
  onToggleFee?: (playerId: string) => void;
  onMarkAbsent?: (playerId: string) => void;
  onSelectPlayer?: (player: RosterPlayer) => void;
}

export function PlayerRosterList({
  t,
  players: localPlayers,
  filteredPlayers,
  isOpen,
  removingId,
  updatingCheckInId,
  updatingFeeId,
  onRemove: handleRemovePlayer,
  onToggleCheckIn,
  onToggleFee,
  onMarkAbsent,
  onSelectPlayer,
}: Props) {
  const tCommon = useTranslations('Common');
  return (
    <>
      {localPlayers.length === 0 ? (
        <div className="p-8 border border-dashed border-border/70 rounded-xl bg-card/20 text-center flex flex-col items-center gap-2">
          <Clock className="w-8 h-8 text-muted-foreground/60" />
          <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
            {t('noPlayersYet')}
          </p>
        </div>
      ) : filteredPlayers.length === 0 ? (
        <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border/50 rounded-xl">
          {t('playersManagement.noSearchResults') || 'No players found matching your search.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[500px] overflow-y-auto stylized-scrollbar pr-1">
          {filteredPlayers.map((player) => {
            const originalIndex = localPlayers.findIndex((p) => p.id === player.id);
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
                className={`p-2.5 sm:p-3 rounded-2xl border transition-all flex items-center justify-between group gap-2 ${
                  isAbsent
                    ? 'border-border/40 bg-muted/10 opacity-70'
                    : isConfirmed
                    ? 'border-emerald-500/20 bg-muted/20 hover:border-emerald-500/40'
                    : 'border-border/60 bg-muted/20 hover:border-border/90'
                } ${isRemoving ? 'opacity-40 pointer-events-none' : ''}`}
              >
                {/* Player identity & status pills */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg border font-bold text-xs flex items-center justify-center shrink-0 ${
                      isAbsent
                        ? 'bg-muted text-muted-foreground border-border/50'
                        : isConfirmed
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                        : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                    }`}
                  >
                    #{originalIndex + 1}
                  </div>

                  <div className="flex flex-col min-w-0 gap-0.5">
                    <span
                      className={`font-semibold text-sm truncate ${
                        isAbsent ? 'line-through text-muted-foreground' : 'text-foreground'
                      }`}
                      title={player.nickname}
                    >
                      {player.nickname}
                    </span>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {isConfirmed && (
                        <Badge
                          variant="outline"
                          className="text-[10px] font-medium py-0 px-1.5 h-4 bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        >
                          {t('checkIn.confirmed') || 'Potwierdzony'}
                        </Badge>
                      )}
                      {status === 'registered' && (
                        <Badge
                          variant="outline"
                          className="text-[10px] font-medium py-0 px-1.5 h-4 bg-amber-500/10 text-amber-400 border-amber-500/20"
                        >
                          {t('checkIn.registered') || 'Oczekujący'}
                        </Badge>
                      )}
                      {isAbsent && (
                        <Badge
                          variant="outline"
                          className="text-[10px] font-medium py-0 px-1.5 h-4 bg-destructive/10 text-destructive border-destructive/20"
                        >
                          {t('checkIn.absent') || 'Nieobecny'}
                        </Badge>
                      )}
                      {hasFeePaid && (
                        <Badge
                          variant="outline"
                          className="text-[10px] font-medium py-0 px-1.5 h-4 bg-emerald-500/10 text-emerald-400 border-emerald-500/20 gap-0.5"
                        >
                          <Banknote className="size-2.5" />
                          <span>{t('feeStatusPaid') || 'Opłacone'}</span>
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action buttons with >= 8px gap */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Check-in toggle */}
                  {onToggleCheckIn && (
                    <TooltipGuide
                      content={
                        isConfirmed
                          ? t('checkIn.toggleRegistered') || 'Cofnij potwierdzenie obecności'
                          : t('checkIn.toggleConfirmed') || 'Potwierdź obecność'
                      }
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isUpdatingCheckIn}
                        onClick={() => onToggleCheckIn(player.id)}
                        aria-label={
                          isConfirmed
                            ? t('checkIn.toggleRegistered') || 'Cofnij potwierdzenie obecności'
                            : t('checkIn.toggleConfirmed') || 'Potwierdź obecność'
                        }
                        className={`w-8 h-8 rounded-xl transition-all enabled:active:scale-[0.96] ${
                          isConfirmed
                            ? 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10'
                            : 'text-muted-foreground/40 hover:text-emerald-400 hover:bg-emerald-500/10'
                        }`}
                      >
                        {isUpdatingCheckIn ? (
                          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                        ) : (
                          <CheckCircle2
                            className={`w-4 h-4 ${isConfirmed ? 'stroke-[2.5]' : 'stroke-[1.75]'}`}
                          />
                        )}
                      </Button>
                    </TooltipGuide>
                  )}

                  {/* Fee paid toggle */}
                  {onToggleFee && (
                    <TooltipGuide
                      content={
                        hasFeePaid
                          ? t('feeStatusPaidToggle') || 'Opłacone (kliknij, aby cofnąć)'
                          : t('feeStatusUnpaidToggle') || 'Oznacz wpisowe jako opłacone'
                      }
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isUpdatingFee}
                        onClick={() => onToggleFee(player.id)}
                        aria-label={
                          hasFeePaid
                            ? t('feeStatusPaidToggle') || 'Opłacone (kliknij, aby cofnąć)'
                            : t('feeStatusUnpaidToggle') || 'Oznacz wpisowe jako opłacone'
                        }
                        className={`w-8 h-8 rounded-xl transition-all enabled:active:scale-[0.96] ${
                          hasFeePaid
                            ? 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10'
                            : 'text-muted-foreground/40 hover:text-emerald-400 hover:bg-emerald-500/10'
                        }`}
                      >
                        {isUpdatingFee ? (
                          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                        ) : (
                          <Banknote
                            className={`w-4 h-4 ${hasFeePaid ? 'stroke-[2.5]' : 'stroke-[1.75]'}`}
                          />
                        )}
                      </Button>
                    </TooltipGuide>
                  )}

                  {/* Player details modal trigger */}
                  {onSelectPlayer && (
                    <TooltipGuide content={t('playerDetails.open') || 'Szczegóły zawodnika'}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => onSelectPlayer(player)}
                        aria-label={t('playerDetails.open') || 'Szczegóły zawodnika'}
                        className="w-8 h-8 rounded-xl text-muted-foreground/50 hover:text-foreground hover:bg-muted/50 transition-colors enabled:active:scale-[0.96]"
                      >
                        <FileText className="w-4 h-4" />
                      </Button>
                    </TooltipGuide>
                  )}

                  {/* Dropdown for Absent / Remove */}
                  {isOpen && (
                    <DropdownMenu>
                      <TooltipGuide content={tCommon('moreActions')}>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={tCommon('moreActions')}
                            className="w-8 h-8 rounded-xl text-muted-foreground/50 hover:text-foreground hover:bg-muted/50 transition-colors enabled:active:scale-[0.96]"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                      </TooltipGuide>
                      <DropdownMenuContent align="end" className="w-48">
                        {onSelectPlayer && (
                          <DropdownMenuItem onClick={() => onSelectPlayer(player)}>
                            <FileText className="size-4 mr-2" />
                            <span>{t('playerDetails.open') || 'Szczegóły i dane'}</span>
                          </DropdownMenuItem>
                        )}

                        {onMarkAbsent && !isAbsent && (
                          <DropdownMenuItem onClick={() => onMarkAbsent(player.id)}>
                            <UserX className="size-4 mr-2 text-destructive" />
                            <span>{t('checkIn.markAbsent') || 'Oznacz jako nieobecny'}</span>
                          </DropdownMenuItem>
                        )}

                        {onToggleCheckIn && isAbsent && (
                          <DropdownMenuItem onClick={() => onToggleCheckIn(player.id)}>
                            <RotateCcw className="size-4 mr-2 text-emerald-400" />
                            <span>{t('checkIn.restorePresence') || 'Przywróć obecność'}</span>
                          </DropdownMenuItem>
                        )}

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
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
