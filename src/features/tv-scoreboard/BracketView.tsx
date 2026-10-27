'use client';

import React, { useRef } from 'react';
import { Crown, Trophy } from '@/components/icons';
import { AutoFitContainer } from './AutoFitContainer';
import { resolvePhaseSemanticName, type TournamentPhase } from '@/domain/tournament/phases';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import type { TvViewModel } from './model';
import { useBracketConnectorLines, BracketConnectorSvg } from '@/components/bracket/BracketConnectorSvg';
import { cn } from '@/lib/utils';

/** Remaining bracket, auto-fitted to the screen with dynamic connector lines & arrows. */
export function BracketView({ model }: { model: TvViewModel }) {
  const {
    t,
    tBracket,
    tournament,
    playerMap,
    boardMap,
    visibleBracketRounds,
    championPlayer,
    finalMatch,
    getRoundTitle,
    bracketCardPadding,
    bracketNameFontSize,
    bracketScoreFontSize,
  } = model;

  const containerRef = useRef<HTMLDivElement>(null);

  const lastRound = visibleBracketRounds[visibleBracketRounds.length - 1];
  const isLastRoundFinal = Boolean(
    lastRound &&
    (finalMatch
      ? lastRound.matches.some((m) => m.id === finalMatch.id)
      : lastRound.matches.length === 1)
  );
  const championId = championPlayer?.id || finalMatch?.winner_id || null;
  const champion = championPlayer || (championId ? playerMap.get(championId) : null);

  const { lines } = useBracketConnectorLines({
    containerRef,
    columns: visibleBracketRounds,
    championId,
    hasChampionPodium: isLastRoundFinal,
    isVisible: visibleBracketRounds.length > 0,
  });

  const resolvePhaseName = (p: TournamentPhase) => {
    const semantic = resolvePhaseSemanticName(p);
    if (semantic.kind === 'format') {
      const label = tBracket(`phaseFormats.${semantic.format}`);
      return semantic.number ? `${label} ${semantic.number}` : label;
    }
    if (semantic.kind === 'phase') {
      return tBracket('phaseNumber', { number: semantic.number });
    }
    return semantic.name;
  };

  return (
    <AutoFitContainer key="bracket" minimumScale={0} autoScroll={model.autoScroll}>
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

          {champion && (
            <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-black">
              <Crown className="size-3.5" />
              <span>{t('champion')}: {champion.nickname}</span>
            </div>
          )}
        </div>

        {/* All Rounds Columns */}
        {visibleBracketRounds.length === 0 ? (
          <div className="w-full flex-1 flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
            <Trophy className="size-12 mb-3 text-muted-foreground/40" />
            <h3 className="text-base font-bold text-foreground">{tBracket('title')}</h3>
            <p className="text-xs text-muted-foreground mt-1">{tBracket('subtitle')}</p>
          </div>
        ) : (
          <div
            ref={containerRef}
            className="relative w-full flex items-stretch justify-between gap-6 sm:gap-8 md:gap-10 min-w-full"
          >
            {/* SVG Connector Layer */}
            <BracketConnectorSvg lines={lines} markerPrefix="tv" />

            {visibleBracketRounds.map(({ phaseIndex, round: currentRound, phase, matches: roundMatches }) => {
              const roundTitle = getRoundTitle(currentRound, phaseIndex);

              return (
                <div key={`${phaseIndex}-${currentRound}`} className="flex min-w-0 flex-1 flex-col">
                  {/* Round Header - Flat hairline divider, zero nested boxes */}
                  <div className="mb-2.5 flex shrink-0 items-center justify-between gap-1.5 border-b border-border/40 pb-1.5 px-0.5">
                    <span className="truncate text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-foreground">
                      {phase ? `${resolvePhaseName(phase)} · ` : ''}{roundTitle}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] font-semibold text-muted-foreground">
                      {roundMatches.length}
                    </span>
                  </div>

                  {/* Matches Column */}
                  <div className="flex flex-1 flex-col justify-around gap-2">
                    {[...roundMatches]
                      .sort((a, b) => a.match_order - b.match_order)
                      .map((match) => {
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
                          data-bracket-match={match.id}
                          className={cn(
                            "relative z-10 flex flex-col justify-between overflow-hidden rounded-xl border backdrop-blur-[2px] transition-colors",
                            isCalling
                              ? 'border-amber-500/50 bg-card/40 ring-1 ring-amber-500/20'
                              : isLive
                              ? 'border-emerald-500/50 bg-card/35 ring-1 ring-emerald-500/20'
                              : isCompleted
                              ? 'border-border/40 bg-card/20'
                              : isBye
                              ? 'border-border/30 bg-card/10 opacity-70'
                              : 'border-border/40 bg-card/15'
                          )}
                        >
                          {/* Match Header: Label, Live Board, and State */}
                          <div
                            className={cn(
                              "flex min-w-0 items-center justify-between gap-1.5 border-b px-2.5 py-1 text-[10px] font-bold leading-tight",
                              isCalling
                                ? 'border-amber-500/30 bg-amber-500/10'
                                : isLive
                                ? 'border-emerald-500/30 bg-emerald-500/10'
                                : 'border-border/30 bg-muted/5'
                            )}
                          >
                            <span className="truncate text-muted-foreground">
                              {t('match', { order: match.match_order })}
                              {match.group_number ? ` · ${tBracket('groupLetter', { letter: formatGroupLetter(match.group_number) })}` : ''}
                            </span>
                            <div className="flex shrink-0 items-center gap-1.5 text-[9px]">
                              {board ? (
                                <span
                                  className={cn(
                                    "font-mono font-bold",
                                    isCalling
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : isLive
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-muted-foreground'
                                  )}
                                >
                                  {t('board', { number: board.board_number })}
                                </span>
                              ) : null}
                              {board && <span className="text-border/60">•</span>}
                              <span
                                className={cn(
                                  "font-bold uppercase tracking-wider",
                                  isCalling
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : isLive
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : isCompleted
                                    ? 'text-muted-foreground'
                                    : 'text-muted-foreground/60'
                                )}
                              >
                                {statusLabel}
                              </span>
                            </div>
                          </div>

                          {/* Player rows use clean divided rows - Zero nested boxes */}
                          <div className="flex flex-col divide-y divide-border/30">
                            {[
                              { player: p1, name: p1Name, score: match.player1_legs_won, winner: isP1Winner },
                              { player: p2, name: p2Name, score: match.player2_legs_won, winner: isP2Winner },
                            ].map((entry, playerIndex) => (
                              <div
                                key={playerIndex}
                                className={cn(
                                  "flex min-w-0 items-center justify-between gap-1.5 px-2.5 transition-colors",
                                  bracketCardPadding,
                                  entry.winner
                                    ? 'bg-primary/15 font-bold text-foreground'
                                    : isBye && playerIndex === 1
                                    ? 'italic text-muted-foreground/50'
                                    : isCompleted && !entry.winner
                                    ? 'text-muted-foreground/70'
                                    : 'text-foreground/90'
                                )}
                              >
                                <div className="flex min-w-0 items-center gap-1.5">
                                  {entry.player?.seed_number ? (
                                    <span className="shrink-0 font-mono text-[9px] text-muted-foreground/70">
                                      #{entry.player.seed_number}
                                    </span>
                                  ) : null}
                                  <span className={cn("min-w-0 truncate", bracketNameFontSize)} title={entry.name}>
                                    {entry.name}
                                  </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1 font-mono">
                                  {hasStarted ? (
                                    <span
                                      className={cn(
                                        bracketScoreFontSize,
                                        entry.winner ? 'text-primary font-bold' : 'text-foreground/90'
                                      )}
                                    >
                                      {entry.score ?? 0}
                                    </span>
                                  ) : null}
                                  {entry.winner ? <Trophy className="size-3.5 text-primary shrink-0" /> : null}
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

            {/* Champion Podium Column */}
            {isLastRoundFinal && (
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                {/* Round Header placeholder matching hairline and height */}
                <div className="mb-2.5 flex shrink-0 items-center justify-between gap-1.5 border-b border-border/40 pb-1.5 px-0.5">
                  <span className="truncate text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-500 dark:text-amber-400">
                    {tBracket('champion')}
                  </span>
                  <Crown className="size-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                </div>

                {/* Champion Podium aligned with final match */}
                <div className="flex flex-1 flex-col justify-around">
                  <div
                    data-champion-podium="true"
                    className={cn(
                      "relative z-10 w-full flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl border text-center transition-all duration-300 backdrop-blur-sm",
                      champion
                        ? "bg-gradient-to-b from-amber-500/15 via-amber-500/5 to-transparent border-amber-500/40"
                        : "border-dashed border-border/40 bg-card/20 opacity-60"
                    )}
                  >
                    <div
                      className={cn(
                        "w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center mb-2 sm:mb-3",
                        champion ? "bg-amber-500/20 text-amber-600 dark:text-amber-400 ring-2 ring-amber-500/30" : "bg-muted/40 text-muted-foreground"
                      )}
                    >
                      <Crown className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground mb-1">
                      {tBracket('champion')}
                    </span>
                    {champion ? (
                      <span className="text-sm sm:text-base font-black text-foreground truncate max-w-full">
                        {champion.nickname}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-muted-foreground italic">
                        {tBracket('tbd')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AutoFitContainer>
  );
}
