'use client';

import React from 'react';
import { Crown } from '@/components/icons';
import { AutoFitContainer } from './AutoFitContainer';
import type { TvViewModel } from './model';

/** Champion podium once the tournament is finished. */
export function CompletedView({ model }: { model: TvViewModel }) {
  const { t, tournament, playerMap, finalMatch, championPlayer } = model;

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
          <div className="rounded-2xl border border-border/40 bg-card/20 backdrop-blur-[2px] flex items-center divide-x divide-border/40 text-xl sm:text-2xl font-mono overflow-hidden max-w-xl w-full">
            <span className="px-5 py-3.5 text-foreground text-base sm:text-lg font-bold flex-1 text-right truncate">
              {playerMap.get(finalMatch.player1_id || '')?.nickname || '—'}
            </span>
            <span className="px-6 py-3.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black text-2xl sm:text-3xl shrink-0">
              {finalMatch.player1_legs_won ?? 0} : {finalMatch.player2_legs_won ?? 0}
            </span>
            <span className="px-5 py-3.5 text-foreground text-base sm:text-lg font-bold flex-1 text-left truncate">
              {playerMap.get(finalMatch.player2_id || '')?.nickname || '—'}
            </span>
          </div>
        )}
      </div>
    </AutoFitContainer>
  );
}
