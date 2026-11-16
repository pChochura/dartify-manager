'use client';

import React, { useState, useRef, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Swords, Trophy, Flame } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { useLiveBoardsAndMatches } from '@/features/tournament-live/useLiveBoardsAndMatches';
import { ManageMatchModal } from '@/features/manage-match/ManageMatchModal';
import { MatchThrowsModal } from '@/features/match-details/MatchThrowsModal';
import { buildBracketView, type RoundTitle, type BracketColumn } from '@/domain/tournament/bracket-view';
import { resolvePhaseSemanticName, type TournamentPhase } from '@/domain/tournament/phases';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';
import { BracketMatchCard } from './BracketMatchCard';
import { GroupStandingsSection } from './GroupStandingsSection';
import { EmptyState } from '@/components/EmptyState';
import type { Translator } from './model';
import { useBracketConnectorLines, BracketConnectorSvg } from '@/components/bracket/BracketConnectorSvg';
import { PlayerNameLink } from '@/components/PlayerNameLink';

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
  maxPlayers?: number | null;
  onSelectMatch?: (match: MatchRow) => void;
  liveSyncEnabled?: boolean;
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
  maxPlayers,
  onSelectMatch,
  liveSyncEnabled = true,
}: TournamentBracketProps) {
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;

  const { boards: localBoards, matches: localMatches, updateMatch } = useLiveBoardsAndMatches(
    tournamentId,
    boards,
    initialMatches,
    false,
    liveSyncEnabled
  );
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);
  const [matchForThrows, setMatchForThrows] = useState<MatchRow | null>(null);

  const defaultContainerRef = useRef<HTMLDivElement>(null);
  const winnersContainerRef = useRef<HTMLDivElement>(null);
  const losersContainerRef = useRef<HTMLDivElement>(null);
  const finalsContainerRef = useRef<HTMLDivElement>(null);

  const playerMap = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const boardMap = useMemo(() => new Map(localBoards.map((b) => [b.id, b])), [localBoards]);

  const { activePhaseIndex, standings, columns, doubleElimination, championId, thirdPlaceMatch } = useMemo(
    () => buildBracketView(localMatches, players, phases, { maxPlayers, tournamentId }),
    [localMatches, players, phases, maxPlayers, tournamentId]
  );
  const champion = championId ? playerMap.get(championId) : null;

  const hasVisibleStandings = useMemo(
    () => standings.some((section) => section.groups.some((group) => group.length > 0)),
    [standings]
  );

  const doubleElimPhase = doubleElimination?.find((de) => de.phaseIndex === activePhaseIndex);
  const isDoubleElim = Boolean(doubleElimPhase);

  const winnersCols = useMemo(() => doubleElimPhase?.winnersColumns ?? [], [doubleElimPhase]);
  const losersCols = useMemo(() => doubleElimPhase?.losersColumns ?? [], [doubleElimPhase]);
  const finalsCols = useMemo(() => doubleElimPhase?.finalsColumns ?? [], [doubleElimPhase]);

  const { lines: defaultLines } = useBracketConnectorLines({
    containerRef: defaultContainerRef,
    columns: !isDoubleElim ? columns : [],
    championId,
    isVisible: isVisible && !isDoubleElim,
  });

  const { lines: winnersLines } = useBracketConnectorLines({
    containerRef: winnersContainerRef,
    columns: isDoubleElim ? winnersCols : [],
    hasChampionPodium: false,
    isVisible: isVisible && isDoubleElim,
  });

  const { lines: losersLines } = useBracketConnectorLines({
    containerRef: losersContainerRef,
    columns: isDoubleElim ? losersCols : [],
    hasChampionPodium: false,
    isVisible: isVisible && isDoubleElim,
  });

  const { lines: finalsLines } = useBracketConnectorLines({
    containerRef: finalsContainerRef,
    columns: isDoubleElim ? finalsCols : [],
    championId,
    hasChampionPodium: true,
    isVisible: isVisible && isDoubleElim,
  });

  const roundTitleText = (title: RoundTitle) => {
    switch (title.kind) {
      case 'round': return tBracket('round', { round: title.round });
      case 'round1': return tBracket('round1');
      case 'winnersFinal': return tBracket('winnersFinal');
      case 'losersFinal': return tBracket('losersFinal');
      case 'grandFinal': return tBracket('grandFinal');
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

    if (onSelectMatch) {
      onSelectMatch(match);
      return;
    }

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

  const renderPodium = () => (
    champion ? (
      <div
        className="relative z-10 flex flex-col w-[220px] justify-center items-center shrink-0"
      >
        <div
          data-champion-podium="true"
          data-podium-card="true"
          className="w-full max-w-[220px] p-6 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent flex flex-col items-center text-center gap-3 shadow-lg shadow-amber-500/5 min-w-0"
        >
          <div className="flex flex-col gap-1 w-full min-w-0">
            <span className="text-xs uppercase font-extrabold tracking-wider text-amber-800 dark:text-amber-400">
              {tBracket('champion')}
            </span>
            <span className="text-lg font-black tracking-tight w-full min-w-0 truncate">
              <PlayerNameLink
                name={champion.nickname}
                fallbackId={champion.user_id}
                teamPlayer1Name={champion.team_player1_name}
                teamPlayer2Name={champion.team_player2_name}
                teamPlayer1Id={champion.team_player1_user_id}
                teamPlayer2Id={champion.team_player2_user_id}
                className="hover:underline hover:text-amber-700 dark:hover:text-amber-400 transition-colors w-full min-w-0"
              />
            </span>
          </div>
        </div>
      </div>
    ) : (
      <div
        className="relative z-10 flex flex-col w-[200px] justify-center items-center shrink-0"
      >
        <div
          data-champion-podium="true"
          data-podium-card="true"
          className="w-full max-w-[200px] p-5 rounded-3xl border border-dashed border-border/50 bg-card/5 flex flex-col items-center text-center gap-2 opacity-60 min-w-0"
        >
          <Trophy className="size-8 text-muted-foreground/50" />
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] uppercase font-bold tracking-wider text-muted-foreground">
              {tBracket('champion')}
            </span>
            <span className="text-xs font-semibold text-muted-foreground italic">
              {tBracket('waitingForWinner')}
            </span>
          </div>
        </div>
      </div>
    )
  );

  const renderColumnsStrip = (
    roundColumns: BracketColumn[],
    containerRef: React.RefObject<HTMLDivElement | null>,
    lines: typeof defaultLines,
    markerPrefix: string,
    showPodium: boolean = false
  ) => (
    <div className="w-full max-w-full min-w-0 overflow-x-auto pb-4 pt-2 stylized-scrollbar">
      <div
        ref={containerRef as React.RefObject<HTMLDivElement>}
        className="relative flex items-stretch gap-6 sm:gap-11 min-w-max select-none"
      >
        {/* SVG Connector Layer */}
        <BracketConnectorSvg lines={lines} markerPrefix={markerPrefix} />

        {roundColumns.map(({ phaseIndex, round, phase, matches: roundMatches, title }) => (
          <div key={`${phaseIndex}-${round}-${title.kind}`} className="relative z-10 flex flex-col w-[260px] sm:w-[280px]">
            {/* Round Header */}
            <div className="mb-4 pb-2 border-b border-border/60 flex items-center justify-between">
              <div className="flex min-w-0 flex-col">
                {phase ? (
                  <span className="truncate text-[10px] font-bold uppercase tracking-wider text-primary">
                    {resolvePhaseName(phase)}
                  </span>
                ) : null}
                <span className="font-extrabold text-xs uppercase tracking-wider text-muted-foreground">
                  {roundTitleText(title)}
                </span>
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

        {showPodium && renderPodium()}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-6 w-full max-w-full min-w-0">
      {/* Header (Only shown when not double elimination, i.e., when there is a single bracket) */}
      {!isDoubleElim && (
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
            <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-400 border border-amber-500/30 font-bold px-3 py-1 text-xs inline-flex items-center shrink-0">
              <span className="line-clamp-2 inline-flex items-center gap-1">
                <span>{tBracket('champion')}:</span>
                <PlayerNameLink
                  name={champion.nickname}
                  fallbackId={champion.user_id}
                  teamPlayer1Name={champion.team_player1_name}
                  teamPlayer2Name={champion.team_player2_name}
                  teamPlayer1Id={champion.team_player1_user_id}
                  teamPlayer2Id={champion.team_player2_user_id}
                  className="hover:underline hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
                />
              </span>
            </Badge>
          )}
        </div>
      )}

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

      {!hasVisibleStandings && columns.length === 0 && !isDoubleElim && (
        <EmptyState
          icon={<Swords />}
          title={tBracket('subtitle')}
        />
      )}

      {/* Bracket Canvas: Double Elimination with Losers Bracket Below, or Standard Knockout */}
      {isDoubleElim && doubleElimPhase ? (
        <div className="flex flex-col gap-8 w-full max-w-full min-w-0">
          {/* Winners Bracket */}
          <div className="flex flex-col gap-2.5 w-full">
            <div className="flex items-center justify-between border-b border-border/40 pb-2.5">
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
              <Badge variant="outline" className="text-[11px] font-mono font-semibold text-muted-foreground border-border/60">
                {tBracket('matchesCount', {
                  count: doubleElimPhase.winnersColumns.reduce((acc, c) => acc + c.matches.length, 0),
                })}
              </Badge>
            </div>
            {renderColumnsStrip(doubleElimPhase.winnersColumns, winnersContainerRef, winnersLines, 'wb', false)}
          </div>

          {/* Losers Bracket (Drawn below the winners bracket) */}
          <div className="flex flex-col gap-2.5 w-full">
            <div className="flex items-center justify-between border-b border-border/40 pb-2.5">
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
              <Badge variant="outline" className="text-[11px] font-mono font-semibold text-muted-foreground border-border/60">
                {tBracket('matchesCount', {
                  count: doubleElimPhase.losersColumns.reduce((acc, c) => acc + c.matches.length, 0),
                })}
              </Badge>
            </div>
            {renderColumnsStrip(doubleElimPhase.losersColumns, losersContainerRef, losersLines, 'lb', false)}
          </div>

          {/* Grand Finals or Knockout Stage */}
          <div className="flex flex-col gap-2.5 w-full">
            <div className="flex items-center justify-between border-b border-border/40 pb-2.5">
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
              {champion && (
                <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-400 border border-amber-500/30 font-bold px-3 py-1 text-xs inline-flex items-center shrink-0">
                  <span className="line-clamp-2 inline-flex items-center gap-1">
                    <span>{tBracket('champion')}:</span>
                    <PlayerNameLink
                      name={champion.nickname}
                      fallbackId={champion.user_id || champion.id}
                      className="hover:underline hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
                    />
                  </span>
                </Badge>
              )}
            </div>
            {renderColumnsStrip(doubleElimPhase.finalsColumns, finalsContainerRef, finalsLines, 'gf', true)}
          </div>
        </div>
      ) : columns.length > 0 ? (
        /* Standard Single Elimination / Knockout Canvas */
        renderColumnsStrip(columns, defaultContainerRef, defaultLines, 'bracket', columns.length > 0)
      ) : null}

      {/* Match for 3rd Place - Displayed below the standard bracket */}
      {thirdPlaceMatch && (
        <div className="flex flex-col gap-3 pt-6 border-t border-border/40 w-full max-w-full">
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-amber-500 shrink-0" />
            <div>
              <h3 className="text-sm font-bold tracking-tight text-foreground">
                {tBracket('thirdPlaceMatch')}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                {tBracket('thirdPlaceMatchDesc')}
              </p>
            </div>
          </div>
          <div
            data-bracket-match={thirdPlaceMatch.id}
            className="w-full max-w-[280px] rounded-2xl bg-card/80"
          >
            <BracketMatchCard
              match={thirdPlaceMatch}
              playerMap={playerMap}
              boardMap={boardMap}
              activePhaseIndex={activePhaseIndex}
              t={tBracket}
              onSelect={handleOpenMatch}
              mode={mode}
            />
          </div>
        </div>
      )}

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
          onMatchUpdated={(updated) => {
            setSelectedMatch(updated);
            updateMatch(updated.id, () => updated);
          }}
        />
      )}
    </div>
  );
}
