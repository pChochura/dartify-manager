'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { 
  Trophy, 
  Target, 
  Swords, 
  Crown,
  ChevronRight
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Database } from '@/types/database';
import { ManageMatchModal } from '@/features/manage-match/ManageMatchModal';
import type { TournamentPhase } from '@/domain/tournament/phases';
import { getGroupStandings } from '@/domain/tournament/phase-engine';

type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];

interface TournamentBracketProps {
  tournamentId: string;
  tournamentStatus: string;
  legsToWin: number;
  gameMode: string;
  initialMatches: MatchRow[];
  phases: TournamentPhase[];
  players: PlayerRow[];
  boards: BoardRow[];
}

export function TournamentBracket({
  tournamentId,
  legsToWin,
  initialMatches,
  phases,
  players,
  boards,
}: TournamentBracketProps) {
  const tBracket = useTranslations('Tournament.bracket');
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [localMatches, setLocalMatches] = useState<MatchRow[]>(initialMatches);
  const [localBoards, setLocalBoards] = useState<BoardRow[]>(boards);

  // Selected match for ManageMatchModal
  const [selectedMatch, setSelectedMatch] = useState<MatchRow | null>(null);

  useEffect(() => {
    setLocalMatches(initialMatches);
  }, [initialMatches]);

  useEffect(() => {
    setLocalBoards(boards);
  }, [boards]);

  // Real-time listener for matches and boards
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`bracket_realtime_${tournamentId}_${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as MatchRow;
            setLocalMatches((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
          }
          startTransition(() => {
            router.refresh();
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'boards',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as BoardRow;
            setLocalBoards((prev) =>
              prev.map((b) => (b.id === updated.id ? updated : b))
            );
          } else if (payload.eventType === 'INSERT') {
            const inserted = payload.new as BoardRow;
            setLocalBoards((prev) => {
              if (prev.some((b) => b.id === inserted.id)) return prev;
              return [...prev, inserted].sort((a, b) => a.board_number - b.board_number);
            });
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id: string };
            setLocalBoards((prev) => prev.filter((b) => b.id !== oldRow.id));
          }
          startTransition(() => {
            router.refresh();
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId, router]);

  const playerMap = new Map(players.map((p) => [p.id, p]));
  const boardMap = new Map(localBoards.map((b) => [b.id, b]));

  const phaseIndexes = Array.from(new Set(localMatches.map((match) => match.phase_index ?? 0))).sort((a, b) => a - b);
  const activePhaseIndex = phaseIndexes[phaseIndexes.length - 1] ?? 0;
  const groupStandingsPhases = phaseIndexes.flatMap((phaseIndex) => {
    const phase = phases[phaseIndex];
    if (phase?.format !== 'groups' && phase?.format !== 'round_robin') return [];
    const phaseMatches = localMatches.filter((match) => (match.phase_index ?? 0) === phaseIndex);
    const groupCount = phase.format === 'round_robin' ? 1 : phase.groupCount;
    return [{
      phaseIndex,
      phase,
      groups: getGroupStandings(phaseMatches, players, groupCount),
      isComplete: phaseMatches.every((match) =>
        ['completed', 'walkover', 'bye', 'cancelled'].includes(match.status)
      ),
    }];
  });
  const columns = phaseIndexes.flatMap((phaseIndex) => {
    const phaseMatches = localMatches.filter((match) => (match.phase_index ?? 0) === phaseIndex);
    const rounds = Array.from(new Set(phaseMatches.map((match) => match.round))).sort((a, b) => a - b);
    return rounds.map((round) => ({
      phaseIndex,
      round,
      phase: phases[phaseIndex],
      matches: phaseMatches
        .filter((match) => match.round === round)
        .sort((a, b) => a.match_order - b.match_order),
    }));
  });

  const finalPhaseIndex = phaseIndexes[phaseIndexes.length - 1] ?? 0;
  const finalPhaseMatches = localMatches.filter((match) => (match.phase_index ?? 0) === finalPhaseIndex);
  const finalPhase = phases[finalPhaseIndex];
  const highestRound = Math.max(0, ...finalPhaseMatches.map((match) => match.round));
  const grandFinal = finalPhaseMatches.find((match) => match.round === highestRound - 1);
  const resetFinal = finalPhaseMatches.find((match) => match.round === highestRound && match.status === 'completed');
  const finalMatch = finalPhase?.format === 'double_elimination'
    ? resetFinal || grandFinal
    : finalPhaseMatches.find((match) => match.round === highestRound && match.match_order === 1);
  const championPlayer = finalMatch?.winner_id ? playerMap.get(finalMatch.winner_id) : null;

  const getRoundTitle = (round: number, total: number) => {
    if (round === total) return tBracket('final');
    if (round === total - 1) return tBracket('semifinals');
    if (round === total - 2) return tBracket('quarterfinals');
    if (round === 1) return tBracket('round1');
    return tBracket('round', { round });
  };

  const handleOpenSettle = (match: MatchRow) => {
    // Only allow settlement for matches where both players are determined
    if (
      !match.player1_id ||
      !match.player2_id ||
      match.status === 'bye' ||
      (match.phase_index ?? 0) < activePhaseIndex
    ) return;
    setSelectedMatch(match);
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

        {championPlayer && (
          <Badge className="bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold px-3 py-1 gap-1.5 text-xs">
            <Crown className="w-3.5 h-3.5" />
            <span>{tBracket('champion')}: {championPlayer.nickname}</span>
          </Badge>
        )}
      </div>

      {groupStandingsPhases.map(({ phaseIndex, phase, groups, isComplete }) => (
        <section key={`standings-${phaseIndex}`} className="rounded-2xl border border-border/60 bg-card/40 p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold">{tBracket('standings')}</h3>
            <p className="text-xs text-muted-foreground">{phase.name}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {groups.map((standings, groupIndex) => (
              <div key={groupIndex} className="overflow-hidden rounded-xl border border-border/50">
                <div className="border-b border-border/50 bg-muted/30 px-3 py-2 text-xs font-bold">
                  {tBracket('groupNumber', { number: groupIndex + 1 })}
                </div>
                <div className="divide-y divide-border/40">
                  {standings.map((standing, position) => (
                    <div key={standing.player.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-3 px-3 py-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-4 shrink-0 text-right font-mono text-muted-foreground">{position + 1}</span>
                        <span className="truncate font-medium">{standing.player.nickname}</span>
                        {position < phase.qualifiersPerGroup && (
                          <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-[9px]">
                            {tBracket(isComplete ? 'qualified' : 'qualifying')}
                          </Badge>
                        )}
                      </div>
                      <span className="text-muted-foreground" title={tBracket('played')}>
                        {standing.played}
                      </span>
                      <span className="font-semibold" title={tBracket('wins')}>
                        {standing.wins}
                      </span>
                      <span className="min-w-6 text-right font-mono text-muted-foreground" title={tBracket('legDifference')}>
                        {standing.legsFor - standing.legsAgainst > 0 ? '+' : ''}
                        {standing.legsFor - standing.legsAgainst}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Horizontal Scrollable Bracket Canvas */}
      <div className="overflow-x-auto pb-4 pt-2 stylized-scrollbar scroll-smooth">
        <div className="flex items-stretch gap-8 min-w-max">
          {columns.map(({ phaseIndex, round, phase, matches: roundMatches }) => {
            const phaseRounds = localMatches.filter((match) => (match.phase_index ?? 0) === phaseIndex);
            const roundsInPhase = Math.max(1, ...phaseRounds.map((match) => match.round));
            const phaseHighestRound = Math.max(0, ...phaseRounds.map((match) => match.round));
            const roundTitle = phase?.format === 'groups' || phase?.format === 'round_robin'
              ? tBracket('round', { round })
              : phase?.format === 'double_elimination' && round === phaseHighestRound - 1
              ? tBracket('final')
              : phase?.format === 'double_elimination' && round === phaseHighestRound
              ? tBracket('resetFinal')
              : getRoundTitle(round, roundsInPhase);
            return (
              <div key={`${phaseIndex}-${round}`} className="flex flex-col w-[260px] sm:w-[280px]">
                {/* Round Header */}
                <div className="mb-4 pb-2 border-b border-border/60 flex items-center justify-between">
                  <div className="flex min-w-0 flex-col">
                    {phase ? (
                      <span className="truncate text-[10px] font-bold uppercase tracking-wider text-primary">{phase.name}</span>
                    ) : null}
                    <span className="font-extrabold text-xs uppercase tracking-wider text-muted-foreground">{roundTitle}</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border-border/60">
                    {roundMatches.length}
                  </Badge>
                </div>

                {/* Match Cards Stack */}
                <div className="flex flex-col justify-around flex-1 gap-5">
                  {roundMatches.map((match) => {
                    const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
                    const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
                    const board = match.board_id ? boardMap.get(match.board_id) : null;

                    const isBye = match.status === 'bye';
                    const isCalling = match.status === 'calling';
                    const isInProgress = match.status === 'in_progress';
                    const isCompleted = match.status === 'completed' || match.status === 'walkover';
                    const isCancelled = match.status === 'cancelled';
                    const isPlayable = Boolean(p1 && p2 && !isBye && !isCancelled && (match.phase_index ?? 0) === activePhaseIndex);

                    const p1IsWinner = match.winner_id === match.player1_id && (isCompleted || isBye);
                    const p2IsWinner = match.winner_id === match.player2_id && isCompleted;

                    return (
                      <div
                        key={match.id}
                        onClick={() => isPlayable && handleOpenSettle(match)}
                        className={`rounded-2xl border transition-all duration-200 overflow-hidden relative ${
                          isPlayable ? 'cursor-pointer hover:border-primary/60 hover:shadow-md' : ''
                        } ${
                          isCalling
                            ? 'border-amber-500/60 bg-amber-500/[0.08] shadow-sm ring-1 ring-amber-500/30'
                            : isInProgress
                            ? 'border-emerald-500/50 bg-emerald-500/[0.04] shadow-sm'
                            : isCompleted
                            ? 'border-border/80 bg-card/60'
                            : isBye
                            ? 'border-border/40 bg-muted/20 opacity-80'
                            : isCancelled
                            ? 'border-border/40 bg-muted/10 opacity-60'
                            : 'border-border/60 bg-card/40'
                        }`}
                      >
                        {/* Top Match Tag / Board Indicator */}
                        <div className="px-3.5 py-1.5 border-b border-border/40 bg-muted/20 flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-muted-foreground">
                            {tBracket('match', { order: match.match_order })}
                          </span>
                          {match.group_number ? (
                            <span className="text-[10px] text-muted-foreground">
                              {tBracket('groupNumber', { number: match.group_number })}
                            </span>
                          ) : null}

                          <div className="flex items-center gap-1.5">
                            {board && (
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${
                                isCalling
                                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                              }`}>
                                <Target className="w-2.5 h-2.5" />
                                {tBracket('boardBadge', { number: board.board_number })}
                              </span>
                            )}

                            <span
                              className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md border ${
                                isCalling
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                                  : isInProgress
                                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                  : isCompleted
                                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                                  : isBye
                                  ? 'bg-muted text-muted-foreground border-border/40'
                                  : 'bg-muted/50 text-muted-foreground border-border/40'
                              }`}
                            >
                              {isCalling
                                ? 'Zapraszamy'
                                : isInProgress
                                ? tBracket('matchStatus.in_progress')
                                : isCompleted
                                ? tBracket('matchStatus.completed')
                                : isBye
                                ? tBracket('matchStatus.bye')
                                : isCancelled
                                ? tBracket('matchStatus.cancelled')
                                : tBracket('matchStatus.pending')}
                            </span>
                          </div>
                        </div>

                        {/* Players Block */}
                        <div className="p-3 flex flex-col gap-2">
                          {/* Player 1 Row */}
                          <div
                            className={`flex items-center justify-between p-2 rounded-xl text-xs transition-colors ${
                              p1IsWinner
                                ? 'bg-primary/10 border border-primary/20 font-bold'
                                : 'bg-muted/30 border border-border/30'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {p1?.seed_number && (
                                <span className="text-[10px] font-mono text-muted-foreground">
                                  #{p1.seed_number}
                                </span>
                              )}
                              <span className="truncate">
                                {p1 ? p1.nickname : tBracket('tbd')}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 font-mono shrink-0">
                              {isCompleted && (
                                <span className="font-bold">{match.player1_legs_won}</span>
                              )}
                              {p1IsWinner && (
                                <Trophy className="w-3.5 h-3.5 text-primary shrink-0" />
                              )}
                            </div>
                          </div>

                          {/* Player 2 Row */}
                          <div
                            className={`flex items-center justify-between p-2 rounded-xl text-xs transition-colors ${
                              p2IsWinner
                                ? 'bg-primary/10 border border-primary/20 font-bold'
                                : 'bg-muted/30 border border-border/30'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {p2?.seed_number && (
                                <span className="text-[10px] font-mono text-muted-foreground">
                                  #{p2.seed_number}
                                </span>
                              )}
                              <span
                                className={`truncate ${
                                  isBye ? 'italic text-muted-foreground' : ''
                                }`}
                              >
                                {isBye
                                  ? tBracket('bye')
                                  : p2
                                  ? p2.nickname
                                  : tBracket('tbd')}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 font-mono shrink-0">
                              {isCompleted && !isBye && (
                                <span className="font-bold">{match.player2_legs_won}</span>
                              )}
                              {p2IsWinner && (
                                <Trophy className="w-3.5 h-3.5 text-primary shrink-0" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Interactive Settle Hint on Hover */}
                        {isPlayable && (
                          <div className="px-3 py-1 bg-muted/10 border-t border-border/20 text-[10px] text-muted-foreground/80 flex items-center justify-between">
                            <span>{tBracket('manageMatch')}</span>
                            <ChevronRight className="w-3 h-3" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Champion Podium Column */}
          {championPlayer && (
            <div className="flex flex-col w-[220px] justify-center items-center">
              <div className="p-6 rounded-3xl border-2 border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent flex flex-col items-center text-center gap-3 shadow-lg shadow-amber-500/5">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                  <Crown className="w-8 h-8" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-amber-400">
                    {tBracket('champion')}
                  </span>
                  <span className="text-lg font-black tracking-tight">
                    {championPlayer.nickname}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Manage Match Modal */}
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
    </div>
  );
}
