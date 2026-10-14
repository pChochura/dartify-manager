'use client';

import React from 'react';
import { Crown, Trophy } from 'lucide-react';
import { AutoFitContainer } from './AutoFitContainer';
import type { TvViewModel } from './model';

/** Remaining bracket, auto-fitted to the screen. */
export function BracketView({ model }: { model: TvViewModel }) {
  const {
    t,
    tBracket,
    tournament,
    playerMap,
    boardMap,
    visibleBracketRounds,
    championPlayer,
    getRoundTitle,
    bracketCardPadding,
    bracketNameFontSize,
    bracketScoreFontSize,
  } = model;

  return (
    <AutoFitContainer key="bracket" minimumScale={0}>
      <div className="w-full flex flex-col justify-between py-1">
        {/* Compact Section Header */}
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/40 shrink-0 w-full">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-foreground uppercase tracking-wider">
              {t('views.bracket')}
            </h2>
            <span className="text-xs font-bold text-muted-foreground hidden sm:inline">
              • {tournament.name}
            </span>
          </div>

          {championPlayer && (
            <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-black">
              <Crown className="size-3.5" />
              <span>{t('champion')}: {championPlayer.nickname}</span>
            </div>
          )}
        </div>

        {/* All Rounds Columns */}
        <div className="w-full flex items-stretch justify-between gap-2.5 sm:gap-3 md:gap-4">
          {visibleBracketRounds.map(({ phaseIndex, round: currentRound, phase, matches: roundMatches }) => {
            const roundTitle = getRoundTitle(currentRound, phaseIndex);

            return (
              <div key={`${phaseIndex}-${currentRound}`} className="flex min-w-0 flex-1 flex-col">
                {/* Round Header */}
                <div className="mb-2 flex shrink-0 items-center justify-between gap-1.5 rounded-xl border border-border/50 bg-card/25 px-2 py-1.5 backdrop-blur-[2px]">
                  <span className="truncate text-[10px] font-extrabold uppercase tracking-wider text-foreground sm:text-xs">
                    {phase ? `${phase.name} · ` : ''}{roundTitle}
                  </span>
                  <span className="shrink-0 rounded-md border border-border/40 px-1.5 py-0.5 font-mono text-[9px] font-bold text-muted-foreground">
                    {roundMatches.length}
                  </span>
                </div>

                {/* Matches Column */}
                <div className="flex flex-1 flex-col justify-around gap-1.5">
                  {roundMatches.map((match) => {
                    const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
                    const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
                    const isBye = match.status === 'bye';
                    const isCompleted = match.status === 'completed' || match.status === 'walkover';
                    const isP1Winner = Boolean(match.winner_id && match.winner_id === match.player1_id);
                    const isP2Winner = Boolean(match.winner_id && match.winner_id === match.player2_id);
                    const board = match.board_id ? boardMap.get(match.board_id) : null;
                    const isCalling = match.status === 'calling';
                    const isLive = match.status === 'in_progress';
                    const hasStarted = isLive || isCalling || match.status === 'completed' || match.status === 'walkover';

                    const p1Name = p1 ? p1.nickname : match.status === 'bye' ? tBracket('bye') : tBracket('tbd');
                    const p2Name = isBye ? tBracket('bye') : p2 ? p2.nickname : tBracket('tbd');
                    const statusLabel = isCalling
                      ? t('callingBadge')
                      : isLive
                      ? tBracket('matchStatus.in_progress')
                      : isCompleted
                      ? tBracket('matchStatus.completed')
                      : isBye
                      ? tBracket('matchStatus.bye')
                      : match.status === 'cancelled'
                      ? tBracket('matchStatus.cancelled')
                      : tBracket('matchStatus.pending');

                    return (
                      <div
                        key={match.id}
                        className={`relative flex flex-col justify-center overflow-hidden rounded-xl border shadow-xs backdrop-blur-[2px] ${
                          isCalling
                            ? 'border-amber-500/60 bg-amber-500/[0.08] ring-1 ring-amber-500/30'
                            : isLive
                            ? 'border-emerald-500/50 bg-emerald-500/[0.04]'
                            : isCompleted
                            ? 'border-border/60 bg-card/30'
                            : isBye
                            ? 'border-border/40 bg-card/15 opacity-80'
                            : 'border-border/50 bg-card/25'
                        } ${bracketCardPadding}`}
                      >
                        {/* Match label, live board, and state */}
                        <div className="mb-1 flex min-w-0 items-center justify-between gap-1.5 border-b border-border/40 pb-1 text-[10px] font-bold leading-tight">
                          <span className="truncate text-muted-foreground">
                            {t('match', { order: match.match_order })}
                            {match.group_number ? ` · ${tBracket('groupNumber', { number: match.group_number })}` : ''}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {board ? (
                              <span className={`rounded-md border px-1 py-0.5 text-[9px] font-bold ${
                                isCalling
                                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                  : isLive
                                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                  : 'border-border/60 bg-muted/40 text-muted-foreground'
                              }`}>
                                {t('board', { number: board.board_number })}
                              </span>
                            ) : null}
                            <span className={`rounded-md border px-1 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                              isCalling
                                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                                : isLive || isCompleted
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                : 'border-border/60 bg-muted/40 text-muted-foreground'
                            }`}>
                              {statusLabel}
                            </span>
                          </div>
                        </div>

                        {/* Player rows use clean divided rows */}
                        <div className="flex flex-col divide-y divide-border/30 rounded-lg overflow-hidden border border-border/30">
                          {[
                            { player: p1, name: p1Name, score: match.player1_legs_won, winner: isP1Winner },
                            { player: p2, name: p2Name, score: match.player2_legs_won, winner: isP2Winner },
                          ].map((entry, playerIndex) => (
                            <div
                              key={playerIndex}
                              className={`flex min-w-0 items-center justify-between gap-1.5 px-2 py-1 transition-colors ${
                                entry.winner
                                  ? 'bg-primary/15 font-bold text-foreground'
                                  : isBye && playerIndex === 1
                                  ? 'bg-muted/10 italic text-muted-foreground/60'
                                  : 'bg-muted/10 text-foreground/90'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-1.5">
                                {entry.player?.seed_number ? (
                                  <span className="shrink-0 font-mono text-[9px] text-muted-foreground">
                                    #{entry.player.seed_number}
                                  </span>
                                ) : null}
                                <span className={`min-w-0 truncate ${bracketNameFontSize}`} title={entry.name}>
                                  {entry.name}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-1 font-mono">
                                {hasStarted ? (
                                  <span className={`${bracketScoreFontSize} ${entry.winner ? 'text-primary font-bold' : 'text-foreground/90'}`}>
                                    {entry.score ?? 0}
                                  </span>
                                ) : null}
                                {entry.winner ? <Trophy className="size-3 text-primary" /> : null}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AutoFitContainer>
  );
}
