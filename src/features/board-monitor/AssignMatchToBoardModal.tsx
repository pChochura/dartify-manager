'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Clock,
  Target,
  Play,
  Loader2,
  X,
  User,
} from '@/components/icons';
import type { QueueItem } from '@/domain/tournament/board-allocation';
import type { BoardRow, PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';

interface AssignMatchToBoardModalProps {
  board: BoardRow | null;
  isOpen: boolean;
  onClose: () => void;
  queue: QueueItem[];
  playerMap: Map<string, PlayerRow>;
  onAssignMatch: (matchId: string, boardId: string) => Promise<void>;
}

export function AssignMatchToBoardModal({
  board,
  isOpen,
  onClose,
  queue,
  playerMap,
  onAssignMatch,
}: AssignMatchToBoardModalProps) {
  const t = useTranslations('Tournament.boardMonitor');
  const tCommon = useTranslations('Common');
  const [assigningMatchId, setAssigningMatchId] = useState<string | null>(null);

  if (!board) return null;

  const handleAssign = async (matchId: string) => {
    if (!board || assigningMatchId) return;
    setAssigningMatchId(matchId);
    try {
      await onAssignMatch(matchId, board.id);
      onClose();
    } finally {
      setAssigningMatchId(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !assigningMatchId && onClose()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/60 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="size-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <Target className="size-4 text-primary" />
            </div>
            <div className="flex flex-col min-w-0">
              <DialogHeader className="p-0 text-left space-y-0">
                <DialogTitle className="font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate flex items-center gap-2">
                  <span>{t('assignModalTitle', { number: board.board_number })}</span>
                </DialogTitle>
              </DialogHeader>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {t('assignModalSubtitle')}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            disabled={Boolean(assigningMatchId)}
            onClick={onClose}
            aria-label={tCommon('close')}
            className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
          >
            <X className="size-4" />
          </Button>
        </div>

        {/* Matches List */}
        <div className="flex-1 overflow-y-auto overscroll-contain max-h-[60vh] sm:max-h-[420px] p-4 sm:p-5 flex flex-col gap-2.5 stylized-scrollbar">
          {queue.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <div className="size-12 rounded-2xl bg-muted/20 border border-border/40 flex items-center justify-center">
                <Clock className="size-6 stroke-1 text-muted-foreground/60" />
              </div>
              <div className="flex flex-col gap-1 max-w-[280px]">
                <span className="font-semibold text-xs text-foreground">
                  {t('assignModalEmpty')}
                </span>
                <span className="text-[11px] text-muted-foreground leading-relaxed">
                  {t('assignModalEmptyDesc')}
                </span>
              </div>
            </div>
          ) : (
            queue.map((item) => {
              const p1 = item.player1Id ? playerMap.get(item.player1Id) : null;
              const p2 = item.player2Id ? playerMap.get(item.player2Id) : null;
              const isAssigningThis = assigningMatchId === item.matchId;

              const mins = Math.floor(item.restRemainingSeconds / 60);
              const secs = item.restRemainingSeconds % 60;
              const restTimeFormatted = `${mins}:${secs.toString().padStart(2, '0')}`;

              const isUnpaired = item.status === 'unpaired';
              const isPlayerBusy = item.status === 'player_busy';
              const isResting = item.status === 'resting';
              const isReady = item.status === 'ready';
              const isRefBusy = item.status === 'referee_busy';

              const canAssign = !isUnpaired && !isPlayerBusy;

              return (
                <div
                  key={item.matchId}
                  className={cn(
                    'rounded-xl border p-3 flex flex-col gap-2.5 transition-all duration-150 backdrop-blur-xs',
                    isReady
                      ? 'border-emerald-500/30 bg-emerald-500/[0.04]'
                      : isResting
                      ? 'border-amber-500/30 bg-amber-500/[0.04]'
                      : 'border-border/40 bg-card/20'
                  )}
                >
                  {/* Top Bar: Match Order & Status Pill */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded-md bg-muted/30 border border-border/40 text-muted-foreground">
                      {item.groupNumber !== null
                        ? `Grupa ${item.groupNumber} • Mecz #${item.matchOrder}`
                        : `Runda ${item.round} • Mecz #${item.matchOrder}`}
                    </span>

                    {isReady && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold border-emerald-500/30 bg-emerald-500/10 text-emerald-400 gap-1 px-2 py-0.5"
                      >
                        <span className="size-1.5 rounded-full bg-emerald-400" />
                        <span>{t('statusReady')}</span>
                      </Badge>
                    )}

                    {isResting && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold border-amber-500/30 bg-amber-500/10 text-amber-400 gap-1 px-2 py-0.5"
                      >
                        <Clock className="size-3" />
                        <span>{t('statusResting', { time: restTimeFormatted })}</span>
                      </Badge>
                    )}

                    {isPlayerBusy && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-medium border-border/40 bg-muted/20 text-muted-foreground px-2 py-0.5"
                      >
                        {t('statusPlayerBusy')}
                      </Badge>
                    )}

                    {isRefBusy && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-medium border-amber-500/30 bg-amber-500/10 text-amber-400 px-2 py-0.5"
                      >
                        {t('statusRefereeBusy')}
                      </Badge>
                    )}

                    {isUnpaired && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-medium border-border/40 bg-muted/20 text-muted-foreground px-2 py-0.5"
                      >
                        {t('statusUnpaired')}
                      </Badge>
                    )}
                  </div>

                  {/* Players Row */}
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className="size-6 rounded-md bg-muted/20 border border-border/40 flex items-center justify-center shrink-0">
                        <User className="size-3 text-muted-foreground" />
                      </div>
                      <span className="font-semibold text-xs sm:text-sm text-foreground truncate">
                        {p1?.nickname || 'P1'}
                      </span>
                    </div>

                    <span className="text-[10px] font-extrabold uppercase text-muted-foreground/60 px-1 shrink-0">
                      vs
                    </span>

                    <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
                      <span className="font-semibold text-xs sm:text-sm text-foreground truncate">
                        {p2?.nickname || 'P2'}
                      </span>
                      <div className="size-6 rounded-md bg-muted/20 border border-border/40 flex items-center justify-center shrink-0">
                        <User className="size-3 text-muted-foreground" />
                      </div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="pt-1 flex items-center justify-end">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canAssign || Boolean(assigningMatchId)}
                      onClick={() => handleAssign(item.matchId)}
                      className={cn(
                        'h-8 px-3 text-xs font-bold rounded-xl gap-1.5 transition-all shadow-xs',
                        canAssign
                          ? 'bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer enabled:active:scale-[0.96]'
                          : 'opacity-50 cursor-not-allowed'
                      )}
                    >
                      {isAssigningThis ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>{t('callingToBoard')}</span>
                        </>
                      ) : (
                        <>
                          <Play className="size-3 fill-current" />
                          <span>{t('callToBoardBtn')}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
