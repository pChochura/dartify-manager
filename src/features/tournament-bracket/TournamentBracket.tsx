'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Swords, Crown } from 'lucide-react';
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
}: TournamentBracketProps) {
  const tBracket = useTranslations('Tournament.bracket') as unknown as Translator;

  const { boards: localBoards, matches: localMatches } = useLiveBoardsAndMatches(tournamentId, boards, initialMatches);
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);
  const [matchForThrows, setMatchForThrows] = useState<MatchRow | null>(null);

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

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <Swords className="w-4 h-4" />
          </div>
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
      <div className="overflow-x-auto pb-4 pt-2 stylized-scrollbar scroll-smooth">
        <div className="flex items-stretch gap-8 min-w-max">
          {columns.map(({ phaseIndex, round, phase, matches: roundMatches, title }) => (
            <div key={`${phaseIndex}-${round}`} className="flex flex-col w-[260px] sm:w-[280px]">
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
                  <BracketMatchCard
                    key={match.id}
                    match={match}
                    playerMap={playerMap}
                    boardMap={boardMap}
                    activePhaseIndex={activePhaseIndex}
                    t={tBracket}
                    onSelect={handleOpenMatch}
                    mode={mode}
                  />
                ))}
              </div>
            </div>
          ))}

          {/* Champion Podium Column */}
          {champion && (
            <div className="flex flex-col w-[220px] justify-center items-center">
              <div className="p-6 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent flex flex-col items-center text-center gap-3 shadow-lg shadow-amber-500/5">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <Crown className="w-8 h-8" />
                </div>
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
          )}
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
