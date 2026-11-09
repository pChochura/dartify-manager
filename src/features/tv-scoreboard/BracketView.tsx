'use client';

import React, { useRef } from 'react';
import { Flame, Swords, Trophy } from '@/components/icons';
import { AutoFitContainer } from './AutoFitContainer';
import { resolvePhaseSemanticName, type TournamentPhase } from '@/domain/tournament/phases';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { getEffectiveMatchLegs } from '@/domain/tournament/match-resolution';
import type { BracketColumn, RoundTitle } from '@/domain/tournament/bracket-view';
import type { BracketRound } from '@/domain/tournament/tv-view';
import type { TvViewModel } from './model';
import type { MatchRow, PlayerRow } from '@/types/rows';
import { useBracketConnectorLines, BracketConnectorSvg } from '@/components/bracket/BracketConnectorSvg';
import { cn } from '@/lib/utils';

/** Remaining bracket, auto-fitted to the screen with dynamic connector lines & arrows. */
export function BracketView({ model }: { model: TvViewModel }) {
  const {
    t,
    tBracket,
    playerMap,
    boardMap,
    visibleBracketRounds,
    championPlayer,
    finalMatch,
    getRoundTitle,
    bracketCardPadding,
    bracketNameFontSize,
    bracketScoreFontSize,
    doubleElimination,
    activePhaseIndex,
  } = model;

  const containerRef = useRef<HTMLDivElement>(null);
  const winnersContainerRef = useRef<HTMLDivElement>(null);
  const losersContainerRef = useRef<HTMLDivElement>(null);
  const finalsContainerRef = useRef<HTMLDivElement>(null);

  const isDoubleElim = Boolean(
    doubleElimination && doubleElimination.length > 0
  );
  const doubleElimPhase = doubleElimination?.find(
    (de) => de.phaseIndex === (activePhaseIndex ?? 0)
  ) || doubleElimination?.[0];

  const winnersCols = isDoubleElim && doubleElimPhase ? doubleElimPhase.winnersColumns : [];
  const losersCols = isDoubleElim && doubleElimPhase ? doubleElimPhase.losersColumns : [];
  const finalsCols = isDoubleElim && doubleElimPhase ? doubleElimPhase.finalsColumns : [];

  const lastRound = visibleBracketRounds[visibleBracketRounds.length - 1];
  const isLastRoundFinal = Boolean(
    lastRound &&
    (finalMatch
      ? lastRound.matches.some((m) => m.id === finalMatch.id)
      : lastRound.matches.length === 1)
  );
  const championId = championPlayer?.id || finalMatch?.winner_id || null;
  const champion = championPlayer || (championId ? playerMap.get(championId) : null);

  const { lines: defaultLines } = useBracketConnectorLines({
    containerRef,
    columns: !isDoubleElim ? visibleBracketRounds : [],
    championId,
    hasChampionPodium: isLastRoundFinal,
    isVisible: !isDoubleElim && visibleBracketRounds.length > 0,
  });

  const { lines: winnersLines } = useBracketConnectorLines({
    containerRef: winnersContainerRef,
    columns: winnersCols,
    championId: null,
    hasChampionPodium: false,
    isVisible: isDoubleElim && winnersCols.length > 0,
  });

  const { lines: losersLines } = useBracketConnectorLines({
    containerRef: losersContainerRef,
    columns: losersCols,
    championId: null,
    hasChampionPodium: false,
    isVisible: isDoubleElim && losersCols.length > 0,
  });

  const { lines: finalsLines } = useBracketConnectorLines({
    containerRef: finalsContainerRef,
    columns: finalsCols,
    championId,
    hasChampionPodium: true,
    isVisible: isDoubleElim && finalsCols.length > 0,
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

  const roundTitleText = (title?: RoundTitle) => {
    if (!title) return '';
    switch (title.kind) {
      case 'round': return tBracket('round', { round: title.round });
      case 'round1': return tBracket('round1');
      case 'winnersFinal': return tBracket('winnersFinal');
      case 'losersFinal': return tBracket('losersFinal');
      case 'grandFinal': return tBracket('grandFinal');
      default: return tBracket(title.kind);
    }
  };

  const renderTvPodium = () => (
    <div className="flex min-w-0 flex-1 flex-col justify-between">
      {/* Round Header placeholder matching hairline and height */}
      <div className="mb-2.5 flex shrink-0 items-center justify-between gap-1.5 border-b border-border/40 pb-1.5 px-0.5">
        <span className="truncate text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-amber-500 dark:text-amber-400">
          {tBracket('champion')}
        </span>
      </div>

      {/* Champion Podium aligned with final match */}
      <div className="flex flex-1 flex-col justify-around">
        <div
          data-champion-podium="true"
          className={cn(
            "relative z-10 w-full flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl border-2 text-center transition-all duration-300 bg-card select-none",
            champion
              ? "border-amber-400"
              : "border-dashed border-border/60"
          )}
        >
          <div
            className={cn(
              "w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center mb-2 sm:mb-3",
              champion ? "bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-400" : "bg-muted/40 text-muted-foreground"
            )}
          >
            <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground mb-1">
            {tBracket('champion')}
          </span>
          {champion ? (
            <span className="text-sm sm:text-base font-black text-foreground truncate max-w-full">
              {champion.team_name || (champion.team_player1_name && champion.team_player2_name ? `${champion.team_player1_name} / ${champion.team_player2_name}` : champion.nickname)}
            </span>
          ) : (
            <span className="text-xs font-semibold text-muted-foreground italic">
              {tBracket('waitingForWinner')}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  const renderMatchCard = (match: MatchRow) => {
    const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
    const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
    const isBye = match.status === 'bye';
    const isWalkover = match.status === 'walkover';
    const isCompleted = match.status === 'completed' || isWalkover;
    const isP1Winner = Boolean(match.winner_id && match.winner_id === match.player1_id);
    const isP2Winner = Boolean(match.winner_id && match.winner_id === match.player2_id);
    const board = match.board_id ? boardMap.get(match.board_id) : null;
    const isCalling = match.status === 'calling';
    const isLive = match.status === 'in_progress';
    const hasStarted = isLive || isCalling || isCompleted;
    const { player1Legs, player2Legs } = getEffectiveMatchLegs(match);

    const getPlayerName = (player: PlayerRow | null | undefined, isByeSlot: boolean) => {
      if (isByeSlot) return tBracket('bye');
      if (!player) return tBracket('tbd');
      if (player.team_name) return player.team_name;
      if (player.team_player1_name && player.team_player2_name) {
        return `${player.team_player1_name} / ${player.team_player2_name}`;
      }
      return player.nickname;
    };

    const p1Name = getPlayerName(p1, isBye && !p1);
    const p2Name = getPlayerName(p2, isBye && !p2);
    const statusLabel = isCalling
      ? t('callingBadge')
      : isLive
      ? tBracket('matchStatus.in_progress')
      : isWalkover
      ? tBracket('matchStatus.walkover')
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
          "relative z-10 flex flex-col justify-between overflow-hidden rounded-xl border-2 transition-colors select-none",
          isCalling
            ? 'border-amber-400 bg-card'
            : isLive
            ? 'border-emerald-500/80 bg-card'
            : isCompleted
            ? 'border-border/80 bg-card'
            : isBye
            ? 'border-border/50 bg-card/40 opacity-70'
            : 'border-border/60 bg-card'
        )}
      >
        {/* Match Header: Label, Live Board, and State */}
        <div
          className={cn(
            "flex min-w-0 items-center justify-between gap-1.5 border-b border-border/50 px-2.5 py-1 text-[10px] font-bold leading-tight",
            isCalling
              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
              : isLive
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'bg-muted/20 text-muted-foreground'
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
            { player: p1, name: p1Name, score: player1Legs, winner: isP1Winner, isByeSlot: isBye && !p1 },
            { player: p2, name: p2Name, score: player2Legs, winner: isP2Winner, isByeSlot: isBye && !p2 },
          ].map((entry, playerIndex) => (
            <div
              key={playerIndex}
              className={cn(
                "flex min-w-0 items-center justify-between gap-1.5 px-2.5 transition-colors",
                bracketCardPadding,
                entry.winner
                  ? 'bg-primary/15 font-bold text-foreground'
                  : entry.isByeSlot
                  ? 'italic text-muted-foreground/50'
                  : isCompleted && !entry.winner
                  ? 'text-muted-foreground/70'
                  : 'text-foreground/90'
              )}
            >
              <div className="flex min-w-0 items-center gap-1.5">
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
  };

  const renderStrip = (
    cols: (BracketRound | BracketColumn)[],
    ref: React.RefObject<HTMLDivElement | null>,
    connectorLines: ReturnType<typeof useBracketConnectorLines>['lines'],
    markerPrefix: string,
    showPodium: boolean
  ) => {
    return (
      <div
        ref={ref as React.RefObject<HTMLDivElement>}
        className="relative w-full flex items-stretch justify-between gap-6 sm:gap-8 md:gap-10 min-w-full"
      >
        <BracketConnectorSvg lines={connectorLines} markerPrefix={markerPrefix} />

        {cols.map((col) => {
          const roundTitle = 'title' in col && col.title
            ? roundTitleText(col.title)
            : getRoundTitle(col.round, col.phaseIndex);

          return (
            <div key={`${col.phaseIndex}-${col.round}-${'title' in col ? JSON.stringify(col.title) : ''}`} className="flex min-w-0 flex-1 flex-col">
              <div className="mb-2.5 flex shrink-0 items-center justify-between gap-1.5 border-b border-border/40 pb-1.5 px-0.5">
                <span className="truncate text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-foreground">
                  {col.phase ? `${resolvePhaseName(col.phase)} · ` : ''}{roundTitle}
                </span>
                <span className="shrink-0 font-mono text-[10px] font-semibold text-muted-foreground">
                  {col.matches.length}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-around gap-2">
                {[...col.matches]
                  .sort((a, b) => a.match_order - b.match_order)
                  .map((match) => renderMatchCard(match))}
              </div>
            </div>
          );
        })}

        {showPodium && renderTvPodium()}
      </div>
    );
  };

  return (
    <AutoFitContainer key="bracket" minimumScale={0} autoScroll={model.autoScroll}>
      <div className="w-full flex flex-col justify-between py-1">
        {/* Empty State */}
        {(!isDoubleElim && visibleBracketRounds.length === 0) ||
        (isDoubleElim && doubleElimPhase && winnersCols.length === 0 && losersCols.length === 0 && finalsCols.length === 0) ? (
          <div className="w-full flex-1 flex flex-col items-center justify-center p-12 text-center text-muted-foreground">
            <Trophy className="size-12 mb-3 text-muted-foreground/40" />
            <h3 className="text-base font-bold text-foreground">{tBracket('title')}</h3>
            <p className="text-xs text-muted-foreground mt-1">{tBracket('subtitle')}</p>
          </div>
        ) : isDoubleElim && doubleElimPhase ? (
          /* Double Elimination TV Layout */
          <div className="flex flex-col gap-8 w-full max-w-full min-w-0">
            {/* Winners Bracket */}
            <div className="flex flex-col gap-2.5 w-full">
              <div className="flex items-center justify-between border-b border-border/40 pb-2">
                <div className="flex items-center gap-2">
                  <Swords className="size-5 text-muted-foreground shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold tracking-tight text-foreground">
                      {tBracket('winnersBracket')}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      {tBracket('winnersBracketDesc')}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-muted-foreground">
                  {tBracket('matchesCount', {
                    count: doubleElimPhase.winnersColumns.reduce((acc, c) => acc + c.matches.length, 0),
                  })}
                </span>
              </div>
              {renderStrip(doubleElimPhase.winnersColumns, winnersContainerRef, winnersLines, 'tv-wb', false)}
            </div>

            {/* Losers Bracket */}
            <div className="flex flex-col gap-2.5 w-full">
              <div className="flex items-center justify-between border-b border-border/40 pb-2">
                <div className="flex items-center gap-2">
                  <Flame className="size-5 text-muted-foreground shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold tracking-tight text-foreground">
                      {tBracket('losersBracket')}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      {tBracket('losersBracketDesc')}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-muted-foreground">
                  {tBracket('matchesCount', {
                    count: doubleElimPhase.losersColumns.reduce((acc, c) => acc + c.matches.length, 0),
                  })}
                </span>
              </div>
              {renderStrip(doubleElimPhase.losersColumns, losersContainerRef, losersLines, 'tv-lb', false)}
            </div>

            {/* Grand Finals */}
            <div className="flex flex-col gap-2.5 w-full">
              <div className="flex items-center justify-between border-b border-border/40 pb-2">
                <div className="flex items-center gap-2">
                  <Trophy className="size-5 text-muted-foreground shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold tracking-tight text-foreground">
                      {doubleElimPhase.phase.singleEliminationCutoff !== false
                        ? tBracket('knockoutStage')
                        : tBracket('grandFinals')}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      {doubleElimPhase.phase.singleEliminationCutoff !== false
                        ? tBracket('knockoutStageDesc')
                        : tBracket('grandFinalsDesc')}
                    </p>
                  </div>
                </div>
              </div>
              {renderStrip(doubleElimPhase.finalsColumns, finalsContainerRef, finalsLines, 'tv-gf', true)}
            </div>
          </div>
        ) : (
          /* Single Elimination Bracket Strip */
          renderStrip(visibleBracketRounds, containerRef, defaultLines, 'tv', isLastRoundFinal)
        )}

        {/* Third Place Match - Displayed below the standard bracket */}
        {model.thirdPlaceMatch && (
          <div className="flex flex-col gap-2 pt-3 border-t border-border/40 w-full max-w-[280px]">
            <div className="flex items-center gap-1.5 px-0.5">
              <Trophy className="size-3.5 text-amber-500 shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {tBracket('thirdPlaceMatch')}
              </span>
            </div>
            {renderMatchCard(model.thirdPlaceMatch)}
          </div>
        )}
      </div>
    </AutoFitContainer>
  );
}
