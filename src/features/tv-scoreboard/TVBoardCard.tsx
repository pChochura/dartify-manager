'use client';

import React from 'react';
import { Scale, Target } from 'lucide-react';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';

/** High-legibility broadcast card showing one board and its live match. */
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
  const isP1Leading = isInProgress && p1Legs > p2Legs;
  const isP2Leading = isInProgress && p2Legs > p1Legs;
  const isLarge = variant === 'large';

  return (
    <div
      className={`rounded-2xl border transition-all flex flex-col justify-between shadow-lg ${
        isCalling
          ? 'bg-slate-900/95 border-amber-500/50 ring-1 ring-amber-500/20 shadow-amber-950/20'
          : isActive
          ? 'bg-slate-900/95 border-slate-700/80 ring-1 ring-white/10 shadow-black/50'
          : 'bg-slate-950/60 border-slate-800/80'
      } ${isLarge ? 'p-3.5 sm:p-4' : 'p-3 sm:p-3.5'}`}
    >
      {/* Board Card Header - Clean, unified, non-wrapping layout */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 gap-2 shrink-0">
        {/* Unified Board Badge with live pulsing dot */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-2.5 py-0.5 rounded-lg font-black tracking-tight whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              isCalling
                ? 'bg-amber-500/20 border border-amber-500/50 text-amber-300'
                : isActive
                ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800/60 border border-slate-700/60 text-slate-400'
            } ${isLarge ? 'text-xs sm:text-sm' : 'text-xs'}`}
          >
            {t('board', { number: board.board_number })}
            {isCalling ? (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            ) : isActive ? (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            ) : null}
          </span>
        </div>

        {/* Round Badge or Calling or Waiting status on the right */}
        {isCalling ? (
          <span
            className={`font-black uppercase tracking-wider text-amber-300 bg-amber-500/20 border border-amber-500/40 rounded-md px-2 py-0.5 shrink-0 whitespace-nowrap animate-pulse ${
              isLarge ? 'text-[11px] sm:text-xs' : 'text-[10px]'
            }`}
          >
            {t('callingBadge')}
          </span>
        ) : isActive && roundTitle ? (
          <span
            className={`font-black uppercase tracking-wider text-slate-300 bg-slate-800/90 border border-slate-700/70 rounded-md px-2 py-0.5 shrink-0 whitespace-nowrap ${
              isLarge ? 'text-[11px] sm:text-xs' : 'text-[10px]'
            }`}
          >
            {roundTitle}
          </span>
        ) : !isActive ? (
          <span className="text-[11px] font-semibold text-slate-500 shrink-0 whitespace-nowrap">
            {t('boardWaiting')}
          </span>
        ) : null}
      </div>

      {/* Card Content */}
      {isActive && match ? (
        <div className="flex flex-col gap-1.5 my-2">
          {/* Player 1 Row */}
          <div
            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 border transition-all ${
              isP1Leading
                ? 'bg-slate-800/90 border-slate-700/90 shadow-sm'
                : 'bg-slate-950/70 border-slate-800/80'
            }`}
          >
            <span
              className={`font-black text-white truncate max-w-[78%] ${
                isLarge ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
              }`}
              title={p1?.nickname}
            >
              {p1?.nickname || '—'}
            </span>

            <div className="w-9 h-8 sm:w-10 sm:h-9 rounded-lg bg-slate-950 border border-slate-800/90 flex items-center justify-center shrink-0">
              <span
                className={`font-mono font-black text-emerald-400 ${
                  isLarge ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
                }`}
              >
                {p1Legs}
              </span>
            </div>
          </div>

          {/* Player 2 Row */}
          <div
            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 border transition-all ${
              isP2Leading
                ? 'bg-slate-800/90 border-slate-700/90 shadow-sm'
                : 'bg-slate-950/70 border-slate-800/80'
            }`}
          >
            <span
              className={`font-black text-white truncate max-w-[78%] ${
                isLarge ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
              }`}
              title={p2?.nickname}
            >
              {p2?.nickname || '—'}
            </span>

            <div className="w-9 h-8 sm:w-10 sm:h-9 rounded-lg bg-slate-950 border border-slate-800/90 flex items-center justify-center shrink-0">
              <span
                className={`font-mono font-black text-emerald-400 ${
                  isLarge ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
                }`}
              >
                {p2Legs}
              </span>
            </div>
          </div>

          {referee && (
            <div className="flex items-center justify-between pt-1.5 px-1 border-t border-slate-800/80 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 font-medium truncate">
                <Scale className="size-3 text-emerald-400 shrink-0" />
                <span className="text-slate-500 font-semibold">{t('refereeShort') || 'Sędzia'}:</span>
                <span className="text-slate-300 font-bold truncate">{referee.nickname}</span>
              </span>
            </div>
          )}
        </div>
      ) : (
        /* Idle Board Placeholder */
        <div className="flex items-center justify-center text-center gap-2 py-3.5 text-slate-500">
          <Target className="w-4 h-4 text-slate-700 shrink-0" />
          <span className="font-semibold text-xs text-slate-500">
            {t('boardWaiting')}
          </span>
        </div>
      )}
    </div>
  );
}
