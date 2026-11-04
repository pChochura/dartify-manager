'use client';

import React from 'react';
import { Crown, Trophy } from '@/components/icons';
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
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-4 py-2 select-none">
        {/* Table Container - Flat, uniform design */}
        <div className="rounded-2xl border-2 border-border/80 bg-card p-4 sm:p-5 flex flex-col gap-3 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
            <h3 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2.5">
              <Trophy className="size-5 text-amber-500" />
              <span>{t('completedStats.tournamentLeaderboard')}</span>
            </h3>
            <span className="px-3 py-1 rounded-xl bg-muted/30 border border-border/60 text-xs sm:text-sm font-mono font-black text-muted-foreground">
              {allPlayerStats.length} {t('completedStats.player')}
            </span>
          </div>

          {/* Leaderboard Table */}
          <div className="overflow-x-auto stylized-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/50 text-xs sm:text-sm uppercase font-bold text-muted-foreground bg-muted/20">
                  <th className="py-2.5 px-3 text-center w-12">{t('completedStats.rank')}</th>
                  <th className="py-2.5 px-3">{t('completedStats.player')}</th>
                  <th className="py-2.5 px-2 text-center w-14" title={t('completedStats.played')}>{t('completedStats.played')}</th>
                  <th className="py-2.5 px-2 text-center w-14" title={t('completedStats.won')}>{t('completedStats.won')}</th>
                  <th className="py-2.5 px-2 text-center w-14" title={t('completedStats.lost')}>{t('completedStats.lost')}</th>
                  <th className="py-2.5 px-2.5 text-center w-20" title={t('completedStats.winRate')}>{t('completedStats.winRateShort')}</th>
                  <th className="py-2.5 px-3 text-center w-24" title={t('completedStats.legs')}>{t('completedStats.legs')}</th>
                  <th className="py-2.5 px-2.5 text-center w-16" title={t('completedStats.legDiff')}>{t('completedStats.legDiff')}</th>
                  <th className="py-2.5 px-3 text-center w-24" title={t('completedStats.threeDartAvg')}>{t('completedStats.threeDartAvg')}</th>
                  <th className="py-2.5 px-3 text-center w-24" title={t('completedStats.bestAvg')}>{t('completedStats.bestAvg')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {allPlayerStats.map((st) => {
                  const is1st = st.rank === 1;
                  const is2nd = st.rank === 2;
                  const is3rd = st.rank === 3;

                  return (
                    <tr
                      key={st.player.id}
                      className={`transition-colors ${
                        is1st
                          ? 'bg-amber-500/[0.08]'
                          : is2nd
                          ? 'bg-slate-500/[0.06]'
                          : is3rd
                          ? 'bg-emerald-500/[0.04]'
                          : ''
                      }`}
                    >
                      {/* Rank */}
                      <td className="py-3 px-3 text-center font-mono">
                        <span
                          className={`inline-flex items-center justify-center size-7 sm:size-8 rounded-full text-sm sm:text-base font-black ${
                            is1st
                              ? 'bg-amber-400 text-amber-950 font-black'
                              : is2nd
                              ? 'bg-slate-300 dark:bg-slate-300 text-slate-950 font-black'
                              : is3rd
                              ? 'bg-amber-700 text-amber-100 font-black'
                              : 'text-muted-foreground bg-muted/30 font-bold'
                          }`}
                        >
                          {st.rank}
                        </span>
                      </td>

                      {/* Player */}
                      <td className="py-3 px-3 font-bold text-base sm:text-lg text-foreground truncate max-w-[200px] sm:max-w-none">
                        <div className="flex items-center gap-2">
                          {is1st && <Crown className="size-4 text-amber-500 shrink-0" />}
                          <span className="truncate">{st.player.team_name || st.player.nickname}</span>
                        </div>
                      </td>

                      {/* Matches Played */}
                      <td className="py-3 px-2 text-center font-mono text-base font-bold text-muted-foreground">
                        {st.matchesPlayed}
                      </td>

                      {/* Won */}
                      <td className="py-3 px-2 text-center font-mono text-base font-black text-foreground">
                        {st.matchesWon}
                      </td>

                      {/* Lost */}
                      <td className="py-3 px-2 text-center font-mono text-base font-bold text-muted-foreground/70">
                        {st.matchesLost}
                      </td>

                      {/* Win Rate */}
                      <td className="py-3 px-2.5 text-center font-mono text-sm font-bold">
                        <span className={st.winRate >= 50 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                          {st.winRate}%
                        </span>
                      </td>

                      {/* Legs Won : Lost */}
                      <td className="py-3 px-3 text-center font-mono text-sm sm:text-base font-bold text-muted-foreground">
                        {st.legsWon}:{st.legsLost}
                      </td>

                      {/* Leg Diff */}
                      <td className="py-3 px-2.5 text-center font-mono text-base font-black">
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

                      {/* 3-Dart Avg */}
                      <td className="py-3 px-3 text-center font-mono text-base font-bold text-foreground">
                        {st.average != null ? st.average.toFixed(1) : '—'}
                      </td>

                      {/* Best Avg */}
                      <td className="py-3 px-3 text-center font-mono text-base font-bold text-muted-foreground">
                        {st.highestAverage != null ? st.highestAverage.toFixed(1) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AutoFitContainer>
  );
}
