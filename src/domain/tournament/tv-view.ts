import type { Database } from '@/types/database';
import type { TournamentPhase } from './phases';

type MatchRow = Database['public']['Tables']['matches']['Row'];
type BoardRow = Database['public']['Tables']['boards']['Row'];

const FINISHED_STATUSES = ['completed', 'walkover', 'bye', 'cancelled'];
const phaseOf = (match: MatchRow) => match.phase_index ?? 0;

export interface BracketRound {
  phaseIndex: number;
  round: number;
  phase: TournamentPhase | undefined;
  matches: MatchRow[];
}

export interface TvBoardView {
  finalPhaseIndex: number;
  finalMatch: MatchRow | undefined;
  rounds: BracketRound[];
  visibleRounds: BracketRound[];
  maxMatchesInRound: number;
  queuedMatches: MatchRow[];
  activeBoardsCount: number;
}

export function getFinalMatch(matches: MatchRow[], phases: TournamentPhase[]) {
  const finalPhaseIndex = Math.max(0, ...matches.map(phaseOf));
  const finalPhaseMatches = matches.filter((match) => phaseOf(match) === finalPhaseIndex);
  const maxRound = Math.max(1, ...finalPhaseMatches.map((match) => match.round));

  if (phases[finalPhaseIndex]?.format === 'double_elimination') {
    const resetMatch = finalPhaseMatches.find((m) => m.round === maxRound && m.status === 'completed');
    return resetMatch || finalPhaseMatches.find((m) => m.round === maxRound - 1);
  }
  return finalPhaseMatches.find((m) => m.round === maxRound && m.match_order === 1);
}

export function groupMatchesByRound(matches: MatchRow[], phases: TournamentPhase[]): BracketRound[] {
  const phaseIndexes = Array.from(new Set(matches.map(phaseOf))).sort((a, b) => a - b);
  return phaseIndexes.flatMap((phaseIndex) => {
    const phaseMatches = matches.filter((match) => phaseOf(match) === phaseIndex);
    const roundNumbers = Array.from(new Set(phaseMatches.map((match) => match.round))).sort((a, b) => a - b);
    return roundNumbers.map((round) => ({
      phaseIndex,
      round,
      phase: phases[phaseIndex],
      matches: phaseMatches.filter((match) => match.round === round).sort((a, b) => a.match_order - b.match_order),
    }));
  });
}

/** Everything the TV scoreboard needs to render, derived from the live rows. */
export function deriveTvBoardView(matches: MatchRow[], boards: BoardRow[], phases: TournamentPhase[]): TvBoardView {
  const rounds = groupMatchesByRound(matches, phases);
  const firstUpcoming = rounds.findIndex(({ matches: roundMatches }) =>
    roundMatches.some((match) => !FINISHED_STATUSES.includes(match.status))
  );
  const visibleRounds = firstUpcoming === -1 ? [] : rounds.slice(firstUpcoming);

  return {
    finalPhaseIndex: Math.max(0, ...matches.map(phaseOf)),
    finalMatch: getFinalMatch(matches, phases),
    rounds,
    visibleRounds,
    maxMatchesInRound: Math.max(...visibleRounds.map((round) => round.matches.length), 1),
    queuedMatches: matches.filter(
      (m) => m.status === 'pending' && m.player1_id !== null && m.player2_id !== null && !m.board_id
    ),
    activeBoardsCount: boards.filter(
      (b) =>
        (b.status === 'active' || b.status === 'calling') &&
        matches.some((m) => m.board_id === b.id && (m.status === 'in_progress' || m.status === 'calling'))
    ).length,
  };
}

export type RoundTitleKey = 'round' | 'final' | 'resetFinal' | 'semifinals' | 'quarterfinals' | 'round1';

/** Picks the label for a round, counting back from the last round of its phase. */
export function getRoundTitleKey(
  format: TournamentPhase['format'] | undefined,
  round: number,
  totalRounds: number
): RoundTitleKey {
  if (format === 'groups' || format === 'round_robin') return 'round';
  if (format === 'double_elimination' && round === totalRounds - 1) return 'final';
  if (format === 'double_elimination' && round === totalRounds) return 'resetFinal';
  if (round === totalRounds) return 'final';
  if (round === totalRounds - 1) return 'semifinals';
  if (round === totalRounds - 2) return 'quarterfinals';
  if (round === 1) return 'round1';
  return 'round';
}

export function countRounds(matches: MatchRow[], phaseIndex: number): number {
  return Math.max(1, ...matches.filter((match) => phaseOf(match) === phaseIndex).map((match) => match.round));
}
