'use client';

import React from 'react';
import { Target, ChevronRight } from '@/components/icons';
import { cn } from '@/lib/utils';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

interface TVBoardCardProps {
  board: BoardRow;
  match?: MatchRow;
  p1?: PlayerRow | null;
  p2?: PlayerRow | null;
  referee?: PlayerRow | null;
  roundTitle?: string;
  variant?: 'compact' | 'large';
  t: (key: string, values?: Record<string, string | number>) => string;
}

export function TVBoardCard({
  board,
  match,
  p1,
  p2,
  referee,
  roundTitle,
  variant = 'compact',
  t,
}: TVBoardCardProps) {
  const isCalling = (board.status === 'calling' || match?.status === 'calling') && Boolean(match);
  const isInProgress = (board.status === 'active' || match?.status === 'in_progress') && Boolean(match);
  const isActive = isCalling || isInProgress;

  const p1Legs = match?.player1_legs_won ?? 0;
  const p2Legs = match?.player2_legs_won ?? 0;
  const p1Score = match?.player1_score ?? 501;
  const p2Score = match?.player2_score ?? 501;

  const p1Avg = match?.player1_average != null ? Number(match.player1_average) : null;
  const p2Avg = match?.player2_average != null ? Number(match.player2_average) : null;

  const isP1Leading = isInProgress && p1Legs > p2Legs;
  const isP2Leading = isInProgress && p2Legs > p1Legs;
  const isP1Active = isInProgress && match?.current_turn_player_id === match?.player1_id;
  const isP2Active = isInProgress && match?.current_turn_player_id === match?.player2_id;
  const isLarge = variant === 'large';

  return (
    <div
      className={cn(
        'rounded-2xl border-2 transition-all flex flex-col justify-between select-none overflow-hidden min-h-[170px] sm:min-h-[190px]',
        isCalling
          ? 'bg-card border-amber-400'
          : isActive
          ? 'bg-card border-border/80 hover:border-border'
          : 'bg-card/40 border-border/50'
      )}
    >
      {/* Board Card Header */}
      <div className="flex items-center justify-between px-3 sm:px-4 py-2 border-b border-border/50 bg-muted/20 gap-2 shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={cn(
              'px-2.5 py-1 rounded-xl font-black tracking-tight whitespace-nowrap shrink-0 flex items-center justify-center font-mono',
              isCalling
                ? 'bg-amber-500/25 border border-amber-400 text-amber-700 dark:text-amber-300 text-sm sm:text-base'
                : isActive
                ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-sm sm:text-base'
                : 'bg-muted/40 border border-border/60 text-muted-foreground text-xs sm:text-sm'
            )}
          >
            #{board.board_number}
          </span>
        </div>

        {/* Round Badge or Calling or Waiting status on the right */}
        {isCalling ? (
          <span className="font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-500/25 border border-amber-400/50 rounded-lg px-2.5 py-0.5 shrink-0 whitespace-nowrap text-xs animate-pulse">
            {t('callingBadge')}
          </span>
        ) : isActive && roundTitle ? (
          <span className="font-black uppercase tracking-wider text-foreground/90 bg-muted/40 border border-border/60 rounded-lg px-2.5 py-0.5 shrink-0 whitespace-nowrap text-xs">
            {roundTitle}
          </span>
        ) : !isActive ? (
          <span className="text-xs font-bold text-muted-foreground/70 shrink-0 whitespace-nowrap">
            {t('boardWaiting')}
          </span>
        ) : null}
      </div>

      {/* Card Content */}
      {isActive && match ? (
        <div className="flex flex-col flex-1 justify-between divide-y divide-border/50">
          {/* Player 1 Row */}
          <div
            className={cn(
              'flex items-center justify-between px-3 sm:px-4 py-3 sm:py-3.5 transition-colors relative',
              isP1Active
                ? 'bg-primary/[0.12] dark:bg-primary/[0.18] border-l-4 border-l-primary'
                : isP1Leading
                ? 'bg-emerald-500/[0.04]'
                : ''
            )}
          >
            <div className="flex items-center gap-2 min-w-0 max-w-[62%]">
              {isP1Active && (
                <ChevronRight className="size-5 text-primary shrink-0 animate-pulse" />
              )}
              <div className="flex flex-col min-w-0">
                <span
                  className={cn(
                    'font-black text-foreground tracking-tight truncate',
                    isLarge ? 'text-lg sm:text-xl md:text-2xl' : 'text-base sm:text-lg md:text-xl'
                  )}
                  title={p1?.team_name || p1?.nickname}
                >
                  {p1?.team_name || p1?.nickname || '—'}
                  {p1Avg != null && !isNaN(p1Avg) && p1Avg > 0 && (
                    <span className="ml-2 font-mono text-xs sm:text-sm font-bold text-muted-foreground">
                      ({p1Avg.toFixed(1)})
                    </span>
                  )}
                </span>
                {p1?.team_name && p1?.team_player1_name && p1?.team_player2_name && (
                  <span className="text-[11px] text-muted-foreground truncate">
                    {p1.team_player1_name} & {p1.team_player2_name}
                  </span>
                )}
              </div>
            </div>

            {/* Score & Legs Cluster */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
              {/* Remaining Points (Live Countdown) */}
              <span
                className={cn(
                  'font-mono tabular-nums font-black text-right tracking-tight',
                  isP1Active ? 'text-primary' : 'text-foreground',
                  isLarge ? 'text-3xl sm:text-4xl md:text-5xl' : 'text-2xl sm:text-3xl md:text-4xl'
                )}
              >
                {p1Score}
              </span>

              {/* Legs Won Pill */}
              <span
                className={cn(
                  'font-mono tabular-nums font-black px-2.5 py-1 rounded-xl text-sm sm:text-base border text-center min-w-8 shrink-0',
                  isP1Leading
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                    : 'bg-muted/40 border-border/60 text-muted-foreground'
                )}
                title={t('legs')}
              >
                {p1Legs}
              </span>
            </div>
          </div>

          {/* Player 2 Row */}
          <div
            className={cn(
              'flex items-center justify-between px-3 sm:px-4 py-3 sm:py-3.5 transition-colors relative',
              isP2Active
                ? 'bg-primary/[0.12] dark:bg-primary/[0.18] border-l-4 border-l-primary'
                : isP2Leading
                ? 'bg-emerald-500/[0.04]'
                : ''
            )}
          >
            <div className="flex items-center gap-2 min-w-0 max-w-[62%]">
              {isP2Active && (
                <ChevronRight className="size-5 text-primary shrink-0 animate-pulse" />
              )}
              <div className="flex flex-col min-w-0">
                <span
                  className={cn(
                    'font-black text-foreground tracking-tight truncate',
                    isLarge ? 'text-lg sm:text-xl md:text-2xl' : 'text-base sm:text-lg md:text-xl'
                  )}
                  title={p2?.team_name || p2?.nickname}
                >
                  {p2?.team_name || p2?.nickname || '—'}
                  {p2Avg != null && !isNaN(p2Avg) && p2Avg > 0 && (
                    <span className="ml-2 font-mono text-xs sm:text-sm font-bold text-muted-foreground">
                      ({p2Avg.toFixed(1)})
                    </span>
                  )}
                </span>
                {p2?.team_name && p2?.team_player1_name && p2?.team_player2_name && (
                  <span className="text-[11px] text-muted-foreground truncate">
                    {p2.team_player1_name} & {p2.team_player2_name}
                  </span>
                )}
              </div>
            </div>

            {/* Score & Legs Cluster */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
              {/* Remaining Points (Live Countdown) */}
              <span
                className={cn(
                  'font-mono tabular-nums font-black text-right tracking-tight',
                  isP2Active ? 'text-primary' : 'text-foreground',
                  isLarge ? 'text-3xl sm:text-4xl md:text-5xl' : 'text-2xl sm:text-3xl md:text-4xl'
                )}
              >
                {p2Score}
              </span>

              {/* Legs Won Pill */}
              <span
                className={cn(
                  'font-mono tabular-nums font-black px-2.5 py-1 rounded-xl text-sm sm:text-base border text-center min-w-8 shrink-0',
                  isP2Leading
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                    : 'bg-muted/40 border-border/60 text-muted-foreground'
                )}
                title={t('legs')}
              >
                {p2Legs}
              </span>
            </div>
          </div>

          {/* Referee Footer if assigned */}
          {referee ? (
            <div className="flex items-center justify-between px-3 sm:px-4 py-1.5 bg-muted/10 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5 font-bold truncate">
                <span className="text-muted-foreground/70">{t('refereeShort')}:</span>
                <span className="text-foreground/90 truncate">{referee.nickname}</span>
              </span>
            </div>
          ) : null}
        </div>
      ) : (
        /* Idle Board Placeholder - Identical Height Footprint */
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-2 text-muted-foreground/50">
          <Target className="size-7 text-muted-foreground/40 shrink-0" />
          <span className="font-bold text-xs uppercase tracking-wider text-muted-foreground/70">
            {t('boardWaiting')}
          </span>
        </div>
      )}
    </div>
  );
}
