'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BarChart3 } from '@/components/icons';
import {
  DialogHeader,
  DialogBody,
} from '@/components/ui/dialog';
import type { PlayerLiveStats } from '@/domain/match/stats';
import type { MatchRow, PlayerRow } from '@/types/rows';

export interface MatchStatsPanelProps {
  match: MatchRow;
  legsToWin: number;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  p1Stats: PlayerLiveStats;
  p2Stats: PlayerLiveStats;
  isDoubles?: boolean;
  p1AStats?: PlayerLiveStats;
  p1BStats?: PlayerLiveStats;
  p2AStats?: PlayerLiveStats;
  p2BStats?: PlayerLiveStats;
  tournamentName?: string;
  onClose?: () => void;
}

export function MatchStatsPanel({
  match,
  legsToWin,
  player1,
  player2,
  p1Stats,
  p2Stats,
  isDoubles = false,
  p1AStats,
  p1BStats,
  p2AStats,
  p2BStats,
  tournamentName,
  onClose,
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
      label: t('doublePercentage'),
      v1:
        p1Stats.doublePercentage !== null
          ? `${p1Stats.doublePercentage.toFixed(1)}% (${p1Stats.doublesHit}/${p1Stats.doublesAttempts})`
          : '—',
      v2:
        p2Stats.doublePercentage !== null
          ? `${p2Stats.doublePercentage.toFixed(1)}% (${p2Stats.doublesHit}/${p2Stats.doublesAttempts})`
          : '—',
      p1Win:
        p1Stats.doublePercentage !== null &&
        (p2Stats.doublePercentage === null || p1Stats.doublePercentage > p2Stats.doublePercentage),
      p2Win:
        p2Stats.doublePercentage !== null &&
        (p1Stats.doublePercentage === null || p2Stats.doublePercentage > p1Stats.doublePercentage),
    },
    {
      label: t('highestCheckout'),
      v1: p1Stats.highestCheckout > 0 ? String(p1Stats.highestCheckout) : t('noCheckoutsYet'),
      v2: p2Stats.highestCheckout > 0 ? String(p2Stats.highestCheckout) : t('noCheckoutsYet'),
      p1Win: p1Stats.highestCheckout > p2Stats.highestCheckout && p1Stats.highestCheckout > 0,
      p2Win: p2Stats.highestCheckout > p1Stats.highestCheckout && p2Stats.highestCheckout > 0,
    },
    {
      label: t('highFinishes'),
      v1: p1Stats.highFinishes.length > 0 ? p1Stats.highFinishes.join(', ') : '—',
      v2: p2Stats.highFinishes.length > 0 ? p2Stats.highFinishes.join(', ') : '—',
      p1Win: p1Stats.highFinishes.length > p2Stats.highFinishes.length,
      p2Win: p2Stats.highFinishes.length > p1Stats.highFinishes.length,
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
    <div className="flex flex-col flex-1 min-h-0">
      {/* 1. Header */}
      <DialogHeader
        icon={<BarChart3 />}
        title={t('statsTitle')}
        description={`${t('leg', { current: match.current_leg })} • ${t('firstToLegs', { count: legsToWin })}${tournamentName ? ` • ${tournamentName}` : ''}`}
        onClose={onClose}
      />

      {/* 2. Players Header with Legs Won */}
      <div className="grid grid-cols-2 gap-4 px-5 py-2.5 border-b border-border/40 shrink-0 bg-muted/5">
        <div className="flex flex-col min-w-0">
          {player1 ? (
            isDoubles && player1.team_player1_name && player1.team_player2_name ? (
              <div className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider text-muted-foreground/70 truncate">
                <Link
                  href={`/player/${player1.team_player1_user_id || player1.user_id || player1.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate hover:underline hover:text-primary transition-colors"
                >
                  {player1.team_player1_name}
                </Link>
                <span>/</span>
                <Link
                  href={`/player/${player1.team_player2_user_id || player1.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate hover:underline hover:text-primary transition-colors"
                >
                  {player1.team_player2_name}
                </Link>
              </div>
            ) : (
              <Link
                href={`/player/${player1.user_id || player1.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground/70 truncate hover:underline hover:text-primary transition-colors"
                title={player1.nickname}
              >
                {player1.nickname}
              </Link>
            )
          ) : (
            <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground/70 truncate">
              Player 1
            </span>
          )}
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="font-mono font-bold text-lg sm:text-xl text-foreground">
              {match.player1_legs_won}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {t('legsWon', { count: match.player1_legs_won })}
            </span>
          </div>
          {isDoubles && p1AStats && p1BStats && (
            <span className="text-[10px] font-mono text-muted-foreground mt-0.5 truncate">
              A: {p1AStats.threeDartAvg.toFixed(1)} • B: {p1BStats.threeDartAvg.toFixed(1)}
            </span>
          )}
        </div>

        <div className="flex flex-col items-end min-w-0 text-right">
          {player2 ? (
            isDoubles && player2.team_player1_name && player2.team_player2_name ? (
              <div className="flex items-center justify-end gap-1 text-[10px] uppercase font-bold tracking-wider text-muted-foreground/70 truncate">
                <Link
                  href={`/player/${player2.team_player1_user_id || player2.user_id || player2.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate hover:underline hover:text-primary transition-colors"
                >
                  {player2.team_player1_name}
                </Link>
                <span>/</span>
                <Link
                  href={`/player/${player2.team_player2_user_id || player2.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate hover:underline hover:text-primary transition-colors"
                >
                  {player2.team_player2_name}
                </Link>
              </div>
            ) : (
              <Link
                href={`/player/${player2.user_id || player2.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground/70 truncate hover:underline hover:text-primary transition-colors"
                title={player2.nickname}
              >
                {player2.nickname}
              </Link>
            )
          ) : (
            <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground/70 truncate">
              Player 2
            </span>
          )}
          <div className="flex items-baseline gap-1.5 mt-0.5 justify-end">
            <span className="text-[11px] text-muted-foreground">
              {t('legsWon', { count: match.player2_legs_won })}
            </span>
            <span className="font-mono font-bold text-lg sm:text-xl text-foreground">
              {match.player2_legs_won}
            </span>
          </div>
          {isDoubles && p2AStats && p2BStats && (
            <span className="text-[10px] font-mono text-muted-foreground mt-0.5 truncate">
              A: {p2AStats.threeDartAvg.toFixed(1)} • B: {p2BStats.threeDartAvg.toFixed(1)}
            </span>
          )}
        </div>
      </div>

      {/* 3. Stat rows separated by dividers */}
      <DialogBody className="p-0 gap-0 divide-y divide-border/30">
        {statRows.map((row, i) => (
          <div
            key={i}
            className="py-2.5 sm:py-3 px-5 flex items-center justify-between gap-2"
          >
            {/* Player 1 value */}
            <div
              className={`w-1/3 text-left font-mono text-sm sm:text-base font-semibold truncate ${
                row.p1Win ? 'text-primary font-bold' : 'text-foreground/90'
              }`}
            >
              {row.v1}
            </div>

            {/* Stat label in center */}
            <div className="w-1/3 text-center flex flex-col items-center min-w-0 px-1">
              <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider text-muted-foreground/80 truncate max-w-full">
                {row.label}
              </span>
            </div>

            {/* Player 2 value */}
            <div
              className={`w-1/3 text-right font-mono text-sm sm:text-base font-semibold truncate ${
                row.p2Win ? 'text-primary' : 'text-foreground/90'
              }`}
            >
              {row.v2}
            </div>
          </div>
        ))}
      </DialogBody>
    </div>
  );
}
