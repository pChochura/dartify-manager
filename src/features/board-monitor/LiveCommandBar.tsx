'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Play,
  RotateCcw,
  Trash2,
  Tv,
  KeyRound,
  Plus,
  MoreVertical,
  AlertCircle,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DivisionDropdown } from '@/features/tournament-divisions/DivisionDropdown';
import type { DivisionItem } from '@/features/tournament-divisions/DivisionSwitcherBar';
import type { TournamentRemainingTimeEstimate } from '@/domain/tournament/remaining-time';
import { cn } from '@/lib/utils';

export interface LiveCommandBarProps {
  tournamentId: string;
  tournamentName?: string;
  divisions: DivisionItem[];
  estimate: TournamentRemainingTimeEstimate;
  autoAssignBoards: boolean;
  isUpdatingSettings: boolean;
  onToggleAutoAssign: () => void;
  dispatchCount: number;
  isDispatching: boolean;
  onDispatch: () => void;
  isReadyToAdvance: boolean;
  onAdvance: () => void;
  onOpenShareAccess: () => void;
  onAddBoard: () => void;
  canRollback: boolean;
  onRollback: () => void;
  onCancelTournament: () => void;
  onDeleteTournament: () => void;
  className?: string;
}

export function LiveCommandBar({
  tournamentId,
  divisions,
  estimate,
  autoAssignBoards,
  isUpdatingSettings,
  onToggleAutoAssign,
  dispatchCount,
  isDispatching,
  onDispatch,
  isReadyToAdvance,
  onAdvance,
  onOpenShareAccess,
  onAddBoard,
  canRollback,
  onRollback,
  onCancelTournament,
  onDeleteTournament,
  className,
}: LiveCommandBarProps) {
  const t = useTranslations('Tournament');
  const tMonitor = useTranslations('Tournament.boardMonitor');

  const {
    isCompleted,
    totalMatches,
    completedMatches,
    hours,
    minutes,
    estimatedCompletionDate,
  } = estimate;

  const timeValue = isCompleted
    ? tMonitor('remainingTimeCompleted')
    : hours > 0
    ? tMonitor('remainingTimeValueHoursMinutes', { hours, minutes })
    : tMonitor('remainingTimeValueMinutes', { minutes });

  const eta = estimatedCompletionDate
    ? estimatedCompletionDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
    : null;

  return (
    <header
      className={cn(
        'sticky top-16 z-40 h-11 sm:h-12 w-full border-b border-border/40 bg-card/25 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 select-none',
        className
      )}
    >
      {/* Left: LIVE Status + Division Dropdown + Pacing Stats */}
      <div className="flex items-center gap-3 min-w-0">
        <StatusBadge tone="positive" live={true} className="shrink-0 text-[10px] uppercase font-mono px-2 py-0.5">
          LIVE
        </StatusBadge>

        {divisions.length > 0 && (
          <DivisionDropdown
            currentTournamentId={tournamentId}
            divisions={divisions}
          />
        )}

        {/* Minimal Stats (Time left · Matches) */}
        <div
          className="hidden md:flex items-center gap-2 text-xs font-mono text-muted-foreground shrink-0 border-l border-border/40 pl-3 py-1"
          title={eta ? tMonitor('estimatedCompletionTime', { time: eta }) : undefined}
        >
          <span className="text-foreground font-semibold tabular-nums">{timeValue}</span>
          <span className="text-muted-foreground/60">•</span>
          <span className="tabular-nums">
            {tMonitor('matchesProgressLabel', {
              completed: completedMatches,
              total: totalMatches,
            })}
          </span>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Auto Assign Toggle */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isUpdatingSettings}
          onClick={onToggleAutoAssign}
          title={tMonitor('toggleAutoAssign')}
          className={cn(
            'h-8 px-2.5 rounded-lg border font-semibold text-xs gap-1.5 transition-all cursor-pointer',
            autoAssignBoards
              ? 'border-emerald-500/40 bg-emerald-500/[0.08] text-foreground hover:bg-emerald-500/[0.14]'
              : 'border-amber-500/40 bg-amber-500/[0.08] text-amber-400 hover:bg-amber-500/[0.12]'
          )}
        >
          {autoAssignBoards ? (
            <span className="size-1.5 rounded-full bg-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="size-3 text-amber-400 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {autoAssignBoards ? tMonitor('autoAssignActive') : tMonitor('autoAssignPaused')}
          </span>
        </Button>

        {/* Call Ready Dispatch Button */}
        {dispatchCount > 0 && (
          <Button
            type="button"
            size="sm"
            disabled={isDispatching}
            onClick={onDispatch}
            title="C"
            className="h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96] shrink-0"
          >
            <Play className="size-3 fill-current" />
            <span>{isDispatching ? tMonitor('dispatching') : tMonitor('dispatchReadyBtn', { count: dispatchCount })}</span>
            <kbd className="hidden sm:inline font-mono text-[9px] border border-primary-foreground/30 px-1 rounded leading-none">
              C
            </kbd>
          </Button>
        )}

        {/* Advance to next phase (if ready) */}
        {isReadyToAdvance && (
          <Button
            type="button"
            size="sm"
            onClick={onAdvance}
            className="h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96] shrink-0"
          >
            <Play className="size-3 fill-current" />
            <span className="hidden sm:inline">{t('advanceToNextPhase')}</span>
          </Button>
        )}

        {/* Overflow Menu (⋯) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="size-8 rounded-lg border-border/50 bg-card/40 text-muted-foreground hover:text-foreground hover:bg-card/70 shrink-0 cursor-pointer"
              title={tMonitor('moreActions')}
              aria-label={tMonitor('moreActions')}
            >
              <MoreVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-60 sm:w-64 p-1.5 rounded-2xl border border-border/50 bg-popover shadow-xl">
            {/* Share & Access */}
            <DropdownMenuItem onClick={onOpenShareAccess} className="gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
              <KeyRound className="size-4 text-muted-foreground shrink-0" />
              <span>{tMonitor('liveBarAccess')}</span>
            </DropdownMenuItem>

            {/* TV View */}
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={`/tv/${tournamentId}`} target="_blank" className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-foreground hover:bg-muted/40">
                <Tv className="size-4 text-muted-foreground shrink-0" />
                <span>{t('tvView')}</span>
              </Link>
            </DropdownMenuItem>

            {/* Add Dartboard */}
            <DropdownMenuItem onClick={onAddBoard} className="gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
              <Plus className="size-4 text-muted-foreground shrink-0" />
              <span>{tMonitor('addBoardBtn')}</span>
            </DropdownMenuItem>

            {/* Rollback Phase */}
            {canRollback && (
              <DropdownMenuItem onClick={onRollback} className="gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer">
                <RotateCcw className="size-4 text-muted-foreground shrink-0" />
                <span>{t('rollbackPhase')}</span>
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator className="my-1 bg-border/40" />

            {/* Cancel / Reopen Setup */}
            <DropdownMenuItem onClick={onCancelTournament} className="gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer">
              <RotateCcw className="size-4 text-muted-foreground shrink-0" />
              <span>{t('cancelStartedTournament')}</span>
            </DropdownMenuItem>

            {/* Delete Tournament */}
            <DropdownMenuItem onClick={onDeleteTournament} className="gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-destructive hover:bg-destructive/10 focus:text-destructive cursor-pointer">
              <Trash2 className="size-4 text-destructive shrink-0" />
              <span>{t('deleteTournament')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
