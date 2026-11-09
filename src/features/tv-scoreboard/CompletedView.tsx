'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BarChart2, Building2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { AutoFitContainer } from './AutoFitContainer';
import { TVPlayerAvatar } from './TVPlayerAvatar';
import { calculateMatchLiveStats } from '@/domain/match/stats';
import { getEffectiveMatchLegs } from '@/domain/tournament/match-resolution';
import { fetchMatchSnapshotClient } from '@/lib/supabase/realtime';
import { cn } from '@/lib/utils';
import type { ThrowRow } from '@/types/rows';
import type { TvViewModel } from './model';
import type { PodiumEntry } from '@/domain/tournament/podium';

/**
 * High-contrast 4-player celebration podium and ceremony photo backdrop.
 * Displays 1st, 2nd, and both 3rd place finishers with future photo support.
 */
export function CompletedView({ model }: { model: TvViewModel }) {
  const { t, tournament, finalMatch, podium } = model;
  const finalMatchId = finalMatch?.id;
  const [throws, setThrows] = useState<ThrowRow[]>([]);
  const [activeTab, setActiveTab] = useState<'backdrop' | 'stats'>('backdrop');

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
  const hasStats = Boolean(stats && throws.length > 0);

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

  const isThreePlacePodium = Boolean(
    podium.hasPlayoff ||
    (podium.thirdB && podium.thirdB.rank === 4)
  );

  // Olympic order: 2nd Place | 1st Champion | 3rd Place (or both joint 3rd if no playoff)
  const podiumCards: Array<{ entry: PodiumEntry | null; label: string; orderClass: string }> = [
    {
      entry: podium.runnerUp,
      label: t('runnerUp'),
      orderClass: 'order-2 lg:order-1',
    },
    {
      entry: podium.champion,
      label: t('champion'),
      orderClass: 'order-1 lg:order-2',
    },
    {
      entry: podium.thirdA,
      label: isThreePlacePodium ? t('thirdPlace') : t('jointThird'),
      orderClass: 'order-3 lg:order-3',
    },
    ...(!isThreePlacePodium && podium.thirdB
      ? [
          {
            entry: podium.thirdB,
            label: t('jointThird'),
            orderClass: 'order-4 lg:order-4',
          },
        ]
      : []),
  ].filter((item) => item.entry !== null);

  return (
    <AutoFitContainer key="completed" autoScroll={false}>
      <div className="w-full max-w-7xl mx-auto flex flex-col items-center justify-between min-h-[calc(100vh-8rem)] py-3 sm:py-6 px-4 gap-4 select-none">
        
        {/* Top Celebration Masthead */}
        <header className="flex flex-col items-center text-center gap-1.5 shrink-0 max-w-4xl mx-auto">
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-foreground tracking-tight max-w-3xl truncate">
            {tournament.name}
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-2 text-sm sm:text-base font-bold text-muted-foreground uppercase tracking-wider">
            <span>{t('tournamentFinished')}{tournament.division_name ? ` • ${tournament.division_name}` : ''}</span>
            {model.venueName && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1.5 text-foreground font-black normal-case">
                  <Building2 className="size-4 text-primary shrink-0" />
                  <span>{model.venueName}</span>
                </span>
              </>
            )}
          </div>
        </header>

        {/* View Mode Switcher (Backdrop vs Stats) */}
        {hasStats && (
          <div className="flex items-center gap-1.5 bg-card/60 p-1 rounded-xl border border-border/60 shrink-0">
            <Button
              type="button"
              variant={activeTab === 'backdrop' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('backdrop')}
              className={cn(
                'h-8 px-3.5 rounded-lg text-xs font-bold transition-all',
                activeTab === 'backdrop'
                  ? 'bg-primary-solid text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('viewPodium')}
            </Button>
            <Button
              type="button"
              variant={activeTab === 'stats' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('stats')}
              className={cn(
                'h-8 px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all',
                activeTab === 'stats'
                  ? 'bg-primary-solid text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <BarChart2 className="size-3.5" />
              <span>{t('viewFinalStats')}</span>
            </Button>
          </div>
        )}

        {/* Main Area: The 4-Player Ceremony Photo Backdrop */}
        {activeTab === 'backdrop' ? (
          <section className="w-full flex-1 flex flex-col justify-center my-auto">
            <div
              className={cn(
                'grid gap-4 sm:gap-6 w-full items-stretch',
                podiumCards.length <= 2
                  ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                  : podiumCards.length === 3
                  ? 'grid-cols-1 sm:grid-cols-3 max-w-5xl mx-auto'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 max-w-6xl mx-auto'
              )}
            >
              {podiumCards.map(({ entry, label, orderClass }) => {
                if (!entry) return null;
                const isChampion = entry.rank === 1;
                const isRunnerUp = entry.rank === 2;

                return (
                  <div
                    key={entry.player.id}
                    className={cn(
                      'rounded-3xl border-2 flex flex-col items-center justify-between p-6 sm:p-7 text-center relative overflow-hidden bg-card',
                      orderClass,
                      isChampion
                        ? 'border-amber-400 bg-amber-500/10'
                        : isRunnerUp
                        ? 'border-slate-300 dark:border-slate-400 bg-slate-500/10'
                        : 'border-amber-700/60 bg-amber-950/20'
                    )}
                  >
                    {/* Rank Pill */}
                    <div className="mb-4 z-10 shrink-0">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-black text-sm sm:text-base tracking-wider uppercase border-2 shadow-xs',
                          isChampion
                            ? 'bg-amber-400 text-amber-950 border-amber-300'
                            : isRunnerUp
                            ? 'bg-slate-200 text-slate-950 border-slate-300 dark:bg-slate-200 dark:text-slate-950 dark:border-slate-300'
                            : 'bg-amber-800 text-amber-50 border-amber-700'
                        )}
                      >
                        <span>{label}</span>
                      </span>
                    </div>

                    {/* Player Avatar (Future photo or bold monogram) */}
                    <div className="my-2 z-10 shrink-0">
                      <TVPlayerAvatar
                        photoUrl={entry.photoUrl}
                        nickname={entry.player.nickname}
                        rank={entry.rank}
                        size={isChampion ? 'hero' : 'standard'}
                      />
                    </div>

                    {/* Player Nickname & Details */}
                    <div className="flex flex-col items-center gap-1.5 mt-4 z-10 w-full min-w-0">
                      <h2
                        className={cn(
                          'font-black text-foreground tracking-tight truncate w-full px-2',
                          isChampion ? 'text-2xl sm:text-3xl lg:text-4xl' : 'text-xl sm:text-2xl lg:text-3xl'
                        )}
                        title={entry.player.nickname}
                      >
                        {entry.player.nickname}
                      </h2>

                      {/* Team / Club info if present */}
                      {entry.player.team_name && (
                        <span className="text-xs sm:text-sm font-bold text-muted-foreground truncate max-w-full">
                          {entry.player.team_name}
                        </span>
                      )}

                      {/* 3-Dart Average Badge */}
                      {(() => {
                        const playerStats = model.allPlayerStats?.find((st) => st.player.id === entry.player.id);
                        const avg =
                          entry.average != null && entry.average > 0
                            ? entry.average
                            : playerStats?.average != null && playerStats.average > 0
                            ? playerStats.average
                            : null;
                        const hasHighThrows = Boolean(playerStats?.highThrows && playerStats.highThrows.length > 0);

                        return (
                          <div className="flex flex-col items-center gap-2 mt-2 w-full">
                            {avg != null && (
                              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-card border border-border/60 text-xs sm:text-sm font-mono font-bold text-foreground">
                                <span className="text-[10px] font-sans font-bold uppercase text-muted-foreground">
                                  {t('statAvg')}:
                                </span>
                                <span className="font-black text-foreground">{avg.toFixed(1)}</span>
                              </div>
                            )}

                            {/* Highest Throws (100+) */}
                            {hasHighThrows && (
                              <div className="w-full flex flex-col items-center gap-1 mt-1">
                                <span className="text-[10px] font-sans uppercase font-bold tracking-wider text-muted-foreground">
                                  {t('completedStats.highThrows')}
                                </span>
                                <div className="flex flex-wrap items-center justify-center gap-1 max-w-[200px]">
                                  {playerStats!.highThrows.map((score, i) => {
                                    const is180 = score === 180;
                                    const is140Plus = score >= 140;
                                    return (
                                      <span
                                        key={i}
                                        className={cn(
                                          'inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-mono font-black border shadow-xs',
                                          is180
                                            ? 'bg-amber-400 text-amber-950 border-amber-300'
                                            : is140Plus
                                            ? 'bg-primary-solid text-primary-foreground border-primary'
                                            : 'bg-card text-foreground border-border/80'
                                        )}
                                      >
                                        {score}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          /* Detailed Match Statistics Tab */
          <section className="max-w-xl w-full mx-auto flex flex-col items-center gap-6 my-auto">
            {finalMatch && (() => {
              const { player1Legs, player2Legs, isWalkover } = getEffectiveMatchLegs(finalMatch);
              return (
                <div className="rounded-2xl border border-border/60 bg-card/40 flex items-center divide-x divide-border/40 text-xl sm:text-2xl font-mono overflow-hidden max-w-xl w-full">
                  <span className="px-5 py-3.5 text-foreground text-base sm:text-lg font-bold flex-1 text-right truncate">
                    {model.playerMap.get(finalMatch.player1_id || '')?.nickname || '—'}
                  </span>
                  <span className="px-6 py-3.5 bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black text-2xl sm:text-3xl shrink-0 flex items-center gap-1.5">
                    <span>{player1Legs} : {player2Legs}</span>
                    {isWalkover && <span className="text-xs uppercase font-extrabold text-amber-500">W.O.</span>}
                  </span>
                  <span className="px-5 py-3.5 text-foreground text-base sm:text-lg font-bold flex-1 text-left truncate">
                    {model.playerMap.get(finalMatch.player2_id || '')?.nickname || '—'}
                  </span>
                </div>
              );
            })()}

            <div className="rounded-2xl border border-border/60 bg-card/40 max-w-xl w-full divide-y divide-border/40 overflow-hidden">
              {statRows.map((row) => (
                <div key={row.label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 py-3">
                  <span
                    className={cn(
                      'text-right font-mono font-bold text-base sm:text-lg truncate',
                      row.w[0] ? 'text-amber-600 dark:text-amber-400' : 'text-foreground/90'
                    )}
                  >
                    {row.v[0]}
                  </span>
                  <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground text-center">
                    {row.label}
                  </span>
                  <span
                    className={cn(
                      'text-left font-mono font-bold text-base sm:text-lg truncate',
                      row.w[1] ? 'text-amber-600 dark:text-amber-400' : 'text-foreground/90'
                    )}
                  >
                    {row.v[1]}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AutoFitContainer>
  );
}
