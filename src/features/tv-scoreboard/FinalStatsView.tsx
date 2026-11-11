'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Swords } from '@/components/icons';
import { AutoFitContainer } from './AutoFitContainer';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import { getEffectiveMatchLegs } from '@/domain/tournament/match-resolution';
import { fetchMatchSnapshotClient } from '@/lib/supabase/realtime';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import { cn } from '@/lib/utils';
import type { ThrowRow } from '@/types/rows';
import type { TvViewModel } from './model';

/**
 * Dedicated TV view for Head-to-Head Final Match Statistics.
 * Rotates automatically in the completed tournament cycle without requiring interactive clicks.
 */
export function FinalStatsView({ model }: { model: TvViewModel }) {
  const { t, tournament, finalMatch, playerMap } = model;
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
      finalMatch
        ? calculateMatchLiveStats(finalMatch.player1_id, finalMatch.player2_id, throws, finalMatch.current_leg)
        : null,
    [finalMatch, throws]
  );

  const p1 = finalMatch?.player1_id ? playerMap.get(finalMatch.player1_id) : null;
  const p2 = finalMatch?.player2_id ? playerMap.get(finalMatch.player2_id) : null;

  const statRows = useMemo(() => {
    if (!stats) return [];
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
  }, [stats, t]);

  return (
    <AutoFitContainer key="final-stats" autoScroll={model.autoScroll}>
      <div className="w-full max-w-5xl mx-auto flex flex-col items-center justify-between min-h-[calc(100vh-8rem)] py-4 sm:py-8 px-4 gap-6 select-none">
        {/* Header Masthead */}
        <header className="flex flex-col items-center text-center gap-1.5 shrink-0 max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-500 dark:text-amber-400">
            <Swords className="size-4" />
            <span>{t('completedViews.stats')}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-foreground tracking-tight max-w-3xl truncate">
            {tournament.name}
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-bold text-muted-foreground uppercase tracking-wider">
            <span>{t('tournamentFinished')}{tournament.division_name ? ` • ${tournament.division_name}` : ''}</span>
            {model.venueName && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1.5 text-foreground font-black normal-case">
                  <Building2 className="size-3.5 text-primary shrink-0" />
                  <span>{model.venueName}</span>
                </span>
              </>
            )}
          </div>
        </header>

        {/* Detailed Match Statistics */}
        <section className="max-w-2xl w-full mx-auto flex flex-col items-center gap-6 my-auto">
          {finalMatch && (() => {
            const { player1Legs, player2Legs, isWalkover } = getEffectiveMatchLegs(finalMatch);
            return (
              <div className="rounded-2xl border-2 border-border/70 bg-card p-1 flex items-center divide-x divide-border/40 text-xl sm:text-2xl font-mono overflow-hidden max-w-2xl w-full shadow-lg">
                <div className="px-4 sm:px-6 py-4 flex-1 text-right min-w-0">
                  <PlayerNameLink
                    name={p1?.nickname || '—'}
                    teamPlayer1Name={p1?.team_player1_name}
                    teamPlayer2Name={p1?.team_player2_name}
                    teamPlayer1Id={p1?.team_player1_user_id}
                    teamPlayer2Id={p1?.team_player2_user_id}
                    disableLink
                    className="font-bold text-base sm:text-xl text-foreground truncate block"
                  />
                </div>
                <div className="px-6 sm:px-8 py-4 bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black text-2xl sm:text-4xl shrink-0 flex items-center gap-2">
                  <span>{player1Legs} : {player2Legs}</span>
                  {isWalkover && <span className="text-xs uppercase font-extrabold text-amber-500">W.O.</span>}
                </div>
                <div className="px-4 sm:px-6 py-4 flex-1 text-left min-w-0">
                  <PlayerNameLink
                    name={p2?.nickname || '—'}
                    teamPlayer1Name={p2?.team_player1_name}
                    teamPlayer2Name={p2?.team_player2_name}
                    teamPlayer1Id={p2?.team_player1_user_id}
                    teamPlayer2Id={p2?.team_player2_user_id}
                    disableLink
                    className="font-bold text-base sm:text-xl text-foreground truncate block"
                  />
                </div>
              </div>
            );
          })()}

          {statRows.length > 0 ? (
            <div className="rounded-2xl border-2 border-border/70 bg-card max-w-2xl w-full divide-y divide-border/40 overflow-hidden shadow-lg">
              {statRows.map((row) => (
                <div key={row.label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 py-3.5">
                  <span
                    className={cn(
                      'text-right font-mono font-bold text-base sm:text-xl truncate',
                      row.w[0] ? 'text-amber-600 dark:text-amber-400 font-black' : 'text-foreground/90'
                    )}
                  >
                    {row.v[0]}
                  </span>
                  <span className="text-xs sm:text-sm uppercase tracking-wider font-extrabold text-muted-foreground text-center min-w-[120px]">
                    {row.label}
                  </span>
                  <span
                    className={cn(
                      'text-left font-mono font-bold text-base sm:text-xl truncate',
                      row.w[1] ? 'text-amber-600 dark:text-amber-400 font-black' : 'text-foreground/90'
                    )}
                  >
                    {row.v[1]}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border/50 bg-card/20 p-8 text-center text-muted-foreground">
              <span className="text-sm font-semibold">{t('statNoThrows')}</span>
            </div>
          )}
        </section>
      </div>
    </AutoFitContainer>
  );
}
