'use client';

import React from 'react';
import { Building2, Crown, Sparkles } from '@/components/icons';
import { AutoFitContainer } from './AutoFitContainer';
import { TVPlayerAvatar } from './TVPlayerAvatar';
import { extractPlayerPhotoUrl } from '@/domain/tournament/podium';
import { cn } from '@/lib/utils';
import type { TvViewModel } from './model';

export function WinnerView({ model }: { model: TvViewModel }) {
  const { t, tBracket, tournament, winnerStats, podium } = model;
  const champion = podium.champion?.player || winnerStats?.player;

  if (!champion) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <Crown className="size-16 mb-4 text-muted-foreground/30" />
        <h3 className="text-xl font-bold text-foreground">{tBracket('champion')}</h3>
        <p className="text-sm text-muted-foreground mt-1">{t('completedStats.noStatsAvailable')}</p>
      </div>
    );
  }

  const photoUrl = extractPlayerPhotoUrl(champion);

  return (
    <AutoFitContainer key="winner" autoScroll={model.autoScroll}>
      <div className="w-full max-w-4xl mx-auto flex flex-col items-center justify-center gap-6 sm:gap-8 py-4 sm:py-6 select-none">
        {/* Top Trophy Banner */}
        <div className="flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-amber-500/15 border-2 border-amber-400 text-amber-700 dark:text-amber-300 text-xs sm:text-sm font-black tracking-wider uppercase">
          <Crown className="size-4 sm:size-5 text-amber-500" />
          <span>{tBracket('champion')}</span>
        </div>

        {/* Hero Avatar & Identity */}
        <div className="flex flex-col items-center text-center gap-3">
          <TVPlayerAvatar
            photoUrl={photoUrl}
            nickname={champion.nickname}
            rank={1}
            size="hero"
          />

          <div className="flex flex-col items-center gap-1 mt-2">
            <h2 className="text-3xl sm:text-5xl md:text-6xl font-black text-foreground tracking-tight">
              {champion.team_name || champion.nickname}
            </h2>

            {champion.team_name && champion.team_player1_name && champion.team_player2_name && (
              <span className="text-sm sm:text-base font-semibold text-muted-foreground">
                {champion.team_player1_name} & {champion.team_player2_name}
              </span>
            )}

            <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs sm:text-sm font-bold text-muted-foreground/80 mt-0.5">
              <span>{tournament.name}{tournament.division_name ? ` · ${tournament.division_name}` : ''}</span>
              {model.venueName && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-foreground font-black">
                    <Building2 className="size-3.5 text-primary shrink-0" />
                    <span>{model.venueName}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Stat Tiles Grid - High contrast flat design */}
        {winnerStats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4 w-full">
            {/* Matches */}
            <div className="rounded-2xl border-2 border-border/80 bg-card p-4 sm:p-5 flex flex-col items-center justify-center text-center gap-1">
              <span className="text-xs uppercase font-extrabold tracking-wider text-muted-foreground">
                {t('completedStats.matches')}
              </span>
              <span className="text-2xl sm:text-3xl md:text-4xl font-mono font-black text-foreground">
                {winnerStats.matchesWon}
                <span className="text-base sm:text-lg text-muted-foreground/60 font-semibold">
                  /{winnerStats.matchesPlayed}
                </span>
              </span>
              <span className="text-[11px] sm:text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {winnerStats.winRate}% {t('completedStats.winRate')}
              </span>
            </div>

            {/* Legs */}
            <div className="rounded-2xl border-2 border-border/80 bg-card p-4 sm:p-5 flex flex-col items-center justify-center text-center gap-1">
              <span className="text-xs uppercase font-extrabold tracking-wider text-muted-foreground">
                {t('completedStats.legs')}
              </span>
              <span className="text-2xl sm:text-3xl md:text-4xl font-mono font-black text-foreground">
                {winnerStats.legsWon}
                <span className="text-base sm:text-lg text-muted-foreground/60 font-semibold">
                  :{winnerStats.legsLost}
                </span>
              </span>
              <span className="text-[11px] sm:text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {winnerStats.legDiff > 0 ? `+${winnerStats.legDiff}` : winnerStats.legDiff} {t('completedStats.legDiff')}
              </span>
            </div>

            {/* 3-Dart Average */}
            <div className="rounded-2xl border-2 border-border/80 bg-card p-4 sm:p-5 flex flex-col items-center justify-center text-center gap-1">
              <span className="text-xs uppercase font-extrabold tracking-wider text-muted-foreground">
                {t('completedStats.threeDartAvg')}
              </span>
              <span className="text-2xl sm:text-3xl md:text-4xl font-mono font-black text-foreground">
                {winnerStats.average != null ? winnerStats.average.toFixed(1) : '—'}
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-muted-foreground/70">
                {t('statAvg')}
              </span>
            </div>

            {/* Highest Average */}
            <div className="rounded-2xl border-2 border-border/80 bg-card p-4 sm:p-5 flex flex-col items-center justify-center text-center gap-1">
              <span className="text-xs uppercase font-extrabold tracking-wider text-muted-foreground">
                {t('completedStats.bestAvg')}
              </span>
              <span className="text-2xl sm:text-3xl md:text-4xl font-mono font-black text-foreground">
                {winnerStats.highestAverage != null ? winnerStats.highestAverage.toFixed(1) : '—'}
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-muted-foreground/70">
                {t('completedStats.bestAvg')}
              </span>
            </div>
          </div>
        )}

        {/* High Throws Strip (100+) */}
        {winnerStats && Boolean(winnerStats.highThrows && winnerStats.highThrows.length > 0) && (
          <div className="w-full rounded-2xl border-2 border-border/80 bg-card p-4 sm:p-5 flex flex-col items-center gap-3 text-center">
            <div className="flex items-center gap-2 text-xs uppercase font-extrabold tracking-wider text-muted-foreground">
              <Sparkles className="size-3.5 text-amber-500" />
              <span>{t('completedStats.highThrows')}</span>
              <span className="font-mono text-foreground font-black">({winnerStats.highThrows.length})</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl">
              {winnerStats.highThrows.map((score, i) => {
                const is180 = score === 180;
                const is140Plus = score >= 140;
                return (
                  <span
                    key={i}
                    className={cn(
                      'inline-flex items-center px-3 py-1 rounded-xl text-sm sm:text-base font-mono font-black border shadow-xs',
                      is180
                        ? 'bg-amber-400 text-amber-950 border-amber-300'
                        : is140Plus
                        ? 'bg-primary-solid text-primary-foreground border-primary'
                        : 'bg-muted/80 text-foreground border-border font-black'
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
    </AutoFitContainer>
  );
}
