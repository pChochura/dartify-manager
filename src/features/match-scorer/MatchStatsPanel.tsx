'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import type { PlayerLiveStats } from '@/domain/match/stats';
import type { MatchRow, PlayerRow } from '@/types/rows';

export interface MatchStatsPanelProps {
  match: MatchRow;
  legsToWin: number;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  p1Stats: PlayerLiveStats;
  p2Stats: PlayerLiveStats;
  tournamentName?: string;
  onClose?: () => void;
  isOverlay?: boolean;
}

export function MatchStatsPanel({
  match,
  legsToWin,
  player1,
  player2,
  p1Stats,
  p2Stats,
  tournamentName,
  onClose,
  isOverlay = false,
}: MatchStatsPanelProps) {
  const t = useTranslations('MatchScorer');

  const statRows = [
    {
      label: t('avgPerTurn'),
      v1: p1Stats.threeDartAvg.toFixed(1),
      v2: p2Stats.threeDartAvg.toFixed(1),
      p1Win: p1Stats.threeDartAvg > p2Stats.threeDartAvg,
      p2Win: p2Stats.threeDartAvg > p1Stats.threeDartAvg,
    },
    {
      label: t('currentLegAvg'),
      v1: p1Stats.currentLegAvg.toFixed(1),
      v2: p2Stats.currentLegAvg.toFixed(1),
      p1Win: p1Stats.currentLegAvg > p2Stats.currentLegAvg,
      p2Win: p2Stats.currentLegAvg > p1Stats.currentLegAvg,
    },
    {
      label: t('totalDarts'),
      v1: String(p1Stats.dartsThrown),
      v2: String(p2Stats.dartsThrown),
      p1Win: false,
      p2Win: false,
    },
    {
      label: t('legDartsShort'),
      v1: String(p1Stats.currentLegDarts),
      v2: String(p2Stats.currentLegDarts),
      p1Win: false,
      p2Win: false,
    },
    {
      label: t('tons'),
      v1: String(p1Stats.tons),
      v2: String(p2Stats.tons),
      p1Win: p1Stats.tons > p2Stats.tons,
      p2Win: p2Stats.tons > p1Stats.tons,
    },
    {
      label: t('highTons'),
      v1: String(p1Stats.highTons),
      v2: String(p2Stats.highTons),
      p1Win: p1Stats.highTons > p2Stats.highTons,
      p2Win: p2Stats.highTons > p1Stats.highTons,
    },
    {
      label: t('maxes'),
      v1: String(p1Stats.maxes),
      v2: String(p2Stats.maxes),
      p1Win: p1Stats.maxes > p2Stats.maxes,
      p2Win: p2Stats.maxes > p1Stats.maxes,
    },
    {
      label: t('highestCheckout'),
      v1: p1Stats.highestCheckout > 0 ? String(p1Stats.highestCheckout) : t('noCheckoutsYet'),
      v2: p2Stats.highestCheckout > 0 ? String(p2Stats.highestCheckout) : t('noCheckoutsYet'),
      p1Win: p1Stats.highestCheckout > p2Stats.highestCheckout && p1Stats.highestCheckout > 0,
      p2Win: p2Stats.highestCheckout > p1Stats.highestCheckout && p2Stats.highestCheckout > 0,
    },
    {
      label: t('bestLeg'),
      v1: p1Stats.bestLegDarts !== null ? t('bestLegDarts', { count: p1Stats.bestLegDarts }) : t('noCheckoutsYet'),
      v2: p2Stats.bestLegDarts !== null ? t('bestLegDarts', { count: p2Stats.bestLegDarts }) : t('noCheckoutsYet'),
      p1Win: p1Stats.bestLegDarts !== null && (p2Stats.bestLegDarts === null || p1Stats.bestLegDarts < p2Stats.bestLegDarts),
      p2Win: p2Stats.bestLegDarts !== null && (p1Stats.bestLegDarts === null || p2Stats.bestLegDarts < p1Stats.bestLegDarts),
    },
  ];

  return (
    <div className="w-full h-full rounded-2xl sm:rounded-3xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-sm p-4 sm:p-6 flex flex-col justify-between overflow-hidden">
      {/* 1. Header */}
      <div className="flex items-center justify-between pb-3.5 border-b border-border/40 shrink-0">
        <div className="flex flex-col">
          <h3 className="font-extrabold text-base sm:text-lg text-foreground tracking-tight">
            {t('statsTitle')}
          </h3>
          <span className="text-xs text-muted-foreground font-mono">
            {t('leg', { current: match.current_leg })} • {t('firstToLegs', { count: legsToWin })}
          </span>
        </div>
        {onClose && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label={t('close')}
            className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="size-5" />
          </Button>
        )}
      </div>

      {/* 2. Players Header with Legs Won */}
      <div className="grid grid-cols-2 gap-4 py-3.5 border-b border-border/40 shrink-0">
        <div className="flex flex-col min-w-0">
          <span className="text-[11px] uppercase font-bold tracking-widest text-muted-foreground/70 truncate">
            {player1?.nickname || 'Player 1'}
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-mono font-black text-2xl sm:text-3xl text-foreground">
              {match.player1_legs_won}
            </span>
            <span className="text-xs text-muted-foreground font-semibold">
              {t('legsWon', { count: match.player1_legs_won })}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end min-w-0 text-right">
          <span className="text-[11px] uppercase font-bold tracking-widest text-muted-foreground/70 truncate">
            {player2?.nickname || 'Player 2'}
          </span>
          <div className="flex items-baseline gap-2 mt-0.5 justify-end">
            <span className="text-xs text-muted-foreground font-semibold">
              {t('legsWon', { count: match.player2_legs_won })}
            </span>
            <span className="font-mono font-black text-2xl sm:text-3xl text-foreground">
              {match.player2_legs_won}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Stat rows separated by dividers (no boxes, no icons) */}
      <div className="flex-1 overflow-y-auto stylized-scrollbar divide-y divide-border/30 pr-1 py-1">
        {statRows.map((row, i) => (
          <div
            key={i}
            className="py-3 sm:py-3.5 flex items-center justify-between gap-3 first:pt-2 last:pb-2"
          >
            {/* Player 1 value */}
            <div
              className={`w-1/3 text-left font-mono text-xl sm:text-2xl font-black truncate tracking-tight ${
                row.p1Win ? 'text-primary' : 'text-foreground'
              }`}
            >
              {row.v1}
            </div>

            {/* Stat label in center */}
            <div className="w-1/3 text-center flex flex-col items-center min-w-0 px-1">
              <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-muted-foreground truncate max-w-full">
                {row.label}
              </span>
            </div>

            {/* Player 2 value */}
            <div
              className={`w-1/3 text-right font-mono text-xl sm:text-2xl font-black truncate tracking-tight ${
                row.p2Win ? 'text-primary' : 'text-foreground'
              }`}
            >
              {row.v2}
            </div>
          </div>
        ))}
      </div>

      {/* 4. Footer */}
      {isOverlay && onClose ? (
        <div className="pt-4 border-t border-border/40 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="w-full h-11 sm:h-12 rounded-xl text-xs sm:text-sm font-bold border-border/60 hover:bg-muted/30"
          >
            {t('close')}
          </Button>
        </div>
      ) : (
        <div className="pt-3 border-t border-border/40 shrink-0 flex items-center justify-between text-xs text-muted-foreground">
          <span className="truncate max-w-[180px]">{tournamentName || ''}</span>
          <span className="text-primary font-semibold flex items-center gap-1.5 shrink-0">
            <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
            {t('liveConnected')}
          </span>
        </div>
      )}
    </div>
  );
}
