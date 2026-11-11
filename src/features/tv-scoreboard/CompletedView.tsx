'use client';

import React from 'react';
import { Building2 } from '@/components/icons';
import { AutoFitContainer } from './AutoFitContainer';
import { TVPlayerAvatar } from './TVPlayerAvatar';
import { PlayerNameLink } from '@/components/PlayerNameLink';
import { cn } from '@/lib/utils';
import type { TvViewModel } from './model';
import type { PodiumEntry } from '@/domain/tournament/podium';

/**
 * High-contrast 4-player celebration podium and ceremony photo backdrop.
 * Displays 1st, 2nd, and both 3rd place finishers with photo support.
 * Pure presentation view for TV with zero unclickable buttons.
 */
export function CompletedView({ model }: { model: TvViewModel }) {
  const { t, tournament, podium } = model;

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

        {/* Main Area: The 4-Player Ceremony Photo Backdrop */}
        <section className="w-full flex-1 flex flex-col justify-center my-auto">
          <div
            className={cn(
              'grid gap-4 sm:gap-6 w-full items-stretch',
              podiumCards.length <= 2
                ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                : podiumCards.length === 3
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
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
                    'relative rounded-3xl p-5 sm:p-6 lg:p-7 flex flex-col items-center text-center justify-between border-2 transition-all shadow-xl overflow-hidden',
                    orderClass,
                    isChampion
                      ? 'border-amber-400 bg-gradient-to-b from-amber-500/15 via-card/90 to-card shadow-amber-500/10 scale-100 lg:scale-105 z-20'
                      : isRunnerUp
                      ? 'border-slate-300 dark:border-slate-600 bg-gradient-to-b from-slate-400/10 via-card/90 to-card shadow-slate-500/5 z-10'
                      : 'border-amber-700/40 dark:border-amber-700/60 bg-gradient-to-b from-amber-800/10 via-card/90 to-card shadow-amber-900/5'
                  )}
                >
                  {/* Rank Header Pill */}
                  <div className="flex flex-col items-center gap-1 z-10">
                    <span
                      className={cn(
                        'text-xs sm:text-sm font-extrabold uppercase tracking-widest px-3 py-1 rounded-full border shadow-xs',
                        isChampion
                          ? 'bg-amber-400 text-amber-950 border-amber-300'
                          : isRunnerUp
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-600'
                          : 'bg-amber-900/20 text-amber-800 dark:text-amber-400 border-amber-700/40'
                      )}
                    >
                      {label}
                    </span>
                  </div>

                  {/* Player Avatar */}
                  <div className="my-4 sm:my-6 relative z-10">
                    <TVPlayerAvatar
                      photoUrl={entry.photoUrl}
                      nickname={entry.player.nickname}
                      rank={entry.rank}
                      size={isChampion ? 'hero' : 'standard'}
                    />
                  </div>

                  {/* Player Nickname & Details */}
                  <div className="flex flex-col items-center gap-1.5 mt-2 z-10 w-full min-w-0">
                    <div className="w-full truncate px-2">
                      <PlayerNameLink
                        name={entry.player.nickname}
                        teamPlayer1Name={entry.player.team_player1_name}
                        teamPlayer2Name={entry.player.team_player2_name}
                        teamPlayer1Id={entry.player.team_player1_user_id}
                        teamPlayer2Id={entry.player.team_player2_user_id}
                        disableLink
                        className={cn(
                          'font-black text-foreground tracking-tight truncate block',
                          isChampion ? 'text-2xl sm:text-3xl lg:text-4xl' : 'text-xl sm:text-2xl lg:text-3xl'
                        )}
                      />
                    </div>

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
                                          : 'bg-muted/80 text-foreground border-border'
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
      </div>
    </AutoFitContainer>
  );
}
