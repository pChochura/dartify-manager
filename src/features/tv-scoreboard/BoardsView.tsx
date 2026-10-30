'use client';

import React from 'react';
import { AutoFitContainer } from './AutoFitContainer';
import { TVBoardCard } from './TVBoardCard';
import type { TvViewModel } from './model';

/** Live boards focus with deterministic board slots. */
export function BoardsView({ model }: { model: TvViewModel }) {
  const { t, boards, matches, playerMap, activeBoardsCount, getRoundTitle } = model;

  // Strict ascending board ordering ensures Board 1, 2, 3.. maintain fixed slots
  const sortedBoards = [...boards].sort((a, b) => a.board_number - b.board_number);

  return (
    <AutoFitContainer key="boards" autoScroll={model.autoScroll}>
      <div className="flex flex-col gap-4 w-full max-w-7xl mx-auto py-2">
        <div className="flex items-center justify-between shrink-0">
          <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-3">
            {t('boardsTitle')}
            <span className="px-2.5 py-0.5 rounded-full bg-muted/30 border border-border/50 text-xs font-mono font-bold text-muted-foreground">
              {t('activeBoards', { active: activeBoardsCount, total: boards.length })}
            </span>
          </h2>
        </div>

        {/* Boards Deterministic Grid */}
        <div
          className={`grid gap-3.5 sm:gap-4 w-full ${
            sortedBoards.length <= 2
              ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
              : sortedBoards.length <= 4
              ? 'grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto'
              : sortedBoards.length <= 6
              ? 'grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto'
              : sortedBoards.length <= 8
              ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 w-full'
              : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 w-full'
          }`}
        >
          {sortedBoards.map((board) => {
            const match = board.current_match_id
              ? matches.find((m) => m.id === board.current_match_id)
              : matches.find((m) => m.board_id === board.id && m.status !== 'completed' && m.status !== 'walkover') ||
                matches.find((m) => m.board_id === board.id);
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
