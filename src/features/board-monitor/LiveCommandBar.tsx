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
  AlertCircle,
  CheckCircle2,
  Loader2,
  Settings,
  Layers,
  Download,
  Check,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import { MoreMenu } from '@/components/ui/more-menu';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { DivisionDropdown } from '@/features/tournament-divisions/DivisionDropdown';
import type { DivisionItem } from '@/features/tournament-divisions/DivisionSwitcherBar';
import type { TournamentRemainingTimeEstimate } from '@/domain/tournament/remaining-time';
import { cn } from '@/lib/utils';

export interface LiveCommandBarProps {
  tournamentId: string;
  tournamentName?: string;
  status?: string;
  divisions: DivisionItem[];
  estimate?: TournamentRemainingTimeEstimate;
  // Live in-progress properties
  autoAssignBoards?: boolean;
  isUpdatingSettings?: boolean;
  onToggleAutoAssign?: () => void;
  dispatchCount?: number;
  isDispatching?: boolean;
  onDispatch?: () => void;
  isReadyToAdvance?: boolean;
  onAdvance?: () => void;
  canRollback?: boolean;
  onRollback?: () => void;
  onCancelTournament?: () => void;
  // Pre-start properties
  confirmedCount?: number;
  unconfirmedCount?: number;
  eligibleCount?: number;
  canStart?: boolean;
  isStarting?: boolean;
  isConfirmingAll?: boolean;
  onConfirmAll?: () => void;
  onStartTournament?: () => void;
  lanConnectedCount?: number;
  // Print & Fallback / Export actions
  onQuickScoreEntry?: () => void;
  onExportNakka?: () => void;
  isExportingNakka?: boolean;
  // Shared actions
  onOpenShareAccess: () => void;
  onAddBoard: () => void;
  onDeleteTournament: () => void;
  className?: string;
}

export function LiveCommandBar({
  tournamentId,
  status = 'in_progress',
  divisions,
  estimate,
  autoAssignBoards = true,
  isUpdatingSettings = false,
  onToggleAutoAssign,
  dispatchCount = 0,
  isDispatching = false,
  onDispatch,
  isReadyToAdvance = false,
  onAdvance,
  canRollback = false,
  onRollback,
  onCancelTournament,
  confirmedCount = 0,
  unconfirmedCount = 0,
  eligibleCount = 0,
  canStart = false,
  isStarting = false,
  isConfirmingAll = false,
  onConfirmAll,
  onStartTournament,
  lanConnectedCount,
  onQuickScoreEntry,
  onExportNakka,
  isExportingNakka = false,
  onOpenShareAccess,
  onAddBoard,
  onDeleteTournament,
  className,
}: LiveCommandBarProps) {
  const t = useTranslations('Tournament');
  const tMonitor = useTranslations('Tournament.boardMonitor');

  const isOpen = status === 'open';

  const {
    isCompleted,
    totalMatches,
    completedMatches,
    hours,
    minutes,
    estimatedCompletionDate,
  } = estimate || {
    isCompleted: false,
    totalMatches: 0,
    completedMatches: 0,
    hours: 0,
    minutes: 0,
    estimatedCompletionDate: null,
  };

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
        'sticky top-[calc(3.5rem+env(safe-area-inset-top,0px))] sm:top-[calc(4rem+env(safe-area-inset-top,0px))] z-40 h-11 sm:h-12 w-full max-w-full min-w-0 overflow-x-clip border-b border-border/40 bg-card/25 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 select-none',
        className
      )}
    >
      {/* Left: Status + Division Dropdown + Stats */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        {isOpen ? (
          <StatusBadge tone="neutral" className="shrink-0 text-[10px] uppercase font-mono px-2 py-0.5">
            {t('status.open')}
          </StatusBadge>
        ) : (
          <StatusBadge tone="positive" className="shrink-0 text-[10px] uppercase font-mono px-2 py-0.5">
            LIVE
          </StatusBadge>
        )}

        {divisions.length > 0 && (
          <DivisionDropdown
            currentTournamentId={tournamentId}
            divisions={divisions}
          />
        )}

        {isOpen ? (
          /* Pre-Start: Minimal Attendance Check-in Stats */
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-muted-foreground shrink-0 border-l border-border/40 pl-3 py-1">
            <span
              className={cn(
                'font-semibold tabular-nums',
                unconfirmedCount > 0 ? 'text-amber-400' : 'text-foreground'
              )}
            >
              {confirmedCount} / {eligibleCount > 0 ? eligibleCount : confirmedCount + unconfirmedCount}
            </span>
            <span className="text-muted-foreground/60">{t('checkIn.confirmedPlayers') || 'Potwierdzeni'}</span>
          </div>
        ) : (
          /* Live: Minimal Stats (Time left · Matches) */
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
        )}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {isOpen ? (
          /* Pre-Start Action Controls */
          <>
            {/* Confirm All Quick Action (desktop only, mobile in more menu) */}
            {unconfirmedCount > 0 && onConfirmAll && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isConfirmingAll || isStarting}
                onClick={onConfirmAll}
                className="hidden sm:inline-flex h-8 px-2.5 rounded-lg border-amber-500/40 bg-amber-500/[0.08] text-amber-300 hover:bg-amber-500/[0.14] font-semibold text-xs gap-1.5 cursor-pointer shrink-0"
              >
                {isConfirmingAll ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3 text-emerald-400" />
                )}
                <span>
                  {t('startDialog.confirmAllBtn', { count: unconfirmedCount })}
                </span>
              </Button>
            )}

            {/* Start Tournament Primary CTA */}
            {onStartTournament && (
              <Button
                type="button"
                size="sm"
                disabled={!canStart || isStarting}
                onClick={onStartTournament}
                className="h-8 px-2.5 sm:px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96] shrink-0"
              >
                {isStarting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Play className="size-3 fill-current" />
                )}
                <span>{t('startTournament')}</span>
              </Button>
            )}

            {/* Share Access Quick Action (desktop only, mobile in more menu) */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenShareAccess}
              className="hidden sm:inline-flex h-8 px-2.5 rounded-lg border-border/60 text-foreground font-semibold text-xs gap-1.5 cursor-pointer shrink-0"
            >
              <KeyRound className="size-3.5 text-muted-foreground" />
              <span className="hidden md:inline">{tMonitor('liveBarAccess')}</span>
            </Button>
          </>
        ) : (
          /* Live In-Progress Action Controls */
          <>
            {/* Auto Assign Toggle (desktop only, mobile in more menu) */}
            {onToggleAutoAssign && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUpdatingSettings}
                onClick={onToggleAutoAssign}
                title={tMonitor('toggleAutoAssign')}
                className={cn(
                  'hidden sm:inline-flex h-8 px-2.5 rounded-lg border font-semibold text-xs gap-1.5 transition-all cursor-pointer',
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
                <span className="hidden md:inline">
                  {autoAssignBoards ? tMonitor('autoAssignActive') : tMonitor('autoAssignPaused')}
                </span>
              </Button>
            )}

            {/* Call Ready Dispatch Button (compact on mobile) */}
            {dispatchCount > 0 && onDispatch && (
              <Button
                type="button"
                size="sm"
                disabled={isDispatching}
                onClick={onDispatch}
                title="C"
                className="h-8 px-2.5 sm:px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96] shrink-0"
              >
                {isDispatching ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Play className="size-3 fill-current" />
                )}
                <span className="hidden sm:inline">
                  {isDispatching ? tMonitor('dispatching') : tMonitor('dispatchReadyBtn', { count: dispatchCount })}
                </span>
                <span className="sm:hidden font-mono text-xs">
                  {dispatchCount}
                </span>
                <kbd className="hidden sm:inline font-mono text-[9px] border border-primary-foreground/30 px-1 rounded leading-none">
                  C
                </kbd>
              </Button>
            )}

            {/* Advance to next phase (if ready, desktop only, mobile in more menu) */}
            {isReadyToAdvance && onAdvance && (
              <Button
                type="button"
                size="sm"
                onClick={onAdvance}
                className="hidden sm:inline-flex h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96] shrink-0"
              >
                <Play className="size-3 fill-current" />
                <span>{t('advanceToNextPhase')}</span>
              </Button>
            )}
          </>
        )}

        {lanConnectedCount != null && lanConnectedCount > 0 && (
          <div
            className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-primary/40 bg-primary/10 text-primary text-xs font-semibold shrink-0 cursor-default"
            title={tMonitor('lanMeshTooltip')}
          >
            <span className="size-2 rounded-full bg-primary animate-pulse" />
            <span className="font-mono text-[11px] font-bold">
              {tMonitor('lanBoardsConnected', { count: lanConnectedCount })}
            </span>
          </div>
        )}

        {/* Overflow Menu */}
        <MoreMenu label={tMonitor('moreActions')} contentClassName="w-60 sm:w-64">
          {/* Live Stats summary on mobile */}
            {!isOpen && (completedMatches > 0 || totalMatches > 0) && (
              <div className="md:hidden px-2.5 py-1.5 text-xs font-mono text-muted-foreground flex items-center justify-between border-b border-border/40 mb-1">
                <span className="font-semibold text-foreground">{timeValue}</span>
                <span>
                  {tMonitor('matchesProgressLabel', {
                    completed: completedMatches,
                    total: totalMatches,
                  })}
                </span>
              </div>
            )}

            {/* Mobile LAN badge */}
            {lanConnectedCount != null && lanConnectedCount > 0 && (
              <div className="sm:hidden px-2.5 py-1.5 flex items-center gap-2 text-xs font-mono text-primary bg-primary/10 rounded-lg my-1">
                <span className="size-2 rounded-full bg-primary animate-pulse shrink-0" />
                <span className="font-bold">
                  {tMonitor('lanBoardsConnected', { count: lanConnectedCount })}
                </span>
              </div>
            )}

            {/* In-progress actions */}
            {!isOpen && (
              <>
                {/* Auto Assign Toggle */}
                {onToggleAutoAssign && (
                  <DropdownMenuItem
                    onClick={onToggleAutoAssign}
                    disabled={isUpdatingSettings}
                    className="cursor-pointer"
                  >
                    {autoAssignBoards ? (
                      <span className="size-2 rounded-full bg-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="size-4 text-amber-400 shrink-0" />
                    )}
                    <span>
                      {autoAssignBoards ? tMonitor('autoAssignActive') : tMonitor('autoAssignPaused')}
                    </span>
                  </DropdownMenuItem>
                )}

                {/* Dispatch Ready */}
                {dispatchCount > 0 && onDispatch && (
                  <DropdownMenuItem
                    onClick={onDispatch}
                    disabled={isDispatching}
                    className="cursor-pointer text-primary font-bold"
                  >
                    {isDispatching ? (
                      <Loader2 className="size-4 animate-spin shrink-0" />
                    ) : (
                      <Play className="size-4 fill-current shrink-0" />
                    )}
                    <span>
                      {isDispatching
                        ? tMonitor('dispatching')
                        : tMonitor('dispatchReadyBtn', { count: dispatchCount })}
                    </span>
                  </DropdownMenuItem>
                )}

                {/* Advance to next phase */}
                {isReadyToAdvance && onAdvance && (
                  <DropdownMenuItem onClick={onAdvance} className="cursor-pointer text-primary font-bold">
                    <Play className="size-4 fill-current shrink-0" />
                    <span>{t('advanceToNextPhase')}</span>
                  </DropdownMenuItem>
                )}

                <DropdownMenuSeparator className="my-1 bg-border/40" />
              </>
            )}

            {/* Pre-start actions */}
            {isOpen && unconfirmedCount > 0 && onConfirmAll && (
              <>
                <DropdownMenuItem
                  onClick={onConfirmAll}
                  disabled={isConfirmingAll || isStarting}
                  className="cursor-pointer text-amber-400 font-semibold"
                >
                  {isConfirmingAll ? (
                    <Loader2 className="size-4 animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
                  )}
                  <span>{t('startDialog.confirmAllBtn', { count: unconfirmedCount })}</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1 bg-border/40" />
              </>
            )}

            {/* Share & Access */}
            <DropdownMenuItem onClick={onOpenShareAccess} className="cursor-pointer">
              <KeyRound className="size-4 text-muted-foreground shrink-0" />
              <span>{tMonitor('liveBarAccess')}</span>
            </DropdownMenuItem>

            {/* TV View */}
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={`/tv/${tournamentId}`} target="_blank" className="flex items-center gap-2.5">
                <Tv className="size-4 text-muted-foreground shrink-0" />
                <span>{t('tvView')}</span>
              </Link>
            </DropdownMenuItem>

            {/* Add Dartboard */}
            <DropdownMenuItem onClick={onAddBoard} className="cursor-pointer">
              <Plus className="size-4 text-muted-foreground shrink-0" />
              <span>{tMonitor('addBoardBtn')}</span>
            </DropdownMenuItem>

            {/* Edit Tournament Settings */}
            {status === 'completed' || status === 'cancelled' ? (
              <DropdownMenuItem
                disabled
                className="cursor-not-allowed opacity-50 flex items-center gap-2.5"
                title={tMonitor('liveNavSettingsLocked')}
              >
                <Settings className="size-4 text-muted-foreground shrink-0" />
                <span>{t('editTournament')}</span>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem asChild className="cursor-pointer">
                <Link href={`/dashboard/tournaments/${tournamentId}/edit`} className="flex items-center gap-2.5">
                  <Settings className="size-4 text-muted-foreground shrink-0" />
                  <span>{t('editTournament')}</span>
                </Link>
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator className="my-1 bg-border/40" />

            {/* Print & Pen/Paper Fallback */}
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={`/tournaments/${tournamentId}/print/scoresheet`} target="_blank" className="flex items-center gap-2.5">
                <Layers className="size-4 text-muted-foreground shrink-0" />
                <span>{t('printScoresheets')}</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={`/tournaments/${tournamentId}/print/bracket`} target="_blank" className="flex items-center gap-2.5">
                <Layers className="size-4 text-muted-foreground shrink-0" />
                <span>{t('printBracket')}</span>
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={`/tournaments/${tournamentId}/print/groups`} target="_blank" className="flex items-center gap-2.5">
                <Layers className="size-4 text-muted-foreground shrink-0" />
                <span>{t('printGroups')}</span>
              </Link>
            </DropdownMenuItem>

            {onQuickScoreEntry && (
              <DropdownMenuItem onClick={onQuickScoreEntry} className="cursor-pointer">
                <Check className="size-4 text-muted-foreground shrink-0" />
                <span>{t('quickScoreEntry')}</span>
              </DropdownMenuItem>
            )}

            {onExportNakka && (
              <DropdownMenuItem onClick={onExportNakka} disabled={isExportingNakka} className="cursor-pointer">
                {isExportingNakka ? (
                  <Loader2 className="size-4 animate-spin text-muted-foreground shrink-0" />
                ) : (
                  <Download className="size-4 text-muted-foreground shrink-0" />
                )}
                <span>{t('exportToNakka')}</span>
              </DropdownMenuItem>
            )}

            <DropdownMenuSeparator className="my-1 bg-border/40" />

            {/* Rollback Phase (live only) */}
            {!isOpen && canRollback && onRollback && (
              <DropdownMenuItem onClick={onRollback} className="cursor-pointer text-muted-foreground hover:text-foreground">
                <RotateCcw className="size-4 text-muted-foreground shrink-0" />
                <span>{t('rollbackPhase')}</span>
              </DropdownMenuItem>
            )}

            {/* Cancel / Reopen Setup (live only) */}
            {!isOpen && onCancelTournament && (
              <DropdownMenuItem onClick={onCancelTournament} className="cursor-pointer text-muted-foreground hover:text-foreground">
                <RotateCcw className="size-4 text-muted-foreground shrink-0" />
                <span>{t('cancelStartedTournament')}</span>
              </DropdownMenuItem>
            )}

            {/* Delete Tournament */}
            <DropdownMenuItem onClick={onDeleteTournament} className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10">
              <Trash2 className="size-4 text-destructive shrink-0" />
              <span>{t('deleteTournament')}</span>
            </DropdownMenuItem>
        </MoreMenu>
      </div>
    </header>
  );
}
