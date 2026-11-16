import type { MatchRow, PlayerRow } from '@/types/rows';
import { calculateBracketDimensions, getBracketSeedOrder } from './bracket-utils';
import { getGroupStandings, rankWildcardCandidates, type GroupStanding } from './phase-engine';
import { buildGroupDraft } from './seeding';
import { orderPlayersBySeed } from './phase-progression';
import type { TournamentPhase } from './phases';

const SETTLED_STATUSES = ['completed', 'walkover', 'bye', 'cancelled'];

export type RoundTitle =
  | { kind: 'round'; round: number }
  | { kind: 'final' }
  | { kind: 'resetFinal' }
  | { kind: 'semifinals' }
  | { kind: 'quarterfinals' }
  | { kind: 'round1' }
  | { kind: 'winnersFinal' }
  | { kind: 'losersFinal' }
  | { kind: 'grandFinal' };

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

export interface DoubleEliminationBracket {
  phaseIndex: number;
  phase: TournamentPhase;
  winnersColumns: BracketColumn[];
  losersColumns: BracketColumn[];
  finalsColumns: BracketColumn[];
}

export interface BracketView {
  activePhaseIndex: number;
  standings: GroupStandingsSection[];
  columns: BracketColumn[];
  doubleElimination?: DoubleEliminationBracket[];
  championId: string | null;
  thirdPlaceMatch?: MatchRow | null;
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
  if (finalPhaseMatches.length === 0) return null;
  const highestRound = Math.max(0, ...finalPhaseMatches.map((m) => m.round));

  if (finalPhase?.format === 'double_elimination') {
    const hasResetFinal =
      finalPhase.singleEliminationCutoff === false ||
      finalPhaseMatches.some((m) => Boolean(m.next_match_id && m.next_match_id === m.next_loser_match_id)) ||
      (finalPhaseMatches.filter((m) => m.round === highestRound).length === 1 &&
       finalPhaseMatches.filter((m) => m.round === highestRound - 1).length === 1);
    if (hasResetFinal) {
      const resetFinal = finalPhaseMatches.find((m) => m.round === highestRound);
      const grandFinal = finalPhaseMatches.find((m) => m.round === highestRound - 1);

      // If a repeated final is scheduled/active (not cancelled), tournament champion is NOT decided until it finishes!
      if (resetFinal && resetFinal.status !== 'cancelled') {
        if (resetFinal.status === 'completed' || resetFinal.status === 'walkover') {
          return resetFinal.winner_id ?? null;
        }
        return null;
      }

      return grandFinal?.winner_id ?? null;
    }
  }

  const finalMatch = finalPhaseMatches.find((m) => m.round === highestRound && m.match_order === 1);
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

    if (!p1 || !p2) {
      const winner = p1 || p2;
      if (winner) {
        match.status = 'bye';
        match.winner_id = winner.id;
        const parentMatch = byRound[2]?.find((m) => m.id === match.next_match_id);
        if (parentMatch) {
          if (match.next_match_slot === 1) parentMatch.player1_id = winner.id;
          else parentMatch.player2_id = winner.id;
          parentMatch.current_turn_player_id = parentMatch.player1_id || parentMatch.player2_id;
        }
      }
    }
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

/**
 * Builds separate Winners Bracket, Losers Bracket, and Grand Finals sections for Double Elimination phases.
 */
export function buildDoubleEliminationSections(
  phaseMatches: MatchRow[],
  phase: TournamentPhase | undefined,
  phaseIndex: number
): DoubleEliminationBracket | null {
  if (!phase || phase.format !== 'double_elimination' || phaseMatches.length === 0) {
    return null;
  }

  const highestRound = Math.max(0, ...phaseMatches.map((m) => m.round));
  const isTraditional =
    phase.singleEliminationCutoff === false ||
    phaseMatches.some((m) => Boolean(m.next_match_id && m.next_match_id === m.next_loser_match_id)) ||
    (phaseMatches.filter((m) => m.round === highestRound).length === 1 &&
     phaseMatches.filter((m) => m.round === highestRound - 1).length === 1 &&
     phaseMatches.filter((m) => m.round === highestRound - 2).length === 1);

  if (isTraditional) {
    // 1. Identify Grand Final and Reset Final
    const grandFinal = phaseMatches.find(
      (m) => Boolean(m.next_match_id && m.next_match_id === m.next_loser_match_id)
    );

    const highestRound = Math.max(0, ...phaseMatches.map((m) => m.round));
    const effectiveGrandFinal =
      grandFinal ||
      phaseMatches.find((m) => m.round === highestRound - 1 && m.match_order === 1) ||
      phaseMatches.find((m) => m.round === highestRound && m.match_order === 1);

    if (!effectiveGrandFinal) return null;

    const resetFinal = effectiveGrandFinal.next_match_id
      ? phaseMatches.find((m) => m.id === effectiveGrandFinal.next_match_id)
      : phaseMatches.find((m) => m.round === highestRound && m.id !== effectiveGrandFinal.id);

    const finalsMatchIds = new Set<string>([effectiveGrandFinal.id]);
    if (resetFinal) finalsMatchIds.add(resetFinal.id);

    // 2. Identify WB Final and LB Final feeding into Grand Final
    let wbFinal = phaseMatches.find(
      (m) => m.next_match_id === effectiveGrandFinal.id && m.next_match_slot === 1
    );
    let lbFinal = phaseMatches.find(
      (m) => m.next_match_id === effectiveGrandFinal.id && m.next_match_slot === 2
    );

    if (!wbFinal || !lbFinal) {
      const directFeeders = phaseMatches.filter((m) => m.next_match_id === effectiveGrandFinal.id);
      if (!wbFinal && directFeeders[0]) wbFinal = directFeeders[0];
      if (!lbFinal && directFeeders[1]) lbFinal = directFeeders[1];
    }

    // 3. Trace all matches belonging to the Winners Bracket (backwards from wbFinal via next_match_id)
    const winnersMatchIds = new Set<string>();
    if (wbFinal) {
      const queue = [wbFinal.id];
      winnersMatchIds.add(wbFinal.id);
      while (queue.length > 0) {
        const currId = queue.shift()!;
        const predecessors = phaseMatches.filter((m) => m.next_match_id === currId);
        for (const pred of predecessors) {
          if (!winnersMatchIds.has(pred.id)) {
            winnersMatchIds.add(pred.id);
            queue.push(pred.id);
          }
        }
      }
    }

    // 4. Trace all matches belonging to the Losers Bracket (remaining matches excluding Finals and WB)
    const losersMatches = phaseMatches.filter(
      (m) => !winnersMatchIds.has(m.id) && !finalsMatchIds.has(m.id)
    );
    const losersMatchIds = new Set(losersMatches.map((m) => m.id));

    if (!lbFinal && losersMatches.length > 0) {
      lbFinal = losersMatches.find((m) => !m.next_match_id || !losersMatchIds.has(m.next_match_id));
    }

    // 5. Build Winners Bracket Columns
    const wbDistances = new Map<string, number>();
    if (wbFinal) {
      wbDistances.set(wbFinal.id, 0);
      const queue = [wbFinal.id];
      while (queue.length > 0) {
        const currId = queue.shift()!;
        const dist = wbDistances.get(currId)!;
        const predecessors = phaseMatches.filter(
          (m) => winnersMatchIds.has(m.id) && m.next_match_id === currId
        );
        for (const pred of predecessors) {
          if (!wbDistances.has(pred.id)) {
            wbDistances.set(pred.id, dist + 1);
            queue.push(pred.id);
          }
        }
      }
    }
    const maxWbDist = Math.max(0, ...Array.from(wbDistances.values()));
    const totalWbRounds = maxWbDist + 1;

    const winnersByRound: MatchRow[][] = Array.from({ length: totalWbRounds }, () => []);
    for (const id of Array.from(winnersMatchIds)) {
      const match = phaseMatches.find((m) => m.id === id);
      if (!match) continue;
      const dist = wbDistances.get(id) ?? 0;
      const roundIdx = totalWbRounds - 1 - dist;
      winnersByRound[roundIdx].push(match);
    }

    const winnersColumns: BracketColumn[] = winnersByRound.map((roundMatches, idx) => {
      const roundNumber = idx + 1;
      roundMatches.sort((a, b) => a.match_order - b.match_order);
      let title: RoundTitle;
      if (roundNumber === totalWbRounds) {
        title = { kind: 'winnersFinal' };
      } else if (roundNumber === totalWbRounds - 1 && totalWbRounds > 1) {
        title = { kind: 'semifinals' };
      } else if (roundNumber === totalWbRounds - 2 && totalWbRounds > 2) {
        title = { kind: 'quarterfinals' };
      } else if (roundNumber === 1) {
        title = { kind: 'round1' };
      } else {
        title = { kind: 'round', round: roundNumber };
      }
      return {
        phaseIndex,
        round: roundNumber,
        phase,
        title,
        matches: roundMatches,
      };
    });

    // 6. Build Losers Bracket Columns
    const lbDistances = new Map<string, number>();
    if (lbFinal) {
      lbDistances.set(lbFinal.id, 0);
      const queue = [lbFinal.id];
      while (queue.length > 0) {
        const currId = queue.shift()!;
        const dist = lbDistances.get(currId)!;
        const predecessors = losersMatches.filter((m) => m.next_match_id === currId);
        for (const pred of predecessors) {
          if (!lbDistances.has(pred.id)) {
            lbDistances.set(pred.id, dist + 1);
            queue.push(pred.id);
          }
        }
      }
    }
    const maxLbDist = Math.max(0, ...Array.from(lbDistances.values()));
    const totalLbRounds = maxLbDist + 1;

    const losersByRound: MatchRow[][] = Array.from({ length: totalLbRounds }, () => []);
    for (const match of losersMatches) {
      const dist = lbDistances.get(match.id) ?? maxLbDist;
      const roundIdx = Math.max(0, Math.min(totalLbRounds - 1, totalLbRounds - 1 - dist));
      losersByRound[roundIdx].push(match);
    }

    const losersColumns: BracketColumn[] = losersByRound.map((roundMatches, idx) => {
      const roundNumber = idx + 1;
      roundMatches.sort((a, b) => a.match_order - b.match_order);
      let title: RoundTitle;
      if (roundNumber === totalLbRounds) {
        title = { kind: 'losersFinal' };
      } else if (roundNumber === totalLbRounds - 1 && totalLbRounds > 2) {
        title = { kind: 'semifinals' };
      } else if (roundNumber === 1) {
        title = { kind: 'round1' };
      } else {
        title = { kind: 'round', round: roundNumber };
      }
      return {
        phaseIndex,
        round: roundNumber,
        phase,
        title,
        matches: roundMatches,
      };
    });

    // 7. Build Finals Columns
    const finalsColumns: BracketColumn[] = [
      {
        phaseIndex,
        round: 1,
        phase,
        title: { kind: 'grandFinal' },
        matches: [effectiveGrandFinal],
      },
    ];

    if (resetFinal) {
      finalsColumns.push({
        phaseIndex,
        round: 2,
        phase,
        title: { kind: 'resetFinal' },
        matches: [resetFinal],
      });
    }

    return {
      phaseIndex,
      phase,
      winnersColumns,
      losersColumns,
      finalsColumns,
    };
  }

  // Double Elimination with Cutoff to Single Elimination (Top 8 / QF)
  const winnersMatches = phaseMatches.filter((m) => Boolean(m.next_loser_match_id));
  const winnersMatchIds = new Set(winnersMatches.map((m) => m.id));

  // Identify first round of knockout stage (fed by WB prelims via next_match_id, but not itself in WB)
  const knockoutRound1 = phaseMatches.filter((m) =>
    !winnersMatchIds.has(m.id) && winnersMatches.some((wb) => wb.next_match_id === m.id)
  );
  const knockoutMatchIds = new Set<string>();
  const kQueue = knockoutRound1.map((m) => m.id);
  kQueue.forEach((id) => knockoutMatchIds.add(id));
  while (kQueue.length > 0) {
    const currId = kQueue.shift()!;
    const curr = phaseMatches.find((m) => m.id === currId);
    if (curr?.next_match_id && !knockoutMatchIds.has(curr.next_match_id)) {
      knockoutMatchIds.add(curr.next_match_id);
      kQueue.push(curr.next_match_id);
    }
  }

  const losersMatches = phaseMatches.filter(
    (m) => !winnersMatchIds.has(m.id) && !knockoutMatchIds.has(m.id)
  );

  // 1. Build Winners Bracket Columns
  const wbFinals = winnersMatches.filter((m) => m.next_match_id && knockoutMatchIds.has(m.next_match_id));
  const wbDistances = new Map<string, number>();
  const wbQueue = wbFinals.map((m) => m.id);
  wbQueue.forEach((id) => wbDistances.set(id, 0));
  while (wbQueue.length > 0) {
    const currId = wbQueue.shift()!;
    const dist = wbDistances.get(currId)!;
    const predecessors = phaseMatches.filter(
      (m) => winnersMatchIds.has(m.id) && m.next_match_id === currId
    );
    for (const pred of predecessors) {
      if (!wbDistances.has(pred.id)) {
        wbDistances.set(pred.id, dist + 1);
        wbQueue.push(pred.id);
      }
    }
  }
  const maxWbDist = Math.max(0, ...Array.from(wbDistances.values()));
  const totalWbRounds = maxWbDist + 1;

  const winnersByRound: MatchRow[][] = Array.from({ length: totalWbRounds }, () => []);
  for (const id of Array.from(winnersMatchIds)) {
    const match = phaseMatches.find((m) => m.id === id);
    if (!match) continue;
    const dist = wbDistances.get(id) ?? 0;
    const roundIdx = totalWbRounds - 1 - dist;
    winnersByRound[roundIdx].push(match);
  }

  const winnersColumns: BracketColumn[] = winnersByRound.map((roundMatches, idx) => {
    const roundNumber = idx + 1;
    roundMatches.sort((a, b) => a.match_order - b.match_order);
    const title: RoundTitle = roundNumber === 1 ? { kind: 'round1' } : { kind: 'round', round: roundNumber };
    return {
      phaseIndex,
      round: roundNumber,
      phase,
      title,
      matches: roundMatches,
    };
  });

  // 2. Build Losers Bracket Columns
  const lbFinals = losersMatches.filter((m) => m.next_match_id && knockoutMatchIds.has(m.next_match_id));
  const lbDistances = new Map<string, number>();
  const lbQueue = lbFinals.map((m) => m.id);
  lbQueue.forEach((id) => lbDistances.set(id, 0));
  while (lbQueue.length > 0) {
    const currId = lbQueue.shift()!;
    const dist = lbDistances.get(currId)!;
    const predecessors = losersMatches.filter((m) => m.next_match_id === currId);
    for (const pred of predecessors) {
      if (!lbDistances.has(pred.id)) {
        lbDistances.set(pred.id, dist + 1);
        lbQueue.push(pred.id);
      }
    }
  }
  const maxLbDist = Math.max(0, ...Array.from(lbDistances.values()));
  const totalLbRounds = maxLbDist + 1;

  const losersByRound: MatchRow[][] = Array.from({ length: totalLbRounds }, () => []);
  for (const match of losersMatches) {
    const dist = lbDistances.get(match.id) ?? maxLbDist;
    const roundIdx = Math.max(0, Math.min(totalLbRounds - 1, totalLbRounds - 1 - dist));
    losersByRound[roundIdx].push(match);
  }

  const losersColumns: BracketColumn[] = losersByRound.map((roundMatches, idx) => {
    const roundNumber = idx + 1;
    roundMatches.sort((a, b) => a.match_order - b.match_order);
    const title: RoundTitle = roundNumber === 1 ? { kind: 'round1' } : { kind: 'round', round: roundNumber };
    return {
      phaseIndex,
      round: roundNumber,
      phase,
      title,
      matches: roundMatches,
    };
  });

  // 3. Build Knockout Finals Columns
  const knockoutMatches = phaseMatches.filter(
    (m) => knockoutMatchIds.has(m.id) && !(m.round === highestRound && m.match_order === 2)
  );
  const terminalMatch =
    knockoutMatches.find((m) => m.round === highestRound && m.match_order === 1) ||
    knockoutMatches.find((m) => m.next_match_id === null);

  const kDistances = new Map<string, number>();
  if (terminalMatch) {
    kDistances.set(terminalMatch.id, 0);
    const queue = [terminalMatch.id];
    while (queue.length > 0) {
      const currId = queue.shift()!;
      const dist = kDistances.get(currId)!;
      const predecessors = knockoutMatches.filter((m) => m.next_match_id === currId);
      for (const pred of predecessors) {
        if (!kDistances.has(pred.id)) {
          kDistances.set(pred.id, dist + 1);
          queue.push(pred.id);
        }
      }
    }
  }
  const maxKDist = Math.max(0, ...Array.from(kDistances.values()));
  const totalKRounds = maxKDist + 1;

  const knockoutByRound: MatchRow[][] = Array.from({ length: totalKRounds }, () => []);
  for (const match of knockoutMatches) {
    const dist = kDistances.get(match.id) ?? 0;
    const roundIdx = totalKRounds - 1 - dist;
    knockoutByRound[roundIdx].push(match);
  }

  const finalsColumns: BracketColumn[] = knockoutByRound.map((roundMatches, idx) => {
    const roundNumber = idx + 1;
    roundMatches.sort((a, b) => a.match_order - b.match_order);
    const fromEnd = totalKRounds - idx;
    let title: RoundTitle;
    if (fromEnd === 1) {
      title = { kind: 'final' };
    } else if (fromEnd === 2) {
      title = { kind: 'semifinals' };
    } else if (fromEnd === 3) {
      title = { kind: 'quarterfinals' };
    } else {
      title = { kind: 'round', round: roundNumber };
    }
    return {
      phaseIndex,
      round: roundNumber,
      phase,
      title,
      matches: roundMatches,
    };
  });

  return {
    phaseIndex,
    phase,
    winnersColumns,
    losersColumns,
    finalsColumns,
  };
}

/** Projects initial group standings for an unstarted tournament from registered/seeded players. */
export function projectGroupStandingsPreStart(
  players: PlayerRow[],
  groupCount: number
): GroupStanding[][] {
  const count = Math.max(1, groupCount);
  const activePlayers = players.filter((p) => !p.deleted_at && !p.is_unpaired);
  if (activePlayers.length === 0) {
    return Array.from({ length: count }, () => []);
  }

  const ordered = orderPlayersBySeed(activePlayers);
  const drafts = buildGroupDraft(count, ordered);

  return drafts.map((draft) =>
    draft.players.map((player) => ({
      groupNumber: draft.groupIndex + 1,
      player,
      played: 0,
      wins: 0,
      legsFor: 0,
      legsAgainst: 0,
      points: 0,
    }))
  );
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
    const isPreStart = phaseMatches.length === 0;
    const groups = isPreStart && players.length > 0
      ? projectGroupStandingsPreStart(players, groupCount)
      : getGroupStandings(phaseMatches, players, groupCount);
    return [
      {
        phaseIndex,
        phase,
        groups,
        isComplete: phaseMatches.length > 0 && phaseMatches.every((m) => SETTLED_STATUSES.includes(m.status)),
      },
    ];
  });

  const rawColumns = phaseIndexes.flatMap((phaseIndex): BracketColumn[] => {
    const phase = phases[phaseIndex];
    // Exclude group stages from bracket columns — their results are rendered via the crosstable matrix
    if (isGroupFormat(phase)) return [];
    const phaseMatches = matches.filter((m) => phaseOf(m) === phaseIndex);
    const highestRound = Math.max(0, ...phaseMatches.map((m) => m.round));
    const rounds = Array.from(new Set(phaseMatches.map((m) => m.round))).sort((a, b) => a - b);
    return rounds.map((round) => ({
      phaseIndex,
      round,
      phase,
      title: resolveRoundTitle(phase, round, phaseMatches),
      matches: phaseMatches
        .filter((m) => m.round === round && !(m.round === highestRound && m.match_order === 2))
        .sort((a, b) => a.match_order - b.match_order),
    }));
  });

  const doubleElimination: DoubleEliminationBracket[] = [];
  for (const phaseIndex of phaseIndexes) {
    const phase = phases[phaseIndex];
    if (phase?.format === 'double_elimination') {
      const phaseMatches = matches.filter((m) => phaseOf(m) === phaseIndex);
      if (phaseMatches.length > 0) {
        const de = buildDoubleEliminationSections(phaseMatches, phase, phaseIndex);
        if (de) doubleElimination.push(de);
      }
    }
  }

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

  const activePhaseMatches = matches.filter((m) => phaseOf(m) === activePhaseIndex);
  const activeHighestRound = Math.max(0, ...activePhaseMatches.map((m) => m.round));
  let thirdPlaceMatch: MatchRow | null = null;
  if (activePhaseMatches.length > 0) {
    thirdPlaceMatch =
      activePhaseMatches.find((m) => m.round === activeHighestRound && m.match_order === 2) ?? null;
  } else if (phases[activePhaseIndex]?.hasThirdPlaceMatch) {
    const currentPhase = phases[activePhaseIndex];
    if (currentPhase && !isGroupFormat(currentPhase)) {
      const pCount = options?.maxPlayers || players.length || 8;
      const dims = calculateBracketDimensions(Math.max(2, pCount));
      if (dims.totalRounds >= 2) {
        thirdPlaceMatch = {
          id: `projected-${activePhaseIndex}-${dims.totalRounds}-2`,
          tournament_id: options?.tournamentId || '',
          phase_index: activePhaseIndex,
          group_number: null,
          round: dims.totalRounds,
          match_order: 2,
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
          game_mode: currentPhase.gameMode || '501',
          legs_to_win: currentPhase.legsToWin || 2,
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
          updated_at: new Date().toISOString(),
        };
      }
    }
  }

  const result: BracketView = {
    activePhaseIndex,
    standings,
    columns,
    championId: findChampionId(phases, activePhaseIndex, matches),
    thirdPlaceMatch,
  };

  if (doubleElimination.length > 0) {
    result.doubleElimination = doubleElimination;
  }

  return result;
}
