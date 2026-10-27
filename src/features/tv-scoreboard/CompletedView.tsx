'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Crown } from '@/components/icons';
import { AutoFitContainer } from './AutoFitContainer';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import { fetchMatchSnapshotClient } from '@/lib/supabase/realtime';
import { cn } from '@/lib/utils';
import type { ThrowRow } from '@/types/rows';
import type { TvViewModel } from './model';

/** Champion podium once the tournament is finished. */
export function CompletedView({ model }: { model: TvViewModel }) {
  const { t, tournament, playerMap, finalMatch, championPlayer } = model;
  const finalMatchId = finalMatch?.id;
  const [throws, setThrows] = useState<ThrowRow[]>([]);

  useEffect(() => {
    if (!finalMatchId) return;
    let cancelled = false;
    fetchMatchSnapshotClient(finalMatchId)
      .then((snapshot) => {
        if (!cancelled && snapshot.throws) setThrows(snapshot.throws);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [finalMatchId]);

  const stats = useMemo(
    () =>
      finalMatch ? calculateMatchLiveStats(finalMatch.player1_id, finalMatch.player2_id, throws, finalMatch.current_leg) : null,
    [finalMatch, throws]
  );
  const hasStats = Boolean(stats && throws.length > 0);
  const rows = stats
    ? (() => {
        const { player1: a, player2: b } = stats;
        const dash = '—';
        const higher = (x: number, y: number): [boolean, boolean] => [x > y, y > x];
        const bestLeg = (x: number | null, y: number | null): [boolean, boolean] => [
          x !== null && (y === null || x < y),
          y !== null && (x === null || y < x),
        ];
        return [
          { label: t('statAvg'), v: [a.threeDartAvg.toFixed(1), b.threeDartAvg.toFixed(1)], w: higher(a.threeDartAvg, b.threeDartAvg) },
          { label: t('statDarts'), v: [String(a.dartsThrown), String(b.dartsThrown)], w: [false, false] as [boolean, boolean] },
          { label: t('statTons'), v: [String(a.tons), String(b.tons)], w: higher(a.tons, b.tons) },
          { label: t('statHighTons'), v: [String(a.highTons), String(b.highTons)], w: higher(a.highTons, b.highTons) },
          { label: t('statMaxes'), v: [String(a.maxes), String(b.maxes)], w: higher(a.maxes, b.maxes) },
          {
            label: t('statCheckout'),
            v: [a.highestCheckout > 0 ? String(a.highestCheckout) : dash, b.highestCheckout > 0 ? String(b.highestCheckout) : dash],
            w: higher(a.highestCheckout, b.highestCheckout),
          },
          {
            label: t('statBestLeg'),
            v: [
              a.bestLegDarts !== null ? t('statBestLegDarts', { count: a.bestLegDarts }) : dash,
              b.bestLegDarts !== null ? t('statBestLegDarts', { count: b.bestLegDarts }) : dash,
            ],
            w: bestLeg(a.bestLegDarts, b.bestLegDarts),
          },
        ];
      })()
    : [];

  return (
    <AutoFitContainer key="completed" autoScroll={model.autoScroll}>
      <div className="max-w-4xl w-full mx-auto flex flex-col items-center justify-center text-center gap-6 py-4">
        <Crown className="size-16 text-amber-600 dark:text-amber-400" />

        <div className="flex flex-col gap-2">
          <span className="text-xs sm:text-sm font-black tracking-widest text-amber-600 dark:text-amber-400 uppercase">
            {t('champion')}
          </span>
          <h2 className="text-4xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 dark:from-amber-200 dark:via-amber-400 dark:to-amber-200 tracking-tight">
            {championPlayer ? championPlayer.nickname : t('champion')}
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base max-w-md mx-auto">
            {t('tournamentFinished')} • {tournament.name}
          </p>
        </div>

        {finalMatch && (
          <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] flex items-center divide-x divide-border/40 text-xl sm:text-2xl font-mono overflow-hidden max-w-4xl w-full">
            <span className="px-5 py-3.5 text-foreground text-base sm:text-lg font-bold flex-1 text-right break-words">
              {playerMap.get(finalMatch.player1_id || '')?.nickname || '—'}
            </span>
            <span className="px-6 py-3.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black text-2xl sm:text-3xl shrink-0">
              {finalMatch.player1_legs_won ?? 0} : {finalMatch.player2_legs_won ?? 0}
            </span>
            <span className="px-5 py-3.5 text-foreground text-base sm:text-lg font-bold flex-1 text-left break-words">
              {playerMap.get(finalMatch.player2_id || '')?.nickname || '—'}
            </span>
          </div>
        )}

        {hasStats && (
          <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] max-w-xl w-full divide-y divide-border/30 overflow-hidden">
            {rows.map((row) => (
              <div key={row.label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 py-2.5">
                <span
                  className={cn(
                    'text-right font-mono font-bold text-base sm:text-lg truncate',
                    row.w[0] ? 'text-amber-700 dark:text-amber-400' : 'text-foreground/90'
                  )}
                >
                  {row.v[0]}
                </span>
                <span className="text-[11px] sm:text-xs uppercase tracking-wider font-semibold text-muted-foreground text-center">
                  {row.label}
                </span>
                <span
                  className={cn(
                    'text-left font-mono font-bold text-base sm:text-lg truncate',
                    row.w[1] ? 'text-amber-700 dark:text-amber-400' : 'text-foreground/90'
                  )}
                >
                  {row.v[1]}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AutoFitContainer>
  );
}
