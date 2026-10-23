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
export const isGroupFormat = (phase: TournamentPhase | undefined) =>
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
  const finalPhase = phases[finalPhaseIndex];
  if (isGroupFormat(finalPhase)) return null;

  const finalPhaseMatches = matches.filter((m) => phaseOf(m) === finalPhaseIndex);
  const highestRound = Math.max(0, ...finalPhaseMatches.map((m) => m.round));
  const grandFinal = finalPhaseMatches.find((m) => m.round === highestRound - 1);
  const resetFinal = finalPhaseMatches.find((m) => m.round === highestRound && m.status === 'completed');
  const finalMatch =
    finalPhase?.format === 'double_elimination'
      ? resetFinal || grandFinal
      : finalPhaseMatches.find((m) => m.round === highestRound && m.match_order === 1);
  return finalMatch?.winner_id ?? null;
}

export function projectSecondStageColumns(
  standings: GroupStandingsSection[],
  phases: TournamentPhase[],
  activePhaseIndex: number,
  tournamentId: string
): BracketColumn[] {
  const nextPhaseIndex = activePhaseIndex + 1;
  const nextPhase = phases[nextPhaseIndex];
  if (!nextPhase || isGroupFormat(nextPhase)) return [];

  const groupSection = standings.find((s) => s.phaseIndex === activePhaseIndex);
  const currentPhase = phases[activePhaseIndex];
  if (!groupSection && (!currentPhase || !isGroupFormat(currentPhase))) return [];

  const groups = groupSection ? groupSection.groups : [];
  const groupCount = currentPhase
    ? currentPhase.format === 'round_robin'
      ? 1
      : currentPhase.groupCount
    : Math.max(1, groups.length);
  const qualifiersPerGroup = groupSection?.phase.qualifiersPerGroup || currentPhase?.qualifiersPerGroup || 2;

  const getGroupPlayer = (group: GroupStanding[] | undefined, rankIndex: number): PlayerRow | null => {
    if (!group || group.length === 0) return null;
    const hasStarted = group.some((s) => s.played > 0);
    if (!hasStarted) return null;
    return group[rankIndex]?.player || null;
  };

  type Pairing = [PlayerRow | null, PlayerRow | null];
  const pairings: Pairing[] = [];

  if (groupCount === 1) {
    const singleGroup = groups[0] || [];
    const count = Math.max(2, qualifiersPerGroup);
    for (let i = 0; i < Math.floor(count / 2); i++) {
      pairings.push([getGroupPlayer(singleGroup, i), getGroupPlayer(singleGroup, count - 1 - i)]);
    }
  } else if (groupCount >= 2) {
    for (let g = 0; g < groupCount; g += 2) {
      const g1 = groups[g] || [];
      const g2 = groups[g + 1] || [];
      const pairsCount = Math.max(1, Math.floor(qualifiersPerGroup / 2));
      for (let q = 0; q < pairsCount; q++) {
        pairings.push([getGroupPlayer(g1, q), getGroupPlayer(g2, qualifiersPerGroup - 1 - q)]);
        if (g + 1 < groupCount) {
          pairings.push([getGroupPlayer(g2, q), getGroupPlayer(g1, qualifiersPerGroup - 1 - q)]);
        }
      }
    }
  }

  if (pairings.length === 0) return [];

  const round1MatchCount = pairings.length;
  const totalRounds = Math.max(1, Math.ceil(Math.log2(round1MatchCount * 2)));

  const columns: BracketColumn[] = [];
  const dummyTournamentId = tournamentId || 'projected';

  // Round 1
  const round1Matches: MatchRow[] = pairings.map(([p1, p2], idx) => ({
    id: `projected-${nextPhaseIndex}-1-${idx + 1}`,
    tournament_id: dummyTournamentId,
    phase_index: nextPhaseIndex,
    group_number: null,
    round: 1,
    match_order: idx + 1,
    player1_id: p1?.id || null,
    player2_id: p2?.id || null,
    player1_legs_won: 0,
    player2_legs_won: 0,
    current_leg: 1,
    current_turn_player_id: p1?.id || null,
    board_id: null,
    referee_id: null,
    status: 'pending',
    winner_id: null,
    game_mode: nextPhase.gameMode || '501',
    legs_to_win: nextPhase.legsToWin || 3,
    player1_score: 501,
    player2_score: 501,
    next_match_id: null,
    next_match_slot: null,
    next_loser_match_id: null,
    next_loser_match_slot: null,
    starter_player_id: null,
    max_turns_per_leg: null,
    started_at: null,
    ended_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));

  columns.push({
    phaseIndex: nextPhaseIndex,
    round: 1,
    phase: nextPhase,
    title: knockoutRoundTitle(1, totalRounds),
    matches: round1Matches,
  });

  // Subsequent rounds
  let prevCount = round1MatchCount;
  for (let r = 2; r <= totalRounds; r++) {
    const roundMatchCount = Math.max(1, Math.floor(prevCount / 2));
    const roundMatches: MatchRow[] = Array.from({ length: roundMatchCount }, (_, idx) => ({
      id: `projected-${nextPhaseIndex}-${r}-${idx + 1}`,
      tournament_id: dummyTournamentId,
      phase_index: nextPhaseIndex,
      group_number: null,
      round: r,
      match_order: idx + 1,
      player1_id: null,
      player2_id: null,
      player1_legs_won: 0,
      player2_legs_won: 0,
      current_leg: 1,
      current_turn_player_id: null,
      board_id: null,
      referee_id: null,
      status: 'pending',
      winner_id: null,
      game_mode: nextPhase.gameMode || '501',
      legs_to_win: nextPhase.legsToWin || 3,
      player1_score: 501,
      player2_score: 501,
      next_match_id: null,
      next_match_slot: null,
      next_loser_match_id: null,
      next_loser_match_slot: null,
      starter_player_id: null,
      max_turns_per_leg: null,
      started_at: null,
      ended_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    columns.push({
      phaseIndex: nextPhaseIndex,
      round: r,
      phase: nextPhase,
      title: knockoutRoundTitle(r, totalRounds),
      matches: roundMatches,
    });
    prevCount = roundMatchCount;
  }

  return columns;
}

/** Derives everything the bracket screen displays (standings, round columns, champion) from raw matches. */
export function buildBracketView(matches: MatchRow[], players: PlayerRow[], phases: TournamentPhase[]): BracketView {
  const phaseIndexes =
    matches.length > 0
      ? Array.from(new Set(matches.map(phaseOf))).sort((a, b) => a - b)
      : phases.length > 0
      ? [0]
      : [];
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

  const rawColumns = phaseIndexes.flatMap((phaseIndex): BracketColumn[] => {
    const phase = phases[phaseIndex];
    // Exclude group stages from bracket columns — their results are rendered via the crosstable matrix
    if (isGroupFormat(phase)) return [];
    const phaseMatches = matches.filter((m) => phaseOf(m) === phaseIndex);
    const rounds = Array.from(new Set(phaseMatches.map((m) => m.round))).sort((a, b) => a - b);
    return rounds.map((round) => ({
      phaseIndex,
      round,
      phase,
      title: resolveRoundTitle(phase, round, phaseMatches),
      matches: phaseMatches.filter((m) => m.round === round).sort((a, b) => a.match_order - b.match_order),
    }));
  });

  const columns =
    rawColumns.length > 0
      ? rawColumns
      : projectSecondStageColumns(standings, phases, activePhaseIndex, matches[0]?.tournament_id || '');

  return { activePhaseIndex, standings, columns, championId: findChampionId(phases, activePhaseIndex, matches) };
}
