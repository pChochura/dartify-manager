import type { Database } from '@/types/database';
import {
  calculateBracketDimensions,
  getBracketSeedOrder,
  getStartingScore,
} from '@/domain/tournament/bracket-utils';
import type { TournamentPhase } from '@/domain/tournament/phases';
import {
  assignGroupReferees,
  assignKnockoutRound1RefereesFromGroups,
  assignKnockoutRound1RefereesDirect,
  partitionGroupStandings,
} from '@/domain/tournament/referee-scheduler';
import { getEffectiveMatchLegs } from '@/domain/tournament/match-resolution';
import type { PlayerRow, TournamentRow } from '@/types/rows';

type MatchInsert = Database['public']['Tables']['matches']['Insert'];

function createMatch(
  tournament: TournamentRow,
  phase: TournamentPhase,
  phaseIndex: number,
  round: number,
  matchOrder: number,
  player1Id: string | null,
  player2Id: string | null,
  groupNumber: number | null = null,
  refereeId: string | null = null
): MatchInsert {
  const gameMode = phase.roundGameModes?.[round] || phase.gameMode || tournament.game_mode;
  const legsToWin = phase.roundLegsToWin?.[round] || phase.legsToWin || tournament.legs_to_win;
  return {
    id: crypto.randomUUID(),
    tournament_id: tournament.id,
    phase_index: phaseIndex,
    group_number: groupNumber,
    game_mode: gameMode,
    legs_to_win: legsToWin,
    round,
    match_order: matchOrder,
    player1_id: player1Id,
    player2_id: player2Id,
    player1_legs_won: 0,
    player2_legs_won: 0,
    player1_score: getStartingScore(gameMode),
    player2_score: getStartingScore(gameMode),
    current_leg: 1,
    starter_player_id: tournament.who_starts_resolver ? null : player1Id,
    current_turn_player_id: tournament.who_starts_resolver ? null : player1Id,
    max_turns_per_leg: tournament.max_turns_per_leg ?? null,
    board_id: null,
    referee_id: refereeId,
    status: 'pending',
    winner_id: null,
    next_match_id: null,
    next_match_slot: null,
    next_loser_match_id: null,
    next_loser_match_slot: null,
    started_at: null,
    ended_at: null,
    updated_at: new Date().toISOString(),
  };
}

function sortedPlayers(players: PlayerRow[]): PlayerRow[] {
  return [...players].sort((a, b) => {
    const seedA = a.seed_number ?? Number.MAX_SAFE_INTEGER;
    const seedB = b.seed_number ?? Number.MAX_SAFE_INTEGER;
    if (seedA !== seedB) return seedA - seedB;
    return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
  });
}

function createRoundRobinMatches(
  tournament: TournamentRow,
  phase: TournamentPhase,
  phaseIndex: number,
  groups: PlayerRow[][]
): MatchInsert[] {
  const allMatches: MatchInsert[] = [];
  let matchOrder = 1;
  const hasReferees = phase.hasGroupReferees ?? tournament.has_group_referees ?? true;

  groups.forEach((group, groupIndex) => {
    const groupMatches: MatchInsert[] = [];
    const rotation: Array<PlayerRow | null> = [...group];
    if (rotation.length % 2 === 1) rotation.push(null);
    const rounds = rotation.length - 1;
    const matchesPerRound = rotation.length / 2;

    for (let round = 0; round < rounds; round++) {
      for (let pairing = 0; pairing < matchesPerRound; pairing++) {
        const player1 = rotation[pairing];
        const player2 = rotation[rotation.length - 1 - pairing];
        if (player1 && player2) {
          const swapHome = (round + pairing) % 2 === 1;
          groupMatches.push(createMatch(
            tournament,
            phase,
            phaseIndex,
            round + 1,
            matchOrder++,
            (swapHome ? player2 : player1).id,
            (swapHome ? player1 : player2).id,
            groupIndex + 1
          ));
        }
      }

      const fixed = rotation[0];
      const remainder = rotation.slice(1);
      remainder.unshift(remainder.pop()!);
      rotation.splice(0, rotation.length, fixed, ...remainder);
    }

    if (hasReferees) {
      allMatches.push(...assignGroupReferees(group, groupMatches));
    } else {
      allMatches.push(...groupMatches);
    }
  });

  return allMatches;
}

function buildGroupPhase(
  tournament: TournamentRow,
  phase: TournamentPhase,
  phaseIndex: number,
  players: PlayerRow[],
  customGroups?: PlayerRow[][]
): MatchInsert[] {
  const orderedPlayers = sortedPlayers(players);
  const groupCount = phase.format === 'round_robin' ? 1 : phase.groupCount;

  let groups: PlayerRow[][];
  if (customGroups && customGroups.length > 0) {
    groups = customGroups;
  } else {
    if (groupCount > Math.floor(orderedPlayers.length / 2)) {
      throw new Error('Each group needs at least two registered players.');
    }

    groups = Array.from({ length: groupCount }, () => [] as PlayerRow[]);
    orderedPlayers.forEach((player, index) => {
      const groupIndex = index % groupCount;
      const position = Math.floor(index / groupCount);
      const targetGroup = position % 2 === 0 ? groupIndex : groupCount - groupIndex - 1;
      groups[targetGroup].push(player);
    });
  }

  const smallestGroupSize = Math.min(...groups.map((group) => group.length));
  if (smallestGroupSize < 2) {
    throw new Error('Each group needs at least two registered players.');
  }
  if (phase.qualifiersPerGroup > smallestGroupSize) {
    throw new Error('Each group must contain at least as many players as the number of qualifiers.');
  }

  return createRoundRobinMatches(tournament, phase, phaseIndex, groups);
}

export interface KnockoutGroupContext {
  playerGroupMap?: Map<string, number>;
  eliminatedByGroup?: Map<number, PlayerRow[]>;
}

export function separateRound1GroupClashes(
  pairs: Array<{ p1: PlayerRow | null; p2: PlayerRow | null }>,
  playerGroupMap: Map<string, number>
): void {
  const getGroup = (p: PlayerRow | null) => (p ? playerGroupMap.get(p.id) : undefined);

  const isClash = (p1: PlayerRow | null, p2: PlayerRow | null) => {
    if (!p1 || !p2) return false;
    const g1 = getGroup(p1);
    const g2 = getGroup(p2);
    return g1 != null && g2 != null && g1 === g2;
  };

  const distinctGroups = new Set(Array.from(playerGroupMap.values())).size;
  if (distinctGroups < 2) return;

  let maxIterations = pairs.length;
  while (maxIterations-- > 0) {
    let clashFound = false;

    for (let i = 0; i < pairs.length; i++) {
      if (!isClash(pairs[i].p1, pairs[i].p2)) continue;
      clashFound = true;

      let bestJ = -1;
      for (let j = 0; j < pairs.length; j++) {
        if (i === j) continue;

        const currentP2 = pairs[i].p2;
        const candidateP2 = pairs[j].p2;

        if (isClash(pairs[i].p1, candidateP2)) continue;
        if (isClash(pairs[j].p1, currentP2)) continue;

        if (isClash(pairs[j].p1, pairs[j].p2)) {
          bestJ = j;
          break;
        }

        if (bestJ === -1) {
          bestJ = j;
        }
      }

      if (bestJ !== -1) {
        const temp = pairs[i].p2;
        pairs[i].p2 = pairs[bestJ].p2;
        pairs[bestJ].p2 = temp;
      }
    }

    if (!clashFound) break;
  }
}

function buildSingleElimination(
  tournament: TournamentRow,
  phase: TournamentPhase,
  phaseIndex: number,
  players: PlayerRow[],
  groupContext?: KnockoutGroupContext
): MatchInsert[] {
  if (players.length < 2) throw new Error('At least two players must qualify for an elimination phase.');
  const dimensions = calculateBracketDimensions(players.length);
  const { bracketSize, totalRounds } = dimensions;
  const ordered = players;
  const byRound: MatchInsert[][] = [];

  for (let round = 1; round <= totalRounds; round++) {
    const count = bracketSize / (2 ** round);
    byRound[round] = Array.from({ length: count }, (_, index) =>
      createMatch(tournament, phase, phaseIndex, round, index + 1, null, null)
    );
  }

  for (let round = 1; round < totalRounds; round++) {
    byRound[round].forEach((match, index) => {
      const next = byRound[round + 1][Math.floor(index / 2)];
      match.next_match_id = next.id!;
      match.next_match_slot = index % 2 === 0 ? 1 : 2;
    });
  }

  if (phase.hasThirdPlaceMatch && totalRounds >= 2) {
    const thirdPlaceMatch = createMatch(
      tournament,
      phase,
      phaseIndex,
      totalRounds,
      2,
      null,
      null
    );
    byRound[totalRounds].push(thirdPlaceMatch);

    const semi1 = byRound[totalRounds - 1][0];
    const semi2 = byRound[totalRounds - 1][1];
    if (semi1 && semi2) {
      semi1.next_loser_match_id = thirdPlaceMatch.id!;
      semi1.next_loser_match_slot = 1;
      semi2.next_loser_match_id = thirdPlaceMatch.id!;
      semi2.next_loser_match_slot = 2;
    }
  }

  const seeds = getBracketSeedOrder(bracketSize);
  const initialPairs = Array.from({ length: bracketSize / 2 }, (_, matchIndex) => {
    const seed1 = seeds[2 * matchIndex];
    const seed2 = seeds[2 * matchIndex + 1];
    const player1 = seed1 <= ordered.length ? ordered[seed1 - 1] : null;
    const player2 = seed2 <= ordered.length ? ordered[seed2 - 1] : null;
    return { p1: player1, p2: player2 };
  });

  if (groupContext?.playerGroupMap) {
    separateRound1GroupClashes(initialPairs, groupContext.playerGroupMap);
  }

  byRound[1].forEach((match, matchIndex) => {
    const { p1: player1, p2: player2 } = initialPairs[matchIndex];
    match.player1_id = player1?.id ?? null;
    match.player2_id = player2?.id ?? null;
    match.current_turn_player_id = player1?.id ?? player2?.id ?? null;

    if (!player1 || !player2) {
      const winner = player1 || player2;
      if (!winner) throw new Error('Unable to seed an elimination bracket.');
      match.status = 'bye';
      match.winner_id = winner.id;
      match.ended_at = new Date().toISOString();
      const parent = match.next_match_id
        ? byRound[2]?.find((candidate) => candidate.id === match.next_match_id)
        : undefined;
      if (parent) {
        if (match.next_match_slot === 1) parent.player1_id = winner.id;
        else parent.player2_id = winner.id;
        parent.current_turn_player_id = parent.player1_id || parent.player2_id;
      }
    }
  });

  const hasReferees = phase.hasGroupReferees ?? tournament.has_group_referees ?? true;
  if (groupContext?.playerGroupMap && groupContext?.eliminatedByGroup) {
    byRound[1] = assignKnockoutRound1RefereesFromGroups(
      byRound[1],
      groupContext.playerGroupMap,
      groupContext.eliminatedByGroup,
      { hasReferees }
    );
  } else if (phaseIndex === 0) {
    byRound[1] = assignKnockoutRound1RefereesDirect(byRound[1], {
      hasReferees,
      boardsCount: tournament.boards_count,
    });
  }

  for (let round = 2; round <= totalRounds; round++) {
    for (const match of byRound[round]) {
      if (match.player1_id && match.player2_id) {
        match.status = 'pending';
        match.current_turn_player_id = match.player1_id;
      }
    }
  }
  return byRound.slice(1).flat();
}

function buildDoubleElimination(
  tournament: TournamentRow,
  phase: TournamentPhase,
  phaseIndex: number,
  players: PlayerRow[],
  groupContext?: KnockoutGroupContext
): MatchInsert[] {
  const ordered = players;
  if (ordered.length < 2) throw new Error('At least two players must qualify for double elimination.');

  const isCutoff = phase.singleEliminationCutoff !== false;
  const size = 2 ** Math.ceil(Math.log2(ordered.length));
  const fullWinnersRounds = Math.log2(size);
  const loserPhase = { ...phase, roundLegsToWin: null, roundGameModes: null };

  const link = (from: MatchInsert, to: MatchInsert, slot: 1 | 2, loser: boolean) => {
    if (loser) {
      from.next_loser_match_id = to.id!;
      from.next_loser_match_slot = slot;
    } else {
      from.next_match_id = to.id!;
      from.next_match_slot = slot;
    }
  };

  if (!isCutoff || size === 2) {
    const winners: MatchInsert[][] = [];
    const losers: MatchInsert[][] = [];

    for (let round = 1; round <= fullWinnersRounds; round++) {
      winners[round] = Array.from({ length: size / (2 ** round) }, (_, index) =>
        createMatch(tournament, phase, phaseIndex, round, index + 1, null, null)
      );
    }

    if (size === 2) {
      losers[0] = [createMatch(tournament, loserPhase, phaseIndex, 1, 2, null, null)];
    } else {
      for (let round = 1; round < fullWinnersRounds; round++) {
        const count = size / (2 ** (round + 1));
        losers.push(Array.from({ length: count }, (_, index) =>
          createMatch(tournament, loserPhase, phaseIndex, round, winners[round].length + index + 1, null, null)
        ));
        losers.push(Array.from({ length: count }, (_, index) =>
          createMatch(tournament, loserPhase, phaseIndex, round, winners[round + 1].length + index + 1, null, null)
        ));
      }
    }

    for (let round = 1; round < fullWinnersRounds; round++) {
      winners[round].forEach((match, index) => {
        link(match, winners[round + 1][Math.floor(index / 2)], index % 2 === 0 ? 1 : 2, false);
      });
    }

    const seedOrder = getBracketSeedOrder(size);
    const initialPairs = Array.from({ length: size / 2 }, (_, index) => {
      const player1 = ordered[seedOrder[index * 2] - 1] || null;
      const player2 = ordered[seedOrder[index * 2 + 1] - 1] || null;
      return { p1: player1, p2: player2 };
    });
    if (groupContext?.playerGroupMap) {
      separateRound1GroupClashes(initialPairs, groupContext.playerGroupMap);
    }

    winners[1].forEach((match, index) => {
      const { p1: player1, p2: player2 } = initialPairs[index];
      match.player1_id = player1?.id ?? null;
      match.player2_id = player2?.id ?? null;
      match.current_turn_player_id = player1?.id ?? player2?.id ?? null;
      if (!player1 || !player2) {
        const winner = player1 || player2;
        if (winner) {
          match.status = 'bye';
          match.winner_id = winner.id;
          match.ended_at = new Date().toISOString();
        } else {
          match.status = 'cancelled';
          match.ended_at = new Date().toISOString();
        }
      }
    });

    const hasReferees = phase.hasGroupReferees ?? tournament.has_group_referees ?? true;
    if (groupContext?.playerGroupMap && groupContext?.eliminatedByGroup) {
      winners[1] = assignKnockoutRound1RefereesFromGroups(
        winners[1],
        groupContext.playerGroupMap,
        groupContext.eliminatedByGroup,
        { hasReferees }
      );
    } else if (phaseIndex === 0) {
      winners[1] = assignKnockoutRound1RefereesDirect(winners[1], {
        hasReferees,
        boardsCount: tournament.boards_count,
      });
    }

    if (size === 2) {
      link(winners[1][0], losers[0][0], 1, true);
    } else {
      winners[1].forEach((match, index) => {
        link(match, losers[0][Math.floor(index / 2)], index % 2 === 0 ? 1 : 2, true);
      });
      for (let index = 1; index < losers.length; index++) {
        if (index % 2 === 1) {
          const previousRound = losers[index - 1];
          const currentRound = losers[index];
          previousRound.forEach((match, matchIndex) => {
            link(match, currentRound[matchIndex], 1, false);
          });
          const upperRound = winners[Math.floor(index / 2) + 2];
          upperRound.forEach((match, matchIndex) => {
            link(match, currentRound[matchIndex], 2, true);
          });
        } else {
          losers[index - 1].forEach((match, matchIndex) => {
            link(match, losers[index][Math.floor(matchIndex / 2)], matchIndex % 2 === 0 ? 1 : 2, false);
          });
        }
      }
    }

    const finalRound = winners[fullWinnersRounds][0].round + 1;
    const grandFinal = createMatch(tournament, phase, phaseIndex, finalRound, 1, null, null);
    const resetFinal = createMatch(tournament, phase, phaseIndex, finalRound + 1, 1, null, null);
    resetFinal.status = 'cancelled';

    link(winners[fullWinnersRounds][0], grandFinal, 1, false);
    const lastLosersRound = losers[losers.length - 1];
    if (lastLosersRound.length !== 1) throw new Error('Invalid double-elimination bracket structure.');
    link(lastLosersRound[0], grandFinal, 2, false);
    grandFinal.next_match_id = resetFinal.id!;
    grandFinal.next_match_slot = 1;
    grandFinal.next_loser_match_id = resetFinal.id!;
    grandFinal.next_loser_match_slot = 2;

    const matches = [
      ...winners.slice(1).flat(),
      ...losers.flat(),
      grandFinal,
      resetFinal,
    ];
    const nextOrderByRound = new Map<number, number>();
    for (const match of matches) {
      const nextOrder = (nextOrderByRound.get(match.round) || 0) + 1;
      match.match_order = nextOrder;
      nextOrderByRound.set(match.round, nextOrder);
    }
    return matches;
  }

  // Double Elimination with Single Elimination Cutoff (Top 8 / QF)
  const cutoffTarget = Math.min(8, Math.max(2, size / 2));
  const wbQualifiersCount = cutoffTarget / 2;
  const wbPrelimRounds = Math.log2(size / wbQualifiersCount);

  const winners: MatchInsert[][] = [];
  const losers: MatchInsert[][] = [];

  for (let round = 1; round <= wbPrelimRounds; round++) {
    winners[round] = Array.from({ length: size / (2 ** round) }, (_, index) =>
      createMatch(tournament, phase, phaseIndex, round, index + 1, null, null)
    );
  }

  for (let round = 1; round < wbPrelimRounds; round++) {
    const count = size / (2 ** (round + 1));
    losers.push(Array.from({ length: count }, (_, index) =>
      createMatch(tournament, loserPhase, phaseIndex, round, winners[round].length + index + 1, null, null)
    ));
    losers.push(Array.from({ length: count }, (_, index) =>
      createMatch(tournament, loserPhase, phaseIndex, round, winners[round + 1].length + index + 1, null, null)
    ));
  }

  for (let round = 1; round < wbPrelimRounds; round++) {
    winners[round].forEach((match, index) => {
      link(match, winners[round + 1][Math.floor(index / 2)], index % 2 === 0 ? 1 : 2, false);
    });
  }

  const seedOrder = getBracketSeedOrder(size);
  const initialPairs = Array.from({ length: size / 2 }, (_, index) => {
    const player1 = ordered[seedOrder[index * 2] - 1] || null;
    const player2 = ordered[seedOrder[index * 2 + 1] - 1] || null;
    return { p1: player1, p2: player2 };
  });
  if (groupContext?.playerGroupMap) {
    separateRound1GroupClashes(initialPairs, groupContext.playerGroupMap);
  }

  winners[1].forEach((match, index) => {
    const { p1: player1, p2: player2 } = initialPairs[index];
    match.player1_id = player1?.id ?? null;
    match.player2_id = player2?.id ?? null;
    match.current_turn_player_id = player1?.id ?? player2?.id ?? null;
    if (!player1 || !player2) {
      const winner = player1 || player2;
      if (winner) {
        match.status = 'bye';
        match.winner_id = winner.id;
        match.ended_at = new Date().toISOString();
      } else {
        match.status = 'cancelled';
        match.ended_at = new Date().toISOString();
      }
    }
  });

  const hasReferees = phase.hasGroupReferees ?? tournament.has_group_referees ?? true;
  if (groupContext?.playerGroupMap && groupContext?.eliminatedByGroup) {
    winners[1] = assignKnockoutRound1RefereesFromGroups(
      winners[1],
      groupContext.playerGroupMap,
      groupContext.eliminatedByGroup,
      { hasReferees }
    );
  } else if (phaseIndex === 0) {
    winners[1] = assignKnockoutRound1RefereesDirect(winners[1], {
      hasReferees,
      boardsCount: tournament.boards_count,
    });
  }

  winners[1].forEach((match, index) => {
    link(match, losers[0][Math.floor(index / 2)], index % 2 === 0 ? 1 : 2, true);
  });
  for (let index = 1; index < losers.length; index++) {
    if (index % 2 === 1) {
      const previousRound = losers[index - 1];
      const currentRound = losers[index];
      previousRound.forEach((match, matchIndex) => {
        link(match, currentRound[matchIndex], 1, false);
      });
      const upperRound = winners[Math.floor(index / 2) + 2];
      upperRound.forEach((match, matchIndex) => {
        link(match, currentRound[matchIndex], 2, true);
      });
    } else {
      losers[index - 1].forEach((match, matchIndex) => {
        link(match, losers[index][Math.floor(matchIndex / 2)], matchIndex % 2 === 0 ? 1 : 2, false);
      });
    }
  }

  // Knockout single elimination rounds
  const knockoutRounds = Math.log2(cutoffTarget);
  const knockout: MatchInsert[][] = [];
  for (let kRound = 1; kRound <= knockoutRounds; kRound++) {
    const matchCount = cutoffTarget / (2 ** kRound);
    const roundNumber = wbPrelimRounds + kRound;
    knockout[kRound] = Array.from({ length: matchCount }, (_, index) =>
      createMatch(tournament, phase, phaseIndex, roundNumber, index + 1, null, null)
    );
  }

  for (let kRound = 1; kRound < knockoutRounds; kRound++) {
    knockout[kRound].forEach((match, index) => {
      link(match, knockout[kRound + 1][Math.floor(index / 2)], index % 2 === 0 ? 1 : 2, false);
    });
  }

  if (phase.hasThirdPlaceMatch && knockoutRounds >= 2) {
    const finalRoundNumber = wbPrelimRounds + knockoutRounds;
    const thirdPlaceMatch = createMatch(
      tournament,
      phase,
      phaseIndex,
      finalRoundNumber,
      2,
      null,
      null
    );
    knockout[knockoutRounds].push(thirdPlaceMatch);

    const semi1 = knockout[knockoutRounds - 1][0];
    const semi2 = knockout[knockoutRounds - 1][1];
    if (semi1 && semi2) {
      link(semi1, thirdPlaceMatch, 1, true);
      link(semi2, thirdPlaceMatch, 2, true);
    }
  }

  // Link prelim WB and LB qualifiers to Knockout Round 1
  const lastWinnersRound = winners[wbPrelimRounds];
  const lastLosersRound = losers[losers.length - 1];
  for (let index = 0; index < wbQualifiersCount; index++) {
    link(lastWinnersRound[index], knockout[1][index], 1, false);
    link(lastLosersRound[wbQualifiersCount - 1 - index], knockout[1][index], 2, false);
  }

  const matches = [
    ...winners.slice(1).flat(),
    ...losers.flat(),
    ...knockout.slice(1).flat(),
  ];
  const nextOrderByRound = new Map<number, number>();
  for (const match of matches) {
    const nextOrder = (nextOrderByRound.get(match.round) || 0) + 1;
    match.match_order = nextOrder;
    nextOrderByRound.set(match.round, nextOrder);
  }
  return matches;
}

export function buildTournamentPhaseMatches(
  tournament: TournamentRow,
  phase: TournamentPhase,
  phaseIndex: number,
  players: PlayerRow[],
  customGroups?: PlayerRow[][],
  groupContext?: KnockoutGroupContext
): MatchInsert[] {
  if (phase.format === 'groups' || phase.format === 'round_robin') {
    return buildGroupPhase(tournament, phase, phaseIndex, players, customGroups);
  }
  if (phase.format === 'double_elimination') {
    return buildDoubleElimination(tournament, phase, phaseIndex, players, groupContext);
  }
  return buildSingleElimination(tournament, phase, phaseIndex, players, groupContext);
}

export interface GroupStanding {
  groupNumber: number;
  player: PlayerRow;
  played: number;
  wins: number;
  legsFor: number;
  legsAgainst: number;
  points?: number;
  doublesHit?: number;
  doublesAttempts?: number;
  doublePercentage?: number | null;
}

export type MatchStandingRecord = Pick<
  Database['public']['Tables']['matches']['Row'],
  'group_number' | 'player1_id' | 'player2_id' | 'winner_id' | 'player1_legs_won' | 'player2_legs_won' | 'status'
> & { legs_to_win?: number | null; is_tiebreaker?: boolean | null };

/**
 * Returns head-to-head record (wins and leg difference) between a player and a set of tied opponents.
 */
function getHeadToHeadStats(
  playerId: string,
  tiedPlayerIds: Set<string>,
  matches?: MatchStandingRecord[],
  groupNumber?: number
): { wins: number; legDiff: number } {
  if (!matches || matches.length === 0 || tiedPlayerIds.size < 2) {
    return { wins: 0, legDiff: 0 };
  }

  let wins = 0;
  let legDiff = 0;

  for (const match of matches) {
    if (match.status !== 'completed' && match.status !== 'walkover') continue;
    if (typeof groupNumber === 'number' && match.group_number && match.group_number !== groupNumber) continue;
    if (!match.player1_id || !match.player2_id) continue;

    const isP1 = match.player1_id === playerId;
    const isP2 = match.player2_id === playerId;
    if (!isP1 && !isP2) continue;

    const opponentId = isP1 ? match.player2_id : match.player1_id;
    if (!tiedPlayerIds.has(opponentId)) continue;

    if (match.winner_id === playerId) {
      wins++;
    }
    const { player1Legs, player2Legs } = getEffectiveMatchLegs(match);
    const forLegs = isP1 ? player1Legs : player2Legs;
    const againstLegs = isP1 ? player2Legs : player1Legs;
    legDiff += (forLegs - againstLegs);
  }

  return { wins, legDiff };
}

/**
 * Returns the direct match winner between two players if a completed match exists between them.
 */
function getDirectMatchWinner(
  playerAId: string,
  playerBId: string,
  matches?: MatchStandingRecord[]
): string | null {
  if (!matches || matches.length === 0) return null;
  let aWins = 0;
  let bWins = 0;
  for (const match of matches) {
    if (match.status !== 'completed' && match.status !== 'walkover') continue;
    if (
      (match.player1_id === playerAId && match.player2_id === playerBId) ||
      (match.player1_id === playerBId && match.player2_id === playerAId)
    ) {
      if (match.winner_id === playerAId) aWins++;
      else if (match.winner_id === playerBId) bWins++;
    }
  }
  if (aWins > bWins) return playerAId;
  if (bWins > aWins) return playerBId;
  return null;
}

export function getGroupStandings(
  matches: MatchStandingRecord[],
  players: PlayerRow[],
  groupCount: number
): GroupStanding[][] {
  const playerMap = new Map(players.map((player) => [player.id, player]));
  const groups: GroupStanding[][] = [];

  for (let groupNumber = 1; groupNumber <= groupCount; groupNumber++) {
    const standings = new Map<string, { played: number; wins: number; legsFor: number; legsAgainst: number; points: number }>();
    for (const match of matches) {
      if (match.group_number !== groupNumber || !match.player1_id || !match.player2_id) continue;
      // Exclude playoff tiebreak matches from regular standings table statistics
      const isTiebreak = Boolean(match.is_tiebreaker) || (Boolean(match.legs_to_win === 1) && matches.some((m) => (m.legs_to_win ?? 0) > 1));
      if (isTiebreak) continue;
      for (const playerId of [match.player1_id, match.player2_id]) {
        if (!standings.has(playerId)) standings.set(playerId, { played: 0, wins: 0, legsFor: 0, legsAgainst: 0, points: 0 });
      }
      if (match.status !== 'completed' && match.status !== 'walkover') continue;
      const p1 = standings.get(match.player1_id)!;
      const p2 = standings.get(match.player2_id)!;
      p1.played++;
      p2.played++;
      if (match.winner_id === match.player1_id) {
        p1.wins++;
        p1.points++;
      }
      if (match.winner_id === match.player2_id) {
        p2.wins++;
        p2.points++;
      }
      const { player1Legs, player2Legs } = getEffectiveMatchLegs(match);
      p1.legsFor += player1Legs;
      p1.legsAgainst += player2Legs;
      p2.legsFor += player2Legs;
      p2.legsAgainst += player1Legs;
    }

    const groupStandings = Array.from(standings.entries())
      .flatMap(([id, standing]) => {
        const player = playerMap.get(id);
        return player ? [{ groupNumber, player, ...standing }] : [];
      });

    // Group players with tied wins and leg difference to resolve via head-to-head
    const tiedGroups = new Map<string, Set<string>>();
    for (const s of groupStandings) {
      const key = `${s.wins}_${s.legsFor - s.legsAgainst}`;
      if (!tiedGroups.has(key)) tiedGroups.set(key, new Set());
      tiedGroups.get(key)!.add(s.player.id);
    }

    groupStandings.sort((a, b) => {
      // 1. Most wins
      if (a.wins !== b.wins) return b.wins - a.wins;

      // 2. Highest leg difference
      const legsDifferenceA = a.legsFor - a.legsAgainst;
      const legsDifferenceB = b.legsFor - b.legsAgainst;
      if (legsDifferenceA !== legsDifferenceB) return legsDifferenceB - legsDifferenceA;

      // 3. Head-to-head match between tied players (winner higher)
      const tiedKey = `${a.wins}_${legsDifferenceA}`;
      const tiedSet = tiedGroups.get(tiedKey);
      if (tiedSet && tiedSet.size >= 2) {
        const h2hA = getHeadToHeadStats(a.player.id, tiedSet, matches, groupNumber);
        const h2hB = getHeadToHeadStats(b.player.id, tiedSet, matches, groupNumber);
        if (h2hA.wins !== h2hB.wins) return h2hB.wins - h2hA.wins;
        if (h2hA.legDiff !== h2hB.legDiff) return h2hB.legDiff - h2hA.legDiff;
      }

      // 4. Tiebreak match between tied players (winner higher, takes precedence over legsFor/seed)
      const tiebreak = matches.find(
        (m) =>
          m.group_number === groupNumber &&
          (Boolean(m.is_tiebreaker) || m.legs_to_win === 1) &&
          (m.status === 'completed' || m.status === 'walkover') &&
          ((m.player1_id === a.player.id && m.player2_id === b.player.id) ||
           (m.player1_id === b.player.id && m.player2_id === a.player.id))
      );
      if (tiebreak && tiebreak.winner_id) {
        if (tiebreak.winner_id === a.player.id) return -1;
        if (tiebreak.winner_id === b.player.id) return 1;
      }

      // 5. Most legs won (legsFor)
      if (a.legsFor !== b.legsFor) return b.legsFor - a.legsFor;

      // 6. Seed number (lower seed wins)
      return (a.player.seed_number ?? Number.MAX_SAFE_INTEGER) - (b.player.seed_number ?? Number.MAX_SAFE_INTEGER);
    });
    groups.push(groupStandings);
  }

  return groups;
}

export function getGroupStandingsForGroup(
  matches: MatchStandingRecord[],
  players: PlayerRow[],
  groupNumber: number
): GroupStanding[] {
  return getGroupStandings(matches, players, groupNumber)[groupNumber - 1] ?? [];
}

export function rankGroupPlayers(
  matches: MatchStandingRecord[],
  players: PlayerRow[],
  groupCount: number,
  qualifiersPerGroup: number,
  extraQualifierForLargerGroups = false,
  wildcardCount = 0
): PlayerRow[] {
  const standings = getGroupStandings(matches, players, groupCount);
  const partition = partitionGroupStandings(standings, qualifiersPerGroup, extraQualifierForLargerGroups);
  const qualifiers = [...partition.qualifiers];

  if (wildcardCount > 0) {
    const candidates = rankWildcardCandidates(standings, qualifiersPerGroup, extraQualifierForLargerGroups, matches);
    const topWildcards = candidates.slice(0, wildcardCount);
    for (const candidate of topWildcards) {
      if (!qualifiers.some((q) => q.id === candidate.player.id)) {
        qualifiers.push(candidate.player);
      }
    }
  }

  return qualifiers;
}

export interface WildcardCandidate {
  player: PlayerRow;
  groupNumber: number;
  groupRank: number;
  played: number;
  wins: number;
  losses: number;
  legsFor: number;
  legsAgainst: number;
  legDifference: number;
  winRate: number;
  legDiffPerMatch: number;
  isTiedWithNext?: boolean;
}

/**
 * Extracts and ranks non-qualifying players across all groups to determine
 * provisional wildcard / lucky-loser spots for the knockout bracket.
 * Sorting priority:
 * 1. Win rate (fair across groups of differing match counts)
 * 2. Total wins
 * 3. Leg difference per match
 * 4. Total leg difference
 * 5. Total legs won
 * 6. Head-to-head match between tied players (winner higher)
 * 7. Group finish position (3rd places outrank 4th places when stats are tied)
 * 8. Seed number (lower seed wins)
 */
export function rankWildcardCandidates(
  standings: GroupStanding[][],
  qualifiersPerGroup: number,
  extraQualifierForLargerGroups = false,
  matches?: MatchStandingRecord[]
): WildcardCandidate[] {
  const minGroupSize = standings.length > 0
    ? Math.min(...standings.map((g) => g.length))
    : 0;

  const candidates: WildcardCandidate[] = [];

  for (const group of standings) {
    if (group.length === 0) continue;
    const isLarger = extraQualifierForLargerGroups && group.length > minGroupSize;
    const qCount = isLarger ? qualifiersPerGroup + 1 : qualifiersPerGroup;
    const nonQualifiers = group.slice(qCount);

    nonQualifiers.forEach((standing, idx) => {
      const played = standing.played;
      const wins = standing.wins;
      const losses = Math.max(0, played - wins);
      const legDifference = standing.legsFor - standing.legsAgainst;
      const winRate = played > 0 ? wins / played : 0;
      const legDiffPerMatch = played > 0 ? legDifference / played : 0;

      candidates.push({
        player: standing.player,
        groupNumber: standing.groupNumber,
        groupRank: qCount + idx + 1,
        played,
        wins,
        losses,
        legsFor: standing.legsFor,
        legsAgainst: standing.legsAgainst,
        legDifference,
        winRate,
        legDiffPerMatch,
      });
    });
  }

  // Pre-calculate tie sets across performance stats
  const tiedKeyForCandidate = (c: WildcardCandidate) =>
    `${c.winRate.toFixed(4)}_${c.wins}_${c.legDiffPerMatch.toFixed(4)}_${c.legDifference}_${c.legsFor}`;

  const tiedCandidates = new Map<string, Set<string>>();
  for (const c of candidates) {
    const key = tiedKeyForCandidate(c);
    if (!tiedCandidates.has(key)) tiedCandidates.set(key, new Set());
    tiedCandidates.get(key)!.add(c.player.id);
  }

  // Multi-tier comparative sorting:
  // 1. Win rate (fair across groups of differing match counts)
  // 2. Total wins
  // 3. Leg difference per match
  // 4. Total leg difference
  // 5. Total legs won
  // 6. Head-to-head match between tied players (winner higher)
  // 7. Group finish position (3rd places outrank 4th places when stats are tied)
  // 8. Seed number (lower seed wins)
  candidates.sort((a, b) => {
    if (Math.abs(a.winRate - b.winRate) > 0.0001) return b.winRate - a.winRate;
    if (a.wins !== b.wins) return b.wins - a.wins;
    if (Math.abs(a.legDiffPerMatch - b.legDiffPerMatch) > 0.0001) return b.legDiffPerMatch - a.legDiffPerMatch;
    if (a.legDifference !== b.legDifference) return b.legDifference - a.legDifference;
    if (a.legsFor !== b.legsFor) return b.legsFor - a.legsFor;

    // Head-to-head between tied candidates if direct match exists
    if (matches && matches.length > 0) {
      const tiedKey = tiedKeyForCandidate(a);
      const tiedSet = tiedCandidates.get(tiedKey);
      if (tiedSet && tiedSet.size >= 2) {
        const h2hA = getHeadToHeadStats(a.player.id, tiedSet, matches);
        const h2hB = getHeadToHeadStats(b.player.id, tiedSet, matches);
        if (h2hA.wins !== h2hB.wins) return h2hB.wins - h2hA.wins;
        if (h2hA.legDiff !== h2hB.legDiff) return h2hB.legDiff - h2hA.legDiff;
      }
    }

    if (a.groupRank !== b.groupRank) return a.groupRank - b.groupRank;
    return (a.player.seed_number ?? 9999) - (b.player.seed_number ?? 9999);
  });

  // Identify exact statistical ties requiring organizer resolution
  for (let i = 0; i < candidates.length - 1; i++) {
    const cur = candidates[i];
    const nxt = candidates[i + 1];

    const statsTied =
      Math.abs(cur.winRate - nxt.winRate) < 0.0001 &&
      cur.wins === nxt.wins &&
      Math.abs(cur.legDiffPerMatch - nxt.legDiffPerMatch) < 0.0001 &&
      cur.legDifference === nxt.legDifference &&
      cur.legsFor === nxt.legsFor;

    if (statsTied) {
      const directWinner = matches ? getDirectMatchWinner(cur.player.id, nxt.player.id, matches) : null;
      if (!directWinner) {
        cur.isTiedWithNext = true;
      }
    }
  }

  return candidates;
}

/**
 * Returns a Set of player IDs who currently occupy wildcard spots according to
 * the tournament phase configuration.
 */
export function resolveWildcardPlayerIds(
  standings: GroupStanding[][],
  qualifiersPerGroup: number,
  extraQualifierForLargerGroups = false,
  wildcardCount = 0,
  matches?: MatchStandingRecord[]
): Set<string> {
  if (wildcardCount <= 0) return new Set();
  const ranked = rankWildcardCandidates(standings, qualifiersPerGroup, extraQualifierForLargerGroups, matches);
  return new Set(ranked.slice(0, wildcardCount).map((c) => c.player.id));
}
