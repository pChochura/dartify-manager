import type { TournamentPhase } from './phases';
import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';
import { buildBracketView, isGroupFormat, type DoubleEliminationBracket, type RoundTitle } from './bracket-view';

const FINISHED_STATUSES = ['completed', 'walkover', 'bye', 'cancelled'];
const phaseOf = (match: MatchRow) => match.phase_index ?? 0;

export interface BracketRound {
  phaseIndex: number;
  round: number;
  phase: TournamentPhase | undefined;
  matches: MatchRow[];
  title?: RoundTitle;
}

export interface TvBoardView {
  finalPhaseIndex: number;
  finalMatch: MatchRow | undefined;
  rounds: BracketRound[];
  visibleRounds: BracketRound[];
  maxMatchesInRound: number;
  queuedMatches: MatchRow[];
  activeBoardsCount: number;
  doubleElimination?: DoubleEliminationBracket[];
  thirdPlaceMatch?: MatchRow | null;
}

export function getFinalMatch(matches: MatchRow[], phases: TournamentPhase[]) {
  if (matches.length === 0) return undefined;
  const phaseIndexes = Array.from(new Set(matches.map(phaseOf))).sort((a, b) => a - b);
  const finalPhaseIndex = phaseIndexes[phaseIndexes.length - 1] ?? 0;
  const phase = phases[finalPhaseIndex];

  // A group format does not produce a bracket final match
  if (isGroupFormat(phase)) return undefined;

  const finalPhaseMatches = matches.filter((match) => phaseOf(match) === finalPhaseIndex);
  if (finalPhaseMatches.length === 0) return undefined;
  const maxRound = Math.max(1, ...finalPhaseMatches.map((match) => match.round));

  if (phase?.format === 'double_elimination') {
    const hasResetFinal =
      phase.singleEliminationCutoff === false ||
      finalPhaseMatches.some((m) => Boolean(m.next_match_id && m.next_match_id === m.next_loser_match_id)) ||
      (finalPhaseMatches.filter((m) => m.round === maxRound).length === 1 &&
       finalPhaseMatches.filter((m) => m.round === maxRound - 1).length === 1);

    if (hasResetFinal) {
      const resetMatch = finalPhaseMatches.find(
        (m) => m.round === maxRound && (m.status === 'completed' || m.status === 'walkover')
      );
      return resetMatch || finalPhaseMatches.find((m) => m.round === maxRound - 1);
    }
  }
  return finalPhaseMatches.find((m) => m.round === maxRound && m.match_order === 1);
}

export function groupMatchesByRound(
  matches: MatchRow[],
  phases: TournamentPhase[],
  players: PlayerRow[] = [],
  options?: { maxPlayers?: number | null; tournamentId?: string }
): BracketRound[] {
  const bracketView = buildBracketView(matches, players, phases, options);
  return bracketView.columns.map((col) => ({
    phaseIndex: col.phaseIndex,
    round: col.round,
    phase: col.phase,
    matches: col.matches,
    title: col.title,
  }));
}

/** Everything the TV scoreboard needs to render, derived from the live rows. */
export function deriveTvBoardView(
  matches: MatchRow[],
  boards: BoardRow[],
  phases: TournamentPhase[],
  players: PlayerRow[] = [],
  options?: { maxPlayers?: number | null; tournamentId?: string }
): TvBoardView {
  const bracketView = buildBracketView(matches, players, phases, options);
  const rounds = bracketView.columns.map((col) => ({
    phaseIndex: col.phaseIndex,
    round: col.round,
    phase: col.phase,
    matches: col.matches,
    title: col.title,
  }));
  const firstUpcoming = rounds.findIndex(({ matches: roundMatches }) =>
    roundMatches.some((match) => !FINISHED_STATUSES.includes(match.status))
  );
  const visibleRounds = firstUpcoming === -1 ? [] : rounds.slice(firstUpcoming);

  return {
    finalPhaseIndex: bracketView.activePhaseIndex ?? Math.max(0, ...matches.map(phaseOf)),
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
    doubleElimination: bracketView.doubleElimination,
    thirdPlaceMatch: bracketView.thirdPlaceMatch,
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
