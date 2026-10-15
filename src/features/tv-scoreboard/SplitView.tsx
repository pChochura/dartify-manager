'use client';

import React from 'react';
import { QrCode } from '@/components/icons';
import { QRCodeSVG } from 'qrcode.react';
import { AutoFitContainer } from './AutoFitContainer';
import { TVBoardCard } from './TVBoardCard';
import type { TvViewModel } from './model';

/** Active boards next to the upcoming queue and join QR. */
export function SplitView({ model }: { model: TvViewModel }) {
  const {
    t,
    tournament,
    boards,
    matches,
    playerMap,
    queuedMatches,
    activeBoardsCount,
    joinUrl,
    origin,
    getRoundTitle,
  } = model;

  return (
    <AutoFitContainer key="split" autoScroll={model.autoScroll}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full py-1 items-start">
        {/* Left 7 cols: Active Dartboards Tiles */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between shrink-0">
            <h2 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2.5">
              {t('boardsTitle')}
              <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/50 text-xs font-mono font-bold text-muted-foreground">
                {t('activeBoards', { active: activeBoardsCount, total: boards.length })}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                  variant="compact"
                  t={t}
                />
              );
            })}
          </div>
        </div>

        {/* Right 5 cols: Upcoming Match Queue & Live Mobile Follow Companion */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Next Up Queue */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between shrink-0">
              <h2 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                {t('upcomingMatches')}
                {queuedMatches.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/50 text-xs font-mono font-bold text-muted-foreground">
                    {queuedMatches.length}
                  </span>
                )}
              </h2>
            </div>

            {queuedMatches.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-border/50 bg-card/15 text-center text-muted-foreground text-sm">
                {t('noUpcoming')}
              </div>
            ) : (
              <div className="rounded-2xl border border-border/40 bg-card/15 backdrop-blur-[2px] divide-y divide-border/40 overflow-hidden shadow-xs">
                {queuedMatches.slice(0, 4).map((qMatch, idx) => {
                  const qP1 = qMatch.player1_id ? playerMap.get(qMatch.player1_id) : null;
                  const qP2 = qMatch.player2_id ? playerMap.get(qMatch.player2_id) : null;

                  return (
                    <div
                      key={qMatch.id}
                      className="p-3 flex flex-col gap-1.5 hover:bg-card/25 transition-colors shrink-0"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-mono font-bold text-muted-foreground/80 shrink-0">
                            {t('match', { order: qMatch.match_order })}
                          </span>
                          <span className="text-[10px] text-muted-foreground/40">•</span>
                          <span className="text-xs font-extrabold uppercase tracking-wider text-sky-400 truncate">
                            {getRoundTitle(qMatch.round, qMatch.phase_index ?? 0)}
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

                      <div className="flex items-center justify-between gap-3 text-sm sm:text-base font-bold text-foreground">
                        <span className="truncate flex-1 text-right" title={qP1?.nickname}>
                          {qP1?.nickname || '—'}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-amber-400/90 uppercase px-1.5 shrink-0">
                          vs
                        </span>
                        <span className="truncate flex-1 text-left" title={qP2?.nickname}>
                          {qP2?.nickname || '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Compact Mobile Follow Companion Card */}
          <div className="p-3 sm:p-3.5 rounded-2xl bg-card/25 border border-border/50 backdrop-blur-[2px] flex items-center gap-3.5 shadow-xs shrink-0">
            <div className="p-2 bg-white rounded-xl shadow-xs shrink-0">
              <QRCodeSVG value={joinUrl} size={80} level="M" />
            </div>

            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                <QrCode className="size-3.5" />
                {t('scanToFollow')}
              </span>
              <span className="text-xs text-muted-foreground line-clamp-1">
                {origin ? `${origin.replace(/^https?:\/\//, '')}/join/${tournament.public_slug}` : `/join/${tournament.public_slug}`}
              </span>
              <span className="text-xs font-mono font-bold text-foreground/80 truncate">
                {joinUrl}
              </span>
            </div>
          </div>
        </div>
      </div>
    </AutoFitContainer>
  );
}
