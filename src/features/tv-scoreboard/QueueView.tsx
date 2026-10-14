'use client';

import React from 'react';
import { AutoFitContainer } from './AutoFitContainer';
import type { TvViewModel } from './model';

/** Upcoming matches focus. */
export function QueueView({ model }: { model: TvViewModel }) {
  const { t, playerMap, queuedMatches, getRoundTitle } = model;

  return (
    <AutoFitContainer key="queue" autoScroll={model.autoScroll}>
      <div className="max-w-7xl mx-auto w-full flex flex-col gap-3.5 py-1">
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
          <div
            className={`grid gap-3 sm:gap-3.5 w-full ${
              queuedMatches.length <= 2
                ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                : queuedMatches.length <= 4
                ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 max-w-6xl mx-auto'
                : queuedMatches.length <= 6
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 w-full'
                : queuedMatches.length <= 10
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 w-full'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 w-full'
            }`}
          >
            {queuedMatches.map((m, idx) => {
              const p1 = m.player1_id ? playerMap.get(m.player1_id) : null;
              const p2 = m.player2_id ? playerMap.get(m.player2_id) : null;

              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border transition-all flex flex-col justify-between shadow-xs select-none backdrop-blur-[2px] overflow-hidden ${
                    idx === 0
                      ? 'bg-card/25 border-amber-500/40 ring-1 ring-amber-500/20'
                      : 'bg-card/15 border-border/40 hover:border-border/70 hover:bg-card/20'
                  }`}
                >
                  {/* Card Header: Match Order / Round Title & Queue Badge */}
                  <div className="flex items-center justify-between px-3.5 py-2 border-b border-border/40 bg-muted/5 gap-2 shrink-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-mono font-bold text-muted-foreground/80 shrink-0">
                        {t('match', { order: m.match_order })}
                      </span>
                      <span className="text-[10px] text-muted-foreground/40">•</span>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400 truncate">
                        {getRoundTitle(m.round, m.phase_index ?? 0)}
                      </span>
                    </div>

                    <span
                      className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 ${
                        idx === 0
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-muted/30 text-muted-foreground border border-border/40'
                      }`}
                    >
                      {idx === 0 ? 'On Deck' : `#${idx + 1}`}
                    </span>
                  </div>

                  {/* Match Players: Divided Row with Middle vs Divider */}
                  <div className="flex items-center divide-x divide-border/40 text-center py-2.5">
                    <div
                      className="flex-1 px-3 truncate font-bold text-sm sm:text-base text-foreground"
                      title={p1?.nickname}
                    >
                      {p1?.nickname || '—'}
                    </div>
                    <div className="px-2 text-[10px] font-mono font-bold text-amber-400/90 uppercase shrink-0">
                      vs
                    </div>
                    <div
                      className="flex-1 px-3 truncate font-bold text-sm sm:text-base text-foreground"
                      title={p2?.nickname}
                    >
                      {p2?.nickname || '—'}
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
