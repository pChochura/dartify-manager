'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Swords, Crown } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
import { ManageMatchModal } from '@/features/manage-match/ManageMatchModal';
import { MatchThrowsModal } from '@/features/match-details/MatchThrowsModal';
import { buildBracketView, type RoundTitle } from '@/domain/tournament/bracket-view';
import { resolvePhaseSemanticName, type TournamentPhase } from '@/domain/tournament/phases';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';
import { BracketMatchCard } from './BracketMatchCard';
import { GroupStandingsSection } from './GroupStandingsSection';
import type { Translator } from './model';
import { cn } from '@/lib/utils';

interface BracketConnectorLine {
  id: string;
  path: string;
  isActive: boolean;
  isChampion: boolean;
  status: 'active' | 'champion' | 'muted';
  hasArrow?: boolean;
}

interface TournamentBracketProps {
  tournamentId: string;
  tournamentStatus: string;
  legsToWin: number;
  gameMode: string;
  initialMatches: MatchRow[];
  phases: TournamentPhase[];
  players: PlayerRow[];
  boards: BoardRow[];
  mode?: 'organizer' | 'public';
  isVisible?: boolean;
}

export function TournamentBracket({
  tournamentId,
  legsToWin,
  gameMode,
  initialMatches,
  phases,
  players,
  boards,
  mode = 'organizer',
  isVisible = true,
}: TournamentBracketProps) {
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;

  const { boards: localBoards, matches: localMatches } = useLiveBoardsAndMatches(tournamentId, boards, initialMatches);
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);
  const [matchForThrows, setMatchForThrows] = useState<MatchRow | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<BracketConnectorLine[]>([]);

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const boardMap = new Map(localBoards.map((b) => [b.id, b]));

  const { activePhaseIndex, standings, columns, championId } = buildBracketView(localMatches, players, phases);
  const champion = championId ? playerMap.get(championId) : null;

  const roundTitleText = (title: RoundTitle) => {
    switch (title.kind) {
      case 'round': return tBracket('round', { round: title.round });
      case 'round1': return tBracket('round1');
      default: return tBracket(title.kind);
    }
  };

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

  const handleOpenMatch = (match: MatchRow) => {
    if (match.id.startsWith('projected-')) return;

    if (mode === 'public') {
      setMatchForThrows(match);
      return;
    }

    // Organizer mode
    const isPlayable = Boolean(
      match.player1_id &&
      match.player2_id &&
      match.status !== 'bye' &&
      match.status !== 'cancelled' &&
      (match.phase_index ?? 0) === activePhaseIndex
    );

    if (isPlayable) {
      setSelectedMatch(match);
    } else if (match.player1_id || match.player2_id) {
      setMatchForThrows(match);
    }
  };

  const updateLines = useCallback(() => {
    const container = containerRef.current;
    if (!container || !isVisible) return;

    const containerRect = container.getBoundingClientRect();
    if (containerRect.width === 0 || containerRect.height === 0) return;

    const newLines: BracketConnectorLine[] = [];

    // Draw lines between rounds
    for (let c = 0; c < columns.length; c++) {
      const col = columns[c];
      const isLastCol = c === columns.length - 1;

      if (!isLastCol) {
        const nextCol = columns[c + 1];

        nextCol.matches.forEach((targetMatch, tIdx) => {
          const targetEl = container.querySelector<HTMLElement>(`[data-bracket-match="${targetMatch.id}"]`);
          if (!targetEl) return;
          const targetRect = targetEl.getBoundingClientRect();

          const xTarget = Math.round(targetRect.left - containerRect.left - 2);
          const yTarget = Math.round(targetRect.top + targetRect.height / 2 - containerRect.top);

          // Find matches in current col that feed into targetMatch
          let feeders = col.matches.filter((m) => m.next_match_id === targetMatch.id);
          if (feeders.length === 0) {
            const top = col.matches[2 * tIdx];
            const bottom = col.matches[2 * tIdx + 1];
            feeders = [top, bottom].filter(Boolean) as MatchRow[];
          }

          const feederElements = feeders
            .map((m) => {
              const el = container.querySelector<HTMLElement>(`[data-bracket-match="${m.id}"]`);
              if (!el) return null;
              const rect = el.getBoundingClientRect();
              return {
                match: m,
                x: Math.round(rect.right - containerRect.left),
                y: Math.round(rect.top + rect.height / 2 - containerRect.top),
                isWon: Boolean(
                  m.winner_id && (m.status === 'completed' || m.status === 'walkover' || m.status === 'bye')
                ),
              };
            })
            .filter((f): f is NonNullable<typeof f> => f !== null)
            .sort((a, b) => a.y - b.y);

          if (feederElements.length === 2) {
            const feederA = feederElements[0]; // top
            const feederB = feederElements[1]; // bottom

            const xSource = Math.max(feederA.x, feederB.x);
            const dx = Math.max(20, xTarget - xSource);
            const midX = Math.round(xSource + dx * 0.45);

            const rA = Math.max(2, Math.min(8, Math.round(dx / 4), Math.round(Math.abs(yTarget - feederA.y) / 2)));
            const rB = Math.max(2, Math.min(8, Math.round(dx / 4), Math.round(Math.abs(feederB.y - yTarget) / 2)));

            // Top feeder branch down to yTarget
            const pathA = `M ${feederA.x} ${feederA.y} H ${midX - rA} Q ${midX} ${feederA.y} ${midX} ${feederA.y + rA} V ${yTarget}`;
            newLines.push({
              id: `${feederA.match.id}->${targetMatch.id}-top`,
              path: pathA,
              isActive: feederA.isWon,
              isChampion: false,
              status: feederA.isWon ? 'active' : 'muted',
              hasArrow: false,
            });

            // Bottom feeder branch up to yTarget
            const pathB = `M ${feederB.x} ${feederB.y} H ${midX - rB} Q ${midX} ${feederB.y} ${midX} ${feederB.y - rB} V ${yTarget}`;
            newLines.push({
              id: `${feederB.match.id}->${targetMatch.id}-bot`,
              path: pathB,
              isActive: feederB.isWon,
              isChampion: false,
              status: feederB.isWon ? 'active' : 'muted',
              hasArrow: false,
            });

            // Shared horizontal stem leading into target card with arrowhead
            const stemPath = `M ${midX} ${yTarget} H ${xTarget}`;
            const isStemActive = feederA.isWon || feederB.isWon || Boolean(targetMatch.player1_id || targetMatch.player2_id);
            newLines.push({
              id: `${targetMatch.id}-stem`,
              path: stemPath,
              isActive: isStemActive,
              isChampion: false,
              status: isStemActive ? 'active' : 'muted',
              hasArrow: true,
            });
          } else if (feederElements.length === 1) {
            const feeder = feederElements[0];
            const dx = Math.max(16, xTarget - feeder.x);
            const dy = yTarget - feeder.y;
            const midX = Math.round(feeder.x + dx * 0.5);

            let path = '';
            if (Math.abs(dy) < 3) {
              path = `M ${feeder.x} ${feeder.y} H ${xTarget}`;
            } else {
              const r = Math.max(2, Math.min(8, Math.round(dx / 4), Math.round(Math.abs(dy) / 2)));
              if (dy > 0) {
                path = `M ${feeder.x} ${feeder.y} H ${midX - r} Q ${midX} ${feeder.y} ${midX} ${feeder.y + r} V ${yTarget - r} Q ${midX} ${yTarget} ${midX + r} ${yTarget} H ${xTarget}`;
              } else {
                path = `M ${feeder.x} ${feeder.y} H ${midX - r} Q ${midX} ${feeder.y} ${midX} ${feeder.y - r} V ${yTarget + r} Q ${midX} ${yTarget} ${midX + r} ${yTarget} H ${xTarget}`;
              }
            }

            newLines.push({
              id: `${feeder.match.id}->${targetMatch.id}-direct`,
              path,
              isActive: feeder.isWon,
              isChampion: false,
              status: feeder.isWon ? 'active' : 'muted',
              hasArrow: true,
            });
          }
        });
      } else {
        // Final round connecting to Champion podium
        const championEl = container.querySelector<HTMLElement>('[data-champion-podium="true"]');
        const finalMatch = col.matches[0];
        if (championEl && finalMatch) {
          const finalEl = container.querySelector<HTMLElement>(`[data-bracket-match="${finalMatch.id}"]`);
          if (finalEl) {
            const finalRect = finalEl.getBoundingClientRect();
            const champRect = championEl.getBoundingClientRect();

            const x0 = Math.round(finalRect.right - containerRect.left);
            const y0 = Math.round(finalRect.top + finalRect.height / 2 - containerRect.top);
            const xTarget = Math.round(champRect.left - containerRect.left - 2);
            const yTarget = Math.round(champRect.top + champRect.height / 2 - containerRect.top);

            const dx = Math.max(16, xTarget - x0);
            const dy = yTarget - y0;
            const midX = Math.round(x0 + dx * 0.5);

            let path = '';
            if (Math.abs(dy) < 3) {
              path = `M ${x0} ${y0} H ${xTarget}`;
            } else {
              const r = Math.max(2, Math.min(8, Math.round(dx / 4), Math.round(Math.abs(dy) / 2)));
              if (dy > 0) {
                path = `M ${x0} ${y0} H ${midX - r} Q ${midX} ${y0} ${midX} ${y0 + r} V ${yTarget - r} Q ${midX} ${yTarget} ${midX + r} ${yTarget} H ${xTarget}`;
              } else {
                path = `M ${x0} ${y0} H ${midX - r} Q ${midX} ${y0} ${midX} ${y0 - r} V ${yTarget + r} Q ${midX} ${yTarget} ${midX + r} ${yTarget} H ${xTarget}`;
              }
            }

            const hasChampion = Boolean(championId);
            newLines.push({
              id: `${finalMatch.id}->champion`,
              path,
              isActive: hasChampion,
              isChampion: true,
              status: hasChampion ? 'champion' : 'muted',
              hasArrow: true,
            });
          }
        }
      }
    }

    setLines(newLines);
  }, [columns, championId, isVisible]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isVisible) return;

    const observer = new ResizeObserver(() => {
      updateLines();
    });

    observer.observe(container);
    window.addEventListener('resize', updateLines);

    const rafId = requestAnimationFrame(() => {
      updateLines();
    });

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateLines);
      cancelAnimationFrame(rafId);
    };
  }, [updateLines, isVisible]);

  return (
    <div className="flex flex-col gap-6 w-full max-w-full min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Swords className="size-5 text-muted-foreground shrink-0" />
          <div>
            <h2 className="text-base font-bold tracking-tight">
              {tBracket('title')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {tBracket('subtitle')}
            </p>
          </div>
        </div>

        {champion && (
          <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-400 border border-amber-500/30 font-bold px-3 py-1 gap-1.5 text-xs">
            <Crown className="w-3.5 h-3.5" />
            <span>
              {tBracket('champion')}:{' '}
              <Link
                href={`/player/${champion.user_id || champion.id}`}
                className="hover:underline hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
              >
                {champion.nickname}
              </Link>
            </span>
          </Badge>
        )}
      </div>

      {standings.map((section) => (
        <GroupStandingsSection
          key={`standings-${section.phaseIndex}`}
          section={section}
          matches={localMatches}
          boardMap={boardMap}
          onSelectMatch={handleOpenMatch}
          t={tBracket}
        />
      ))}

      {/* Horizontal Scrollable Bracket Canvas */}
      <div className="w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] min-w-0 -mx-4 sm:w-full sm:max-w-full sm:mx-0 px-4 sm:px-0 overflow-x-auto pb-4 pt-2 stylized-scrollbar scroll-smooth">
        <div
          ref={containerRef}
          className="relative flex items-stretch gap-8 sm:gap-11 min-w-max"
        >
          {/* SVG Connector Layer */}
          <svg
            className="absolute inset-0 pointer-events-none w-full h-full z-0 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="bracket-arrow-active"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 1 2 L 7 5 L 1 8 z" className="fill-primary" />
              </marker>
              <marker
                id="bracket-arrow-champion"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 1 2 L 7 5 L 1 8 z" fill="#f59e0b" />
              </marker>
              <marker
                id="bracket-arrow-muted"
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 1 2 L 7 5 L 1 8 z" fill="hsl(var(--muted-foreground) / 0.5)" />
              </marker>
            </defs>

            {lines.map((line) => (
              <path
                key={line.id}
                d={line.path}
                fill="none"
                className={cn(
                  "transition-colors duration-200",
                  line.status === 'champion'
                    ? "stroke-amber-500/80 stroke-[2]"
                    : line.status === 'active'
                    ? "stroke-primary/75 stroke-[2]"
                    : "stroke-border/70 stroke-[1.5]",
                  line.isChampion && !line.isActive && "[stroke-dasharray:4_3]"
                )}
                markerEnd={
                  line.hasArrow
                    ? line.status === 'champion'
                      ? "url(#bracket-arrow-champion)"
                      : line.status === 'active'
                      ? "url(#bracket-arrow-active)"
                      : "url(#bracket-arrow-muted)"
                    : undefined
                }
              />
            ))}
          </svg>

          {columns.map(({ phaseIndex, round, phase, matches: roundMatches, title }) => (
            <div key={`${phaseIndex}-${round}`} className="relative z-10 flex flex-col w-[260px] sm:w-[280px]">
              {/* Round Header */}
              <div className="mb-4 pb-2 border-b border-border/60 flex items-center justify-between">
                <div className="flex min-w-0 flex-col">
                  {phase ? (
                    <span className="truncate text-[10px] font-bold uppercase tracking-wider text-primary">{resolvePhaseName(phase)}</span>
                  ) : null}
                  <span className="font-extrabold text-xs uppercase tracking-wider text-muted-foreground">{roundTitleText(title)}</span>
                </div>
                <Badge variant="outline" className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border-border/60">
                  {roundMatches.length}
                </Badge>
              </div>

              {/* Match Cards Stack */}
              <div className="flex flex-col justify-around flex-1 gap-5">
                {roundMatches.map((match) => (
                  <div
                    key={match.id}
                    data-bracket-match={match.id}
                    className="w-full relative z-10 rounded-2xl bg-card/80"
                  >
                    <BracketMatchCard
                      match={match}
                      playerMap={playerMap}
                      boardMap={boardMap}
                      activePhaseIndex={activePhaseIndex}
                      t={tBracket}
                      onSelect={handleOpenMatch}
                      mode={mode}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Champion Podium Column */}
          {champion ? (
            <div
              data-champion-podium="true"
              className="relative z-10 flex flex-col w-[220px] justify-center items-center shrink-0"
            >
              <div className="p-6 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent flex flex-col items-center text-center gap-3 shadow-lg shadow-amber-500/5">
                <Crown className="size-10 text-amber-500 dark:text-amber-400" />
                <div className="flex flex-col gap-1">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-amber-800 dark:text-amber-400">
                    {tBracket('champion')}
                  </span>
                  <span className="text-lg font-black tracking-tight">
                    <Link
                      href={`/player/${champion.user_id || champion.id}`}
                      className="hover:underline hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
                    >
                      {champion.nickname}
                    </Link>
                  </span>
                </div>
              </div>
            </div>
          ) : columns.length > 0 ? (
            <div
              data-champion-podium="true"
              className="relative z-10 flex flex-col w-[200px] justify-center items-center shrink-0"
            >
              <div className="p-5 rounded-3xl border border-dashed border-border/50 bg-card/5 flex flex-col items-center text-center gap-2 opacity-60">
                <Crown className="size-8 text-muted-foreground/50" />
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] uppercase font-bold tracking-wider text-muted-foreground">
                    {tBracket('champion')}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground italic">
                    {tBracket('tbd')}
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Match Throws Modal (Public Spectators & Historical Inspector) */}
      <MatchThrowsModal
        match={matchForThrows}
        isOpen={Boolean(matchForThrows)}
        onClose={() => setMatchForThrows(null)}
        players={players}
        boards={localBoards}
        legsToWin={matchForThrows?.legs_to_win ?? legsToWin}
        gameMode={matchForThrows?.game_mode ?? gameMode}
      />

      {/* Manage Match Modal (Organizer Only) */}
      {mode === 'organizer' && (
        <ManageMatchModal
          tournamentId={tournamentId}
          match={selectedMatch}
          isOpen={Boolean(selectedMatch)}
          onClose={() => setSelectedMatch(null)}
          legsToWin={selectedMatch?.legs_to_win ?? legsToWin}
          players={players}
          boards={localBoards}
          allMatches={localMatches}
        />
      )}
    </div>
  );
}
