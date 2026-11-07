'use client';

import React from 'react';
import { Crown, Trophy, Medal } from '@/components/icons';
import { cn } from '@/lib/utils';
import { AutoFitContainer } from './AutoFitContainer';
import type { TvViewModel } from './model';

export function PlayerStatsTableView({ model }: { model: TvViewModel }) {
  const { t, allPlayerStats = [] } = model;

  if (allPlayerStats.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <Trophy className="size-16 mb-4 text-muted-foreground/30" />
        <h3 className="text-xl font-bold text-foreground">{t('completedStats.tournamentLeaderboard')}</h3>
        <p className="text-sm text-muted-foreground mt-1">{t('completedStats.noStatsAvailable')}</p>
      </div>
    );
  }

  return (
    <AutoFitContainer key="player-stats-table" autoScroll={model.autoScroll}>
      <div className="w-full flex-1 flex flex-col justify-between py-2 px-3 sm:px-6 md:px-8 select-none">
        {/* Unboxed Leaderboard Table scaling to content width */}
        <div className="w-full overflow-x-auto stylized-scrollbar flex-1 flex flex-col items-center">
          <table className="w-auto mx-auto text-left border-collapse my-auto">
            <thead>
              <tr className="border-b-2 border-border/60 text-xs sm:text-sm uppercase font-black tracking-wider text-muted-foreground whitespace-nowrap">
                <th className="py-3 px-3 text-center w-14">{t('completedStats.rank')}</th>
                <th className="py-3 px-4 min-w-[180px]">{t('completedStats.player')}</th>
                <th className="py-3 px-3 text-center w-14" title={t('completedStats.played')}>{t('completedStats.played')}</th>
                <th className="py-3 px-3 text-center w-14" title={t('completedStats.won')}>{t('completedStats.won')}</th>
                <th className="py-3 px-3 text-center w-14" title={t('completedStats.lost')}>{t('completedStats.lost')}</th>
                <th className="py-3 px-3.5 text-center w-20" title={t('completedStats.winRate')}>{t('completedStats.winRateShort')}</th>
                <th className="py-3 px-4 text-center w-24" title={t('completedStats.legs')}>{t('completedStats.legs')}</th>
                <th className="py-3 px-3.5 text-center w-16" title={t('completedStats.legDiff')}>{t('completedStats.legDiff')}</th>
                <th className="py-3 px-3.5 text-center w-20" title={t('completedStats.doublePct')}>{t('completedStats.doublePctShort')}</th>
                <th className="py-3 px-4 text-center w-28" title={t('completedStats.threeDartAvg')}>{t('completedStats.threeDartAvg')}</th>
                <th className="py-3 px-4 text-center w-28" title={t('completedStats.bestAvg')}>{t('completedStats.bestAvg')}</th>
                <th className="py-3 px-4 min-w-[200px]" title={t('completedStats.highThrows')}>{t('completedStats.highThrows')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              {allPlayerStats.map((st) => {
                const is1st = st.rank === 1;
                const is2nd = st.rank === 2;
                const is3rd = st.rank === 3;
                const hasHighThrows = Boolean(st.highThrows && st.highThrows.length > 0);

                return (
                  <tr
                    key={st.player.id}
                    className={`transition-colors ${
                      is1st
                        ? 'bg-amber-500/[0.08]'
                        : is2nd
                        ? 'bg-slate-500/[0.05]'
                        : is3rd
                        ? 'bg-emerald-500/[0.04]'
                        : 'hover:bg-muted/10'
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-3 px-3 text-center font-mono">
                      <span
                        className={`inline-flex items-center justify-center size-8 sm:size-9 rounded-full text-sm sm:text-base font-black ${
                          is1st
                            ? 'bg-amber-400 text-amber-950 font-black'
                            : is2nd
                            ? 'bg-slate-300 dark:bg-slate-300 text-slate-950 font-black'
                            : is3rd
                            ? 'bg-amber-700 text-amber-100 font-black'
                            : 'text-muted-foreground bg-muted/20 font-bold'
                        }`}
                      >
                        {st.rank}
                      </span>
                    </td>

                    {/* Player */}
                    <td className="py-3 px-3 font-bold text-base sm:text-lg md:text-xl text-foreground truncate max-w-[240px] sm:max-w-none">
                      <div className="flex items-center gap-2.5">
                        {is1st && <Crown className="size-5 text-amber-500 shrink-0" />}
                        {is2nd && <Trophy className="size-5 text-slate-400 shrink-0" />}
                        {is3rd && <Medal className="size-5 text-amber-700 dark:text-amber-500 shrink-0" />}
                        <span className="truncate">{st.player.team_name || st.player.nickname}</span>
                      </div>
                    </td>

                    {/* Matches Played */}
                    <td className="py-3 px-2 text-center font-mono text-base sm:text-lg font-bold text-muted-foreground">
                      {st.matchesPlayed}
                    </td>

                    {/* Won */}
                    <td className="py-3 px-2 text-center font-mono text-base sm:text-lg font-black text-foreground">
                      {st.matchesWon}
                    </td>

                    {/* Lost */}
                    <td className="py-3 px-2 text-center font-mono text-base sm:text-lg font-bold text-muted-foreground/70">
                      {st.matchesLost}
                    </td>

                    {/* Win Rate */}
                    <td className="py-3 px-2.5 text-center font-mono text-sm sm:text-base font-bold">
                      <span className={st.winRate >= 50 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                        {st.winRate}%
                      </span>
                    </td>

                    {/* Legs Won : Lost */}
                    <td className="py-3 px-3 text-center font-mono text-sm sm:text-base font-bold text-muted-foreground">
                      {st.legsWon}:{st.legsLost}
                    </td>

                    {/* Leg Diff */}
                    <td className="py-3 px-2.5 text-center font-mono text-base sm:text-lg font-black">
                      <span
                        className={
                          st.legDiff > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : st.legDiff < 0
                            ? 'text-destructive'
                            : 'text-muted-foreground'
                        }
                      >
                        {st.legDiff > 0 ? `+${st.legDiff}` : st.legDiff}
                      </span>
                    </td>

                    {/* Double % */}
                    <td className="py-3 px-2.5 text-center font-mono text-sm sm:text-base font-bold text-muted-foreground">
                      {st.doublePercentage != null ? `${st.doublePercentage}%` : '—'}
                    </td>

                    {/* 3-Dart Avg */}
                    <td className="py-3 px-3 text-center font-mono text-base sm:text-lg font-black text-foreground">
                      {st.average != null ? st.average.toFixed(1) : '—'}
                    </td>

                    {/* Best Avg */}
                    <td className="py-3 px-3 text-center font-mono text-base sm:text-lg font-bold text-muted-foreground">
                      {st.highestAverage != null ? st.highestAverage.toFixed(1) : '—'}
                    </td>

                    {/* High Throws (All 100+) */}
                    <td className="py-3 px-4">
                      {hasHighThrows ? (
                        <div className="flex flex-wrap items-center gap-1.5 max-w-xl">
                          {st.highThrows.map((score, i) => {
                            const is180 = score === 180;
                            const is140Plus = score >= 140;
                            return (
                              <span
                                key={i}
                                className={cn(
                                  'inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-mono font-black border shadow-xs',
                                  is180
                                    ? 'bg-amber-400 text-amber-950 border-amber-300 font-black'
                                    : is140Plus
                                    ? 'bg-primary-solid text-primary-foreground border-primary font-black'
                                    : 'bg-card text-foreground border-border/80 font-black'
                                )}
                              >
                                {score}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground/60 italic font-mono">
                          {t('completedStats.noHighThrows')}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AutoFitContainer>
  );
}
