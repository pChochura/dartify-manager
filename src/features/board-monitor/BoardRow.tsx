'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Play,
  CheckCircle2,
  Plus,
  Loader2,
  MoreVertical,
  Smartphone,
  RotateCcw,
  Radio,
  QrCode,
  Layers,
  Trash2,
  Check,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { CallingMatchStatus } from '@/domain/tournament/board-allocation';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';

export interface BoardRowItemProps {
  board: BoardRow;
  currentMatch: MatchRow | null;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  callingStatus: CallingMatchStatus | null;
  assignedGroupNumber: number | null;
  distinctGroups?: number[];
  totalBoards?: number;
  onStartMatch: (matchId: string, boardId: string) => void;
  onSettleMatch: (match: MatchRow) => void;
  onAssignMatch: (board: BoardRow) => void;
  onRecallMatch?: (matchId: string, boardId: string) => void;
  onPairStation?: (board: BoardRow) => void;
  onShowQr?: (board: BoardRow) => void;
  onAssignGroup?: (boardNumber: number, groupNumber: number) => void;
  onRemoveBoard?: (board: BoardRow) => void;
  isStartingMatch: boolean;
  isRecallingMatch?: boolean;
}

export function BoardRowItem({
  board,
  currentMatch,
  player1,
  player2,
  callingStatus,
  assignedGroupNumber,
  distinctGroups = [],
  totalBoards = 1,
  onStartMatch,
  onSettleMatch,
  onAssignMatch,
  onRecallMatch,
  onPairStation,
  onShowQr,
  onAssignGroup,
  onRemoveBoard,
  isStartingMatch,
  isRecallingMatch = false,
}: BoardRowItemProps) {
  const t = useTranslations('Tournament');
  const tMonitor = useTranslations('Tournament.boardMonitor');
  const tBracket = useTranslations('Tournament.bracket');

  const [menuOpen, setMenuOpen] = useState(false);

  const isCalling = (board.status === 'calling' || currentMatch?.status === 'calling') && Boolean(currentMatch);
  const isInProgress = (board.status === 'active' || currentMatch?.status === 'in_progress') && Boolean(currentMatch);
  const isActive = isCalling || isInProgress;

  const handleRowClick = () => {
    if (isCalling && currentMatch) {
      onStartMatch(currentMatch.id, board.id);
    } else if (currentMatch) {
      onSettleMatch(currentMatch);
    } else {
      onAssignMatch(board);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleRowClick}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenuOpen(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleRowClick();
        }
      }}
      className={cn(
        'w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer select-none group',
        'hover:bg-muted/25 focus-visible:outline-none focus-visible:bg-muted/25',
        isCalling && callingStatus?.isOverdue && 'bg-red-500/[0.04]',
        isCalling && !callingStatus?.isOverdue && 'bg-amber-500/[0.03]'
      )}
    >
      {/* 1. Board Number + Status Dot & Text (Clean, no badges) */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0 min-w-[110px] sm:min-w-[130px]">
        {/* Simple mono board number */}
        <span className="font-mono text-sm sm:text-base font-bold text-foreground tabular-nums w-7 sm:w-8 shrink-0">
          #{board.board_number}
        </span>

        {/* Minimal Status Dot + Label */}
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              'size-2 rounded-full shrink-0',
              isCalling
                ? callingStatus?.isOverdue
                  ? 'bg-red-500 animate-pulse'
                  : 'bg-amber-400'
                : isActive
                ? 'bg-emerald-500'
                : 'bg-muted-foreground/30'
            )}
          />
          <span
            className={cn(
              'text-xs font-medium',
              isCalling
                ? callingStatus?.isOverdue
                  ? 'text-red-500 dark:text-red-400 font-mono font-semibold'
                  : 'text-amber-500 dark:text-amber-400 font-mono'
                : isActive
                ? 'text-emerald-500 dark:text-emerald-400'
                : 'text-muted-foreground'
            )}
          >
            {isCalling
              ? callingStatus?.isOverdue
                ? `${callingStatus.formattedElapsed} !`
                : callingStatus?.formattedElapsed || '0:00'
              : isActive
              ? t('boardStatus.active')
              : t('boardStatus.idle')}
          </span>
        </div>
      </div>

      {/* 2. Match Details (Clean typography, no badges) */}
      <div className="flex flex-col min-w-0 flex-1 justify-center px-1 sm:px-2">
        {isActive && currentMatch ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3 gap-0.5">
            {/* Players & Score */}
            <div className="flex items-center gap-2 text-xs sm:text-sm text-foreground truncate">
              <span className="truncate max-w-[120px] sm:max-w-[180px] font-semibold">
                {player1?.nickname || 'P1'}
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-primary tabular-nums shrink-0">
                {currentMatch.player1_legs_won} : {currentMatch.player2_legs_won}
              </span>
              <span className="truncate max-w-[120px] sm:max-w-[180px] font-semibold">
                {player2?.nickname || 'P2'}
              </span>
            </div>

            {/* Subtle Round / Group Subtext */}
            <span className="text-[11px] text-muted-foreground/80 truncate">
              {currentMatch.group_number !== null
                ? `${tBracket('groupLetter', { letter: formatGroupLetter(currentMatch.group_number) })} • ${tBracket('match', { order: currentMatch.match_order })}`
                : tMonitor('roundMatch', {
                    round: currentMatch.round,
                    order: currentMatch.match_order,
                  })}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{tMonitor('idleDesc')}</span>
            {assignedGroupNumber !== null && (
              <span className="text-[11px] text-muted-foreground/60">
                • {tBracket('groupLetter', { letter: formatGroupLetter(assignedGroupNumber) })}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. Action Dropdown Menu (Reusing standard More button) */}
      <div className="flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-xl text-muted-foreground/50 hover:text-foreground hover:bg-muted/40 transition-colors shrink-0 cursor-pointer enabled:active:scale-[0.96]"
              aria-label={tMonitor('board', { number: board.board_number })}
            >
              <MoreVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-60 sm:w-64 p-1.5 rounded-2xl border border-border/50 bg-popover shadow-xl"
          >
            {/* Context Header: Board # & State */}
            <div className="px-3 py-2 border-b border-border/40 mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-sm font-bold text-foreground shrink-0">
                  #{board.board_number}
                </span>
                <span className="text-xs text-muted-foreground truncate">
                  {isActive && currentMatch
                    ? `${player1?.nickname || 'P1'} vs ${player2?.nickname || 'P2'}`
                    : tMonitor('idle')}
                </span>
              </div>
              <span
                className={cn(
                  'size-2 rounded-full shrink-0',
                  isCalling
                    ? callingStatus?.isOverdue
                      ? 'bg-red-500 animate-pulse'
                      : 'bg-amber-400'
                    : isActive
                    ? 'bg-emerald-500'
                    : 'bg-muted-foreground/30'
                )}
              />
            </div>

            {/* Active / Calling Match Actions */}
            {currentMatch && (
              <>
                {isCalling && (
                  <DropdownMenuItem
                    disabled={isStartingMatch}
                    onClick={() => onStartMatch(currentMatch.id, board.id)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-foreground hover:bg-muted/40 cursor-pointer"
                  >
                    {isStartingMatch ? (
                      <Loader2 className="size-4 text-muted-foreground animate-spin shrink-0" />
                    ) : (
                      <Play className="size-4 text-muted-foreground fill-current shrink-0" />
                    )}
                    <span>{tMonitor('startMatchBtn')}</span>
                  </DropdownMenuItem>
                )}

                <DropdownMenuItem asChild>
                  <Link
                    href={isCalling ? `/match/${currentMatch.id}` : `/board/${board.id}`}
                    target="_blank"
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-foreground hover:bg-muted/40 cursor-pointer"
                  >
                    <Smartphone className="size-4 text-muted-foreground shrink-0" />
                    <span>{tMonitor('scorer')}</span>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={() => onSettleMatch(currentMatch)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-foreground hover:bg-muted/40 cursor-pointer"
                >
                  <CheckCircle2 className="size-4 text-muted-foreground shrink-0" />
                  <div className="flex items-center justify-between flex-1 gap-2">
                    <span>{tMonitor('settleMatch')}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {currentMatch.player1_legs_won} : {currentMatch.player2_legs_won}
                    </span>
                  </div>
                </DropdownMenuItem>

                {isCalling && onRecallMatch && (
                  <DropdownMenuItem
                    disabled={isRecallingMatch}
                    onClick={() => onRecallMatch(currentMatch.id, board.id)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/40 cursor-pointer"
                  >
                    <RotateCcw className="size-4 text-muted-foreground shrink-0" />
                    <span>{tMonitor('recallMatch')}</span>
                  </DropdownMenuItem>
                )}

                <DropdownMenuSeparator className="my-1 bg-border/40" />
              </>
            )}

            {/* Idle Board Actions */}
            {!currentMatch && (
              <>
                <DropdownMenuItem
                  onClick={() => onAssignMatch(board)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-foreground hover:bg-muted/40 cursor-pointer"
                >
                  <Plus className="size-4 text-muted-foreground shrink-0" />
                  <span>{tMonitor('assignMatchBtn')}</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1 bg-border/40" />
              </>
            )}

            {/* Station Hardware & Scorer QR */}
            {onPairStation && (
              <DropdownMenuItem
                onClick={() => onPairStation(board)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-foreground hover:bg-muted/40 cursor-pointer"
              >
                <Radio className="size-4 text-muted-foreground shrink-0" />
                <span>{tMonitor('pairStationTitle')}</span>
              </DropdownMenuItem>
            )}

            {onShowQr && (
              <DropdownMenuItem
                onClick={() => onShowQr(board)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-foreground hover:bg-muted/40 cursor-pointer"
              >
                <QrCode className="size-4 text-muted-foreground shrink-0" />
                <span>{tMonitor('qrButton')}</span>
              </DropdownMenuItem>
            )}

            {/* Group Pinning Submenu */}
            {distinctGroups.length > 0 && onAssignGroup && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-foreground hover:bg-muted/40 cursor-pointer">
                  <Layers className="size-4 text-muted-foreground shrink-0" />
                  <span className="flex-1 text-left">{tMonitor('dispatchModeGroupPinned')}</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="min-w-40 p-1.5 rounded-xl border border-border/50 bg-popover shadow-xl">
                  {distinctGroups.map((gNum) => {
                    const letter = formatGroupLetter(gNum);
                    const isSelected = assignedGroupNumber === gNum;
                    return (
                      <DropdownMenuItem
                        key={gNum}
                        onClick={() => onAssignGroup(board.board_number, gNum)}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium cursor-pointer hover:bg-muted/40"
                      >
                        <span>{tBracket('groupLetter', { letter })}</span>
                        {isSelected && <Check className="size-3.5 text-foreground shrink-0" />}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}

            {/* Remove Board */}
            {!isActive && totalBoards > 1 && onRemoveBoard && (
              <>
                <DropdownMenuSeparator className="my-1 bg-border/40" />
                <DropdownMenuItem
                  onClick={() => onRemoveBoard(board)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-destructive hover:bg-destructive/10 focus:text-destructive cursor-pointer"
                >
                  <Trash2 className="size-4 text-destructive shrink-0" />
                  <span>{tMonitor('removeBoardBtn')}</span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
