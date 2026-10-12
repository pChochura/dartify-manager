import type { MatchRow, PlayerRow } from '@/types/rows';
import { getGroupStandings, type GroupStanding } from './phase-engine';
import type { TournamentPhase } from './phases';

const SETTLED_STATUSES = ['completed', 'walkover', 'bye', 'cancelled'];

export type RoundTitle =
  | { kind: 'round'; round: number }
  | { kind: 'final' }
  | { kind: 'resetFinal' }
  | { kind: 'semifinals' }
  | { kind: 'quarterfinals' }
  | { kind: 'round1' };

export interface GroupStandingsSection {
  phaseIndex: number;
  phase: TournamentPhase;
  groups: GroupStanding[][];
  isComplete: boolean;
}

export interface BracketColumn {
  phaseIndex: number;
  round: number;
  phase: TournamentPhase | undefined;
  matches: MatchRow[];
  title: RoundTitle;
}

export interface BracketView {
  activePhaseIndex: number;
  standings: GroupStandingsSection[];
  columns: BracketColumn[];
  championId: string | null;
}

const phaseOf = (match: MatchRow) => match.phase_index ?? 0;
const isGroupFormat = (phase: TournamentPhase | undefined) =>
  phase?.format === 'groups' || phase?.format === 'round_robin';

function knockoutRoundTitle(round: number, total: number): RoundTitle {
  if (round === total) return { kind: 'final' };
  if (round === total - 1) return { kind: 'semifinals' };
  if (round === total - 2) return { kind: 'quarterfinals' };
  if (round === 1) return { kind: 'round1' };
  return { kind: 'round', round };
}

function resolveRoundTitle(phase: TournamentPhase | undefined, round: number, phaseMatches: MatchRow[]): RoundTitle {
  const highestRound = Math.max(0, ...phaseMatches.map((m) => m.round));
  if (isGroupFormat(phase)) return { kind: 'round', round };
  if (phase?.format === 'double_elimination' && round === highestRound - 1) return { kind: 'final' };
  if (phase?.format === 'double_elimination' && round === highestRound) return { kind: 'resetFinal' };
  return knockoutRoundTitle(round, Math.max(1, highestRound));
}

function findChampionId(phases: TournamentPhase[], finalPhaseIndex: number, matches: MatchRow[]): string | null {
  const finalPhaseMatches = matches.filter((m) => phaseOf(m) === finalPhaseIndex);
  const highestRound = Math.max(0, ...finalPhaseMatches.map((m) => m.round));
  const grandFinal = finalPhaseMatches.find((m) => m.round === highestRound - 1);
  const resetFinal = finalPhaseMatches.find((m) => m.round === highestRound && m.status === 'completed');
  const finalMatch =
    phases[finalPhaseIndex]?.format === 'double_elimination'
      ? resetFinal || grandFinal
      : finalPhaseMatches.find((m) => m.round === highestRound && m.match_order === 1);
  return finalMatch?.winner_id ?? null;
}

/** Derives everything the bracket screen displays (standings, round columns, champion) from raw matches. */
export function buildBracketView(matches: MatchRow[], players: PlayerRow[], phases: TournamentPhase[]): BracketView {
  const phaseIndexes = Array.from(new Set(matches.map(phaseOf))).sort((a, b) => a - b);
  const activePhaseIndex = phaseIndexes[phaseIndexes.length - 1] ?? 0;

  const standings = phaseIndexes.flatMap((phaseIndex): GroupStandingsSection[] => {
    const phase = phases[phaseIndex];
    if (!phase || !isGroupFormat(phase)) return [];
    const phaseMatches = matches.filter((m) => phaseOf(m) === phaseIndex);
    const groupCount = phase.format === 'round_robin' ? 1 : phase.groupCount;
    return [
      {
        phaseIndex,
        phase,
        groups: getGroupStandings(phaseMatches, players, groupCount),
        isComplete: phaseMatches.every((m) => SETTLED_STATUSES.includes(m.status)),
      },
    ];
  });

  const columns = phaseIndexes.flatMap((phaseIndex): BracketColumn[] => {
    const phaseMatches = matches.filter((m) => phaseOf(m) === phaseIndex);
    const phase = phases[phaseIndex];
    const rounds = Array.from(new Set(phaseMatches.map((m) => m.round))).sort((a, b) => a - b);
    return rounds.map((round) => ({
      phaseIndex,
      round,
      phase,
      title: resolveRoundTitle(phase, round, phaseMatches),
      matches: phaseMatches.filter((m) => m.round === round).sort((a, b) => a.match_order - b.match_order),
    }));
  });

  return { activePhaseIndex, standings, columns, championId: findChampionId(phases, activePhaseIndex, matches) };
}
