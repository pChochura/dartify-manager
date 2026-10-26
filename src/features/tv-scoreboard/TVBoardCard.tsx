'use client';

import React from 'react';
import { Target } from '@/components/icons';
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
      className={`rounded-2xl border transition-all flex flex-col justify-between shadow-xs select-none backdrop-blur-[2px] overflow-hidden min-h-[160px] sm:min-h-[176px] ${
        isCalling
          ? 'bg-card/40 border-amber-500/50 ring-1 ring-amber-500/20 shadow-amber-950/20'
          : isActive
          ? 'bg-card/30 border-border/70 hover:border-border/90'
          : 'bg-card/15 border-border/40'
      }`}
    >
      {/* Board Card Header */}
      <div className="flex items-center justify-between px-3.5 py-2 sm:py-2.5 border-b border-border/40 bg-muted/5 gap-2 shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-2.5 py-0.5 rounded-lg font-black tracking-tight whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              isCalling
                ? 'bg-amber-500/15 border border-amber-500/40 text-amber-300'
                : isActive
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                : 'bg-muted/30 border border-border/40 text-muted-foreground'
            } ${isLarge ? 'text-xs sm:text-sm' : 'text-xs'}`}
          >
            {t('board', { number: board.board_number })}
            {isCalling ? (
              <span className="size-2 rounded-full bg-amber-400 shrink-0 animate-ping" />
            ) : isActive ? (
              <span className="size-2 rounded-full bg-emerald-400 shrink-0" />
            ) : null}
          </span>
        </div>

        {/* Round Badge or Calling or Waiting status on the right */}
        {isCalling ? (
          <span
            className={`font-black uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/30 rounded-md px-2 py-0.5 shrink-0 whitespace-nowrap ${
              isLarge ? 'text-[11px] sm:text-xs' : 'text-[10px]'
            }`}
          >
            {t('callingBadge')}
          </span>
        ) : isActive && roundTitle ? (
          <span
            className={`font-bold uppercase tracking-wider text-foreground/80 bg-muted/30 border border-border/50 rounded-md px-2 py-0.5 shrink-0 whitespace-nowrap ${
              isLarge ? 'text-[11px] sm:text-xs' : 'text-[10px]'
            }`}
          >
            {roundTitle}
          </span>
        ) : !isActive ? (
          <span className="text-[11px] font-semibold text-muted-foreground/60 shrink-0 whitespace-nowrap">
            {t('boardWaiting')}
          </span>
        ) : null}
      </div>

      {/* Card Content */}
      {isActive && match ? (
        <div className="flex flex-col flex-1 justify-between divide-y divide-border/40">
          {/* Player 1 Row */}
          <div
            className={`flex items-center justify-between px-3.5 py-2.5 sm:py-3 transition-colors ${
              isP1Active ? 'bg-primary/[0.07]' : isP1Leading ? 'bg-emerald-500/[0.04]' : ''
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 max-w-[65%]">
              {isP1Active ? (
                <span className="size-2.5 rounded-full bg-primary shrink-0 animate-pulse shadow-xs shadow-primary" />
              ) : (
                <span className="size-2.5 rounded-full bg-transparent shrink-0" />
              )}
              <div className="flex flex-col min-w-0">
                <span
                  className={`font-extrabold text-foreground truncate ${
                    isLarge ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
                  }`}
                  title={p1?.team_name || p1?.nickname}
                >
                  {p1?.team_name || p1?.nickname || '—'}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {p1?.team_name && p1?.team_player1_name && p1?.team_player2_name && (
                    <span className="text-[10px] text-muted-foreground truncate">
                      {p1.team_player1_name} & {p1.team_player2_name}
                    </span>
                  )}
                  {p1Avg != null && !isNaN(p1Avg) && p1Avg > 0 && (
                    <span className="font-mono text-[10px] sm:text-[11px] font-bold text-muted-foreground px-1.5 py-0.2 rounded bg-muted/20 border border-border/40 shrink-0">
                      {t('avgShort')}: {p1Avg.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Score & Legs Cluster */}
            <div className="flex items-center gap-3 shrink-0">
              {/* Remaining Points (Live Countdown) */}
              <span
                className={`font-mono tabular-nums font-black text-right ${
                  isP1Active ? 'text-primary' : 'text-foreground'
                } ${isLarge ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'}`}
              >
                {p1Score}
              </span>

              {/* Legs Won Pill */}
              <span
                className={`font-mono tabular-nums font-bold px-2 py-0.5 rounded-lg text-xs sm:text-sm border text-center min-w-7 shrink-0 ${
                  isP1Leading
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-extrabold'
                    : 'bg-muted/30 border-border/50 text-muted-foreground'
                }`}
                title={t('legs')}
              >
                {p1Legs}
              </span>
            </div>
          </div>

          {/* Player 2 Row */}
          <div
            className={`flex items-center justify-between px-3.5 py-2.5 sm:py-3 transition-colors ${
              isP2Active ? 'bg-primary/[0.07]' : isP2Leading ? 'bg-emerald-500/[0.04]' : ''
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 max-w-[65%]">
              {isP2Active ? (
                <span className="size-2.5 rounded-full bg-primary shrink-0 animate-pulse shadow-xs shadow-primary" />
              ) : (
                <span className="size-2.5 rounded-full bg-transparent shrink-0" />
              )}
              <div className="flex flex-col min-w-0">
                <span
                  className={`font-extrabold text-foreground truncate ${
                    isLarge ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
                  }`}
                  title={p2?.team_name || p2?.nickname}
                >
                  {p2?.team_name || p2?.nickname || '—'}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {p2?.team_name && p2?.team_player1_name && p2?.team_player2_name && (
                    <span className="text-[10px] text-muted-foreground truncate">
                      {p2.team_player1_name} & {p2.team_player2_name}
                    </span>
                  )}
                  {p2Avg != null && !isNaN(p2Avg) && p2Avg > 0 && (
                    <span className="font-mono text-[10px] sm:text-[11px] font-bold text-muted-foreground px-1.5 py-0.2 rounded bg-muted/20 border border-border/40 shrink-0">
                      {t('avgShort')}: {p2Avg.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Score & Legs Cluster */}
            <div className="flex items-center gap-3 shrink-0">
              {/* Remaining Points (Live Countdown) */}
              <span
                className={`font-mono tabular-nums font-black text-right ${
                  isP2Active ? 'text-primary' : 'text-foreground'
                } ${isLarge ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'}`}
              >
                {p2Score}
              </span>

              {/* Legs Won Pill */}
              <span
                className={`font-mono tabular-nums font-bold px-2 py-0.5 rounded-lg text-xs sm:text-sm border text-center min-w-7 shrink-0 ${
                  isP2Leading
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-extrabold'
                    : 'bg-muted/30 border-border/50 text-muted-foreground'
                }`}
                title={t('legs')}
              >
                {p2Legs}
              </span>
            </div>
          </div>

          {/* Referee Footer if assigned */}
          {referee ? (
            <div className="flex items-center justify-between px-3.5 py-1.5 bg-muted/5 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5 font-medium truncate">
                <span className="text-muted-foreground/60 font-semibold">{t('refereeShort')}:</span>
                <span className="text-foreground/80 font-bold truncate">{referee.nickname}</span>
              </span>
            </div>
          ) : null}
        </div>
      ) : (
        /* Idle Board Placeholder - Identical Height Footprint */
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-2 text-muted-foreground/50">
          <Target className="size-6 text-muted-foreground/30 shrink-0" />
          <span className="font-bold text-xs uppercase tracking-wider text-muted-foreground/60">
            {t('boardWaiting')}
          </span>
        </div>
      )}
    </div>
  );
}
