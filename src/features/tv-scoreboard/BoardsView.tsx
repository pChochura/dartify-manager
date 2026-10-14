'use client';

import React from 'react';
import { AutoFitContainer } from './AutoFitContainer';
import { TVBoardCard } from './TVBoardCard';
import type { TvViewModel } from './model';

/** Live boards focus. */
export function BoardsView({ model }: { model: TvViewModel }) {
  const { t, boards, matches, playerMap, activeBoardsCount, getRoundTitle } = model;

  return (
    <AutoFitContainer key="boards" autoScroll={model.autoScroll}>
      <div className="flex flex-col gap-3.5 w-full max-w-7xl mx-auto py-1">
        <div className="flex items-center justify-between shrink-0">
          <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-3">
            {t('boardsTitle')}
            <span className="px-2.5 py-0.5 rounded-full bg-muted/30 border border-border/50 text-xs font-mono font-bold text-muted-foreground">
              {t('activeBoards', { active: activeBoardsCount, total: boards.length })}
            </span>
          </h2>
        </div>

        {/* Boards Responsive Grid - 4 columns for 8 boards (2 rows max, zero overlap!) */}
        <div
          className={`grid gap-3.5 sm:gap-4 w-full ${
            boards.length <= 2
              ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
              : boards.length <= 4
              ? 'grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto'
              : boards.length <= 6
              ? 'grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto'
              : boards.length <= 8
              ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 w-full'
              : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 w-full'
          }`}
        >
          {boards.map((board) => {
            const match = matches.find((m) => m.board_id === board.id);
            const p1 = match?.player1_id ? playerMap.get(match.player1_id) : null;
            const p2 = match?.player2_id ? playerMap.get(match.player2_id) : null;
            const referee = match?.referee_id ? playerMap.get(match.referee_id) : null;

            return (
              <TVBoardCard
                key={board.id}
                board={board}
                match={match}
                p1={p1}
                p2={p2}
                referee={referee}
                roundTitle={match ? getRoundTitle(match.round, match.phase_index ?? 0) : undefined}
                variant="large"
                t={t}
              />
            );
          })}
        </div>
      </div>
    </AutoFitContainer>
  );
}
