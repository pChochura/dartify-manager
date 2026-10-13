'use client';

import React from 'react';
import { Crown } from 'lucide-react';
import { AutoFitContainer } from './AutoFitContainer';
import type { TvViewModel } from './model';

/** Champion podium once the tournament is finished. */
export function CompletedView({ model }: { model: TvViewModel }) {
  const { t, tournament, playerMap, finalMatch, championPlayer } = model;

  return (
    <AutoFitContainer key="completed">
      <div className="max-w-4xl w-full mx-auto flex flex-col items-center justify-center text-center gap-6 py-4">
        <div className="w-20 h-20 rounded-3xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-300 shadow-2xl shadow-amber-500/30">
          <Crown className="w-10 h-10" />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs sm:text-sm font-black tracking-widest text-amber-400 uppercase">
            {t('champion')}
          </span>
          <h2 className="text-4xl sm:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 tracking-tight">
            {championPlayer ? championPlayer.nickname : t('champion')}
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base max-w-md mx-auto">
            {t('tournamentFinished')} • {tournament.name}
          </p>
        </div>

        {finalMatch && (
          <div className="p-5 sm:p-6 rounded-3xl bg-card/25 border border-border/70 backdrop-blur-[2px] flex items-center gap-6 sm:gap-8 text-xl sm:text-2xl font-black font-mono shadow-xl">
            <span className="text-foreground text-lg sm:text-xl">
              {playerMap.get(finalMatch.player1_id || '')?.nickname || 'P1'}
            </span>
            <span className="px-4 py-1.5 bg-amber-500/15 text-amber-400 rounded-2xl border border-amber-500/30 text-2xl sm:text-3xl font-black">
              {finalMatch.player1_legs_won ?? 0} : {finalMatch.player2_legs_won ?? 0}
            </span>
            <span className="text-foreground text-lg sm:text-xl">
              {playerMap.get(finalMatch.player2_id || '')?.nickname || 'P2'}
            </span>
          </div>
        )}
      </div>
    </AutoFitContainer>
  );
}
