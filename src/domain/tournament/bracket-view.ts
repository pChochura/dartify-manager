import type { MatchRow, PlayerRow } from '@/types/rows';
import { calculateBracketDimensions, getBracketSeedOrder } from './bracket-utils';
import { getGroupStandings, rankWildcardCandidates, type GroupStanding } from './phase-engine';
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
  tournamentId: string,
  matches?: MatchRow[]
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
  const extraQualifier = Boolean(groupSection?.phase.extraQualifierForLargerGroups ?? currentPhase?.extraQualifierForLargerGroups);
  const wildcardCount = Math.max(0, (groupSection?.phase.wildcardCount ?? currentPhase?.wildcardCount) || 0);

  // 1. Calculate how many players are expected to advance to the knockout stage (accounting for wildcards)
  const minGroupSize = groups.length > 0 ? Math.min(...groups.map((g) => g.length)) : 0;
  let totalDirectQualifiers = 0;
  for (let g = 0; g < groupCount; g++) {
    const groupLen = groups[g]?.length ?? 0;
    const isLarger = extraQualifier && minGroupSize > 0 && groupLen > minGroupSize;
    const qCount = isLarger ? qualifiersPerGroup + 1 : qualifiersPerGroup;
    totalDirectQualifiers += Math.min(groupLen || qualifiersPerGroup, qCount);
  }
  if (totalDirectQualifiers === 0) {
    totalDirectQualifiers = groupCount * qualifiersPerGroup;
  }
  const totalAdvancing = Math.max(2, totalDirectQualifiers + wildcardCount);

  // 2. Bracket dimensions: proper power-of-2 grid size
  const { bracketSize, totalRounds } = calculateBracketDimensions(totalAdvancing);

  // 3. Resolve live contenders if group matches have started
  const hasStarted = groups.some((g) => g.some((s) => s.played > 0));
  const orderedQualifiers: PlayerRow[] = [];
  if (hasStarted) {
    // Collect direct qualifiers rank-by-rank across groups so group winners receive top seeds (1..G),
    // runners-up receive middle seeds, and wildcards receive remaining seeds.
    const maxQ = Math.max(
      qualifiersPerGroup,
      ...groups.map((g) => {
        const isLarger = extraQualifier && minGroupSize > 0 && g.length > minGroupSize;
        return isLarger ? qualifiersPerGroup + 1 : qualifiersPerGroup;
      })
    );

    for (let q = 0; q < maxQ; q++) {
      for (const group of groups) {
        const isLarger = extraQualifier && minGroupSize > 0 && group.length > minGroupSize;
        const qCount = isLarger ? qualifiersPerGroup + 1 : qualifiersPerGroup;
        if (q < qCount && group[q]) {
          orderedQualifiers.push(group[q].player);
        }
      }
    }

    if (wildcardCount > 0) {
      const candidates = rankWildcardCandidates(groups, qualifiersPerGroup, extraQualifier, matches);
      const topWildcards = candidates.slice(0, wildcardCount);
      for (const wc of topWildcards) {
        if (!orderedQualifiers.some((q) => q.id === wc.player.id)) {
          orderedQualifiers.push(wc.player);
        }
      }
    }
  }

  // 4. Build projected matches round by round with proper tree linkage
  const dummyTournamentId = tournamentId || 'projected';
  const byRound: MatchRow[][] = [];

  for (let r = 1; r <= totalRounds; r++) {
    const roundMatchCount = bracketSize / Math.pow(2, r);
    byRound[r] = Array.from({ length: roundMatchCount }, (_, idx) => ({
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
  }

  // Link rounds together: match idx in round r feeds into round r+1, match floor(idx/2)
  for (let r = 1; r < totalRounds; r++) {
    byRound[r].forEach((match, idx) => {
      const nextMatch = byRound[r + 1][Math.floor(idx / 2)];
      if (nextMatch) {
        match.next_match_id = nextMatch.id;
        match.next_match_slot = (idx % 2 === 0 ? 1 : 2) as 1 | 2;
      }
    });
  }

  // Seed Round 1 matches using standard bracket seed order
  const seeds = getBracketSeedOrder(bracketSize);
  byRound[1].forEach((match, idx) => {
    const seed1 = seeds[2 * idx];
    const seed2 = seeds[2 * idx + 1];

    const isSlot1Bye = seed1 > totalAdvancing;
    const isSlot2Bye = seed2 > totalAdvancing;

    const p1 = hasStarted && !isSlot1Bye && seed1 <= orderedQualifiers.length
      ? orderedQualifiers[seed1 - 1]
      : null;
    const p2 = hasStarted && !isSlot2Bye && seed2 <= orderedQualifiers.length
      ? orderedQualifiers[seed2 - 1]
      : null;

    match.player1_id = p1?.id || null;
    match.player2_id = p2?.id || null;
    match.current_turn_player_id = p1?.id || p2?.id || null;

    if (isSlot1Bye || isSlot2Bye) {
      match.status = 'bye';
      const byePlayer = isSlot1Bye ? p2 : p1;
      if (byePlayer) {
        match.winner_id = byePlayer.id;
        const parentMatch = byRound[2]?.find((m) => m.id === match.next_match_id);
        if (parentMatch) {
          if (match.next_match_slot === 1) parentMatch.player1_id = byePlayer.id;
          else parentMatch.player2_id = byePlayer.id;
          parentMatch.current_turn_player_id = parentMatch.player1_id || parentMatch.player2_id;
        }
      }
    }
  });

  // Construct BracketColumn array
  const columns: BracketColumn[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    columns.push({
      phaseIndex: nextPhaseIndex,
      round: r,
      phase: nextPhase,
      title: knockoutRoundTitle(r, totalRounds),
      matches: byRound[r],
    });
  }

  return columns;
}

export interface BuildBracketViewOptions {
  maxPlayers?: number | null;
  tournamentId?: string;
}

export function projectSinglePhaseColumns(
  players: PlayerRow[],
  phase: TournamentPhase,
  tournamentId: string,
  maxPlayers?: number | null
): BracketColumn[] {
  if (isGroupFormat(phase)) return [];

  const targetCapacity = Math.max(2, maxPlayers || (players.length >= 2 ? players.length : 8));
  const dimensions = calculateBracketDimensions(targetCapacity);
  const { bracketSize, totalRounds } = dimensions;

  const dummyTournamentId = tournamentId || 'projected';
  const byRound: MatchRow[][] = [];

  for (let r = 1; r <= totalRounds; r++) {
    const roundMatchCount = bracketSize / Math.pow(2, r);
    byRound[r] = Array.from({ length: roundMatchCount }, (_, idx) => ({
      id: `projected-0-${r}-${idx + 1}`,
      tournament_id: dummyTournamentId,
      phase_index: 0,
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
      game_mode: phase.gameMode || '501',
      legs_to_win: phase.legsToWin || 2,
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
  }

  // Link rounds together: match idx in round r feeds into round r+1, match floor(idx/2)
  for (let r = 1; r < totalRounds; r++) {
    byRound[r].forEach((match, idx) => {
      const nextMatch = byRound[r + 1][Math.floor(idx / 2)];
      if (nextMatch) {
        match.next_match_id = nextMatch.id;
        match.next_match_slot = (idx % 2 === 0 ? 1 : 2) as 1 | 2;
      }
    });
  }

  // Seed Round 1 matches using standard bracket seed order
  const seeds = getBracketSeedOrder(bracketSize);
  byRound[1].forEach((match, idx) => {
    const seed1 = seeds[2 * idx];
    const seed2 = seeds[2 * idx + 1];

    const p1 = seed1 <= players.length ? players[seed1 - 1] : null;
    const p2 = seed2 <= players.length ? players[seed2 - 1] : null;

    match.player1_id = p1?.id || null;
    match.player2_id = p2?.id || null;
    match.current_turn_player_id = p1?.id || p2?.id || null;
    (match as unknown as { seed1: number; seed2: number }).seed1 = seed1;
    (match as unknown as { seed1: number; seed2: number }).seed2 = seed2;
  });

  const columns: BracketColumn[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    columns.push({
      phaseIndex: 0,
      round: r,
      phase,
      title: knockoutRoundTitle(r, totalRounds),
      matches: byRound[r],
    });
  }

  return columns;
}

/** Derives everything the bracket screen displays (standings, round columns, champion) from raw matches. */
export function buildBracketView(
  matches: MatchRow[],
  players: PlayerRow[],
  phases: TournamentPhase[],
  options?: BuildBracketViewOptions
): BracketView {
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
        isComplete: phaseMatches.length > 0 && phaseMatches.every((m) => SETTLED_STATUSES.includes(m.status)),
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

  let columns: BracketColumn[];
  if (rawColumns.length > 0) {
    columns = rawColumns;
  } else if (phases.length > 1) {
    columns = projectSecondStageColumns(
      standings,
      phases,
      activePhaseIndex,
      options?.tournamentId || matches[0]?.tournament_id || '',
      matches
    );
  } else if (phases.length === 1 && !isGroupFormat(phases[0])) {
    columns = projectSinglePhaseColumns(
      players,
      phases[0],
      options?.tournamentId || matches[0]?.tournament_id || '',
      options?.maxPlayers
    );
  } else {
    columns = [];
  }

  return { activePhaseIndex, standings, columns, championId: findChampionId(phases, activePhaseIndex, matches) };
}
