'use client';

import React from 'react';
import { AutoFitContainer } from './AutoFitContainer';
import type { TvViewModel } from './model';

/** Upcoming matches focus. */
export function QueueView({ model }: { model: TvViewModel }) {
  const { t, playerMap, queuedMatches, getRoundTitle } = model;

  return (
    <AutoFitContainer key="queue">
      <div className="max-w-5xl mx-auto w-full flex flex-col gap-4 py-1">
        <div className="flex items-center justify-between shrink-0">
          <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-3">
            {t('upcomingMatches')}
            {queuedMatches.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-muted/30 border border-border/50 text-xs font-mono font-bold text-muted-foreground">
                {queuedMatches.length}
              </span>
            )}
          </h2>
        </div>

        {queuedMatches.length === 0 ? (
          <div className="p-12 rounded-3xl border border-dashed border-border/50 bg-card/15 text-center text-muted-foreground text-base">
            {t('noUpcoming')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {queuedMatches.map((m, idx) => {
              const p1 = m.player1_id ? playerMap.get(m.player1_id) : null;
              const p2 = m.player2_id ? playerMap.get(m.player2_id) : null;

              return (
                <div
                  key={m.id}
                  className="p-4 sm:p-5 rounded-2xl bg-card/25 border border-border/50 backdrop-blur-[2px] flex flex-col gap-2.5 shadow-xs hover:border-border/80 transition-all"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-border/40">
                    <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-sky-400">
                      {getRoundTitle(m.round, m.phase_index ?? 0)}
                    </span>
                    <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
                      {idx === 0 ? 'On Deck' : `#${idx + 1} In Queue`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1">
                    <div className="flex-1 p-3 rounded-xl bg-background/50 border border-border/40 text-center">
                      <span className="font-black text-base sm:text-lg text-foreground truncate block">
                        {p1?.nickname || '—'}
                      </span>
                    </div>

                    <span className="font-black text-xs sm:text-sm text-amber-400 uppercase px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 shrink-0">
                      VS
                    </span>

                    <div className="flex-1 p-3 rounded-xl bg-background/50 border border-border/40 text-center">
                      <span className="font-black text-base sm:text-lg text-foreground truncate block">
                        {p2?.nickname || '—'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AutoFitContainer>
  );
}
