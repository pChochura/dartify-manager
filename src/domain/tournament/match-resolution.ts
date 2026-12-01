import { err, ok, type Result } from '@/lib/result';
import { getStartingScore } from './bracket-utils';
import type { MatchRow } from '@/types/rows';

export interface MatchResolution {
  type: 'settle' | 'reset' | 'reopen';
  winnerId?: string;
  status?: 'completed' | 'walkover';
  player1LegsWon?: number;
  player2LegsWon?: number;
  keepBoard?: boolean;
}

export interface MatchResolutionPlan {
  matchUpdates: Map<string, Partial<MatchRow>>;
  boardsToFree: Set<string>;
}

export interface PlanMatchResolutionInput {
  tournamentGameMode: string;
  hasReferees?: boolean;
  matches: MatchRow[];
  matchId: string;
  resolution: MatchResolution;
  now: string;
}

export interface EffectiveMatchScore {
  player1Legs: number;
  player2Legs: number;
  isWalkover: boolean;
}

/**
 * Returns effective legs won for both players in a match, resolving official walkover
 * shutout scores (legs_to_win : 0) if the match was settled as a walkover.
 */
export function getEffectiveMatchLegs(match: {
  status: string | null;
  winner_id?: string | null;
  player1_id?: string | null;
  player2_id?: string | null;
  player1_legs_won?: number | null;
  player2_legs_won?: number | null;
  legs_to_win?: number | null;
}): EffectiveMatchScore {
  const isWalkover = match.status === 'walkover';
  let p1Legs = match.player1_legs_won ?? 0;
  let p2Legs = match.player2_legs_won ?? 0;

  if (isWalkover && p1Legs === 0 && p2Legs === 0) {
    const defaultLegs = match.legs_to_win && match.legs_to_win > 0 ? match.legs_to_win : 1;
    if (match.winner_id && match.player1_id && match.winner_id === match.player1_id) {
      p1Legs = defaultLegs;
      p2Legs = 0;
    } else if (match.winner_id && match.player2_id && match.winner_id === match.player2_id) {
      p1Legs = 0;
      p2Legs = defaultLegs;
    }
  }

  return {
    player1Legs: p1Legs,
    player2Legs: p2Legs,
    isWalkover,
  };
}

const getOutcome = (match: MatchRow, isLoser: boolean): string | null => {
  if (!match.winner_id) return null;
  if (!isLoser) return match.winner_id;
  if (!match.player1_id || !match.player2_id) return null;
  return match.winner_id === match.player1_id ? match.player2_id : match.player1_id;
};

function assignNextMatchRefereeIfEligible(
  source: MatchRow,
  sourceWinnerId: string | null,
  matchMap: Map<string, MatchRow>,
  matchUpdates: Map<string, Partial<MatchRow>>,
  now: string,
  hasReferees: boolean
) {
  if (!hasReferees || !source.next_match_id || source.next_loser_match_id) return;
  const loserId =
    source.player1_id && source.player2_id
      ? (sourceWinnerId === source.player1_id ? source.player2_id : source.player1_id)
      : null;
  if (!loserId) return;

  const parentMatch = matchMap.get(source.next_match_id);
  if (!parentMatch || parentMatch.referee_id) return;
  if (parentMatch.player1_id === loserId || parentMatch.player2_id === loserId) return;

  parentMatch.referee_id = loserId;
  matchUpdates.set(parentMatch.id, {
    ...(matchUpdates.get(parentMatch.id) || {}),
    referee_id: loserId,
    updated_at: now,
  });
}

function clearNextMatchRefereeIfAssignedBySource(
  source: MatchRow,
  originalWinnerId: string | null,
  matchMap: Map<string, MatchRow>,
  matchUpdates: Map<string, Partial<MatchRow>>,
  now: string
) {
  if (!source.next_match_id) return;
  const loserId =
    source.player1_id && source.player2_id
      ? (originalWinnerId === source.player1_id ? source.player2_id : source.player1_id)
      : null;
  if (!loserId) return;

  const parentMatch = matchMap.get(source.next_match_id);
  if (!parentMatch || parentMatch.referee_id !== loserId) return;

  parentMatch.referee_id = null;
  matchUpdates.set(parentMatch.id, {
    ...(matchUpdates.get(parentMatch.id) || {}),
    referee_id: null,
    updated_at: now,
  });
}

/**
 * Computes every change needed to settle, reset, or reopen a match, cascading participant changes
 * through later bracket matches (clearing downstream slots, freeing boards).
 */
export function planMatchResolution(input: PlanMatchResolutionInput): Result<MatchResolutionPlan> {
  const { tournamentGameMode, hasReferees = true, matches, matchId, resolution, now } = input;

  if (matches.length === 0) return err('not_found', 'Failed to fetch tournament matches.');

  const matchMap = new Map<string, MatchRow>(matches.map((m) => [m.id, { ...m }]));
  const originalMatchMap = new Map<string, MatchRow>(matches.map((m) => [m.id, { ...m }]));
  const targetMatch = matchMap.get(matchId);
  if (!targetMatch) return err('not_found', 'Match not found.');

  const startingScore = getStartingScore(targetMatch.game_mode || tournamentGameMode);

  const latestPhaseIndex = Math.max(...matches.map((match) => match.phase_index ?? 0));
  if ((targetMatch.phase_index ?? 0) < latestPhaseIndex) {
    return err('invalid_state', 'Completed tournament phases are locked after the next phase begins.');
  }
  if (targetMatch.status === 'bye') return err('invalid_state', 'Bye matches cannot be edited.');

  if (resolution.type === 'settle') {
    if (!resolution.winnerId) return err('invalid_input', 'Winner ID is required.');
    if (resolution.winnerId !== targetMatch.player1_id && resolution.winnerId !== targetMatch.player2_id) {
      return err('invalid_input', 'Winner must be one of the match players.');
    }
  }

  if (resolution.type === 'reopen') {
    if (targetMatch.status !== 'completed' && targetMatch.status !== 'walkover') {
      return err('invalid_state', 'Only completed or walkover matches can be reopened.');
    }

    // Eligibility Guard: Block reopening if the downstream match has already started playing or finished
    const downstreamIds = [targetMatch.next_match_id, targetMatch.next_loser_match_id].filter(Boolean) as string[];
    for (const downstreamId of downstreamIds) {
      const downstreamMatch = matchMap.get(downstreamId);
      if (downstreamMatch && (downstreamMatch.status === 'in_progress' || downstreamMatch.status === 'completed' || downstreamMatch.status === 'walkover')) {
        return err('invalid_state', 'Cannot reopen match: The subsequent match in the bracket has already started or completed.');
      }
    }
  }

  const boardsToFree = new Set<string>();
  const matchUpdates = new Map<string, Partial<MatchRow>>();
  const newWinnerId = resolution.type === 'settle' ? resolution.winnerId! : null;

  const keepBoard = resolution.type === 'reset' && Boolean(resolution.keepBoard);
  if (targetMatch.board_id && !keepBoard) boardsToFree.add(targetMatch.board_id);

  if (resolution.type === 'settle') {
    const isWalkover = resolution.status === 'walkover';
    const defaultWinLegs = targetMatch.legs_to_win && targetMatch.legs_to_win > 0 ? targetMatch.legs_to_win : 1;

    let defaultP1Legs = targetMatch.player1_legs_won ?? 0;
    let defaultP2Legs = targetMatch.player2_legs_won ?? 0;
    if (isWalkover && defaultP1Legs === 0 && defaultP2Legs === 0) {
      if (newWinnerId === targetMatch.player1_id) {
        defaultP1Legs = defaultWinLegs;
        defaultP2Legs = 0;
      } else if (newWinnerId === targetMatch.player2_id) {
        defaultP1Legs = 0;
        defaultP2Legs = defaultWinLegs;
      }
    }

    const targetUpdate: Partial<MatchRow> = {
      status: resolution.status || 'completed',
      winner_id: newWinnerId,
      player1_legs_won: resolution.player1LegsWon ?? defaultP1Legs,
      player2_legs_won: resolution.player2LegsWon ?? defaultP2Legs,
      board_id: null,
      ended_at: now,
      updated_at: now,
    };
    matchUpdates.set(targetMatch.id, targetUpdate);
    targetMatch.winner_id = newWinnerId;
    targetMatch.status = targetUpdate.status!;
    targetMatch.player1_legs_won = targetUpdate.player1_legs_won!;
    targetMatch.player2_legs_won = targetUpdate.player2_legs_won!;
    targetMatch.board_id = null;
    if (originalMatchMap.get(targetMatch.id)!.winner_id) {
      clearNextMatchRefereeIfAssignedBySource(
        targetMatch,
        originalMatchMap.get(targetMatch.id)!.winner_id,
        matchMap,
        matchUpdates,
        now
      );
    }
    assignNextMatchRefereeIfEligible(targetMatch, newWinnerId, matchMap, matchUpdates, now, hasReferees);
  } else if (resolution.type === 'reopen') {
    const targetUpdate: Partial<MatchRow> = {
      status: 'in_progress',
      winner_id: null,
      ended_at: null,
      updated_at: now,
    };
    matchUpdates.set(targetMatch.id, targetUpdate);
    targetMatch.winner_id = null;
    targetMatch.status = 'in_progress';
    clearNextMatchRefereeIfAssignedBySource(targetMatch, originalMatchMap.get(targetMatch.id)!.winner_id, matchMap, matchUpdates, now);
  } else {
    const nextLeaseEpoch = (targetMatch.station_lease_epoch ?? 1) + 1;
    matchUpdates.set(targetMatch.id, {
      status: keepBoard ? 'in_progress' : 'pending',
      winner_id: null,
      player1_legs_won: 0,
      player2_legs_won: 0,
      player1_score: startingScore,
      player2_score: startingScore,
      current_leg: 1,
      current_turn_player_id: targetMatch.player1_id || null,
      board_id: keepBoard ? targetMatch.board_id : null,
      started_at: keepBoard ? (targetMatch.started_at || now) : null,
      ended_at: null,
      station_lease_epoch: nextLeaseEpoch,
      station_version: 0,
      ...(keepBoard ? {} : { station_session_id: null, active_station_name: null }),
      updated_at: now,
    });
    targetMatch.winner_id = null;
    targetMatch.status = keepBoard ? 'in_progress' : 'pending';
    targetMatch.station_lease_epoch = nextLeaseEpoch;
    targetMatch.station_version = 0;
    if (!keepBoard) {
      targetMatch.board_id = null;
    }
    clearNextMatchRefereeIfAssignedBySource(targetMatch, originalMatchMap.get(targetMatch.id)!.winner_id, matchMap, matchUpdates, now);
  }

  const outcomeQueue = [targetMatch];
  const visited = new Set<string>();
  while (outcomeQueue.length > 0) {
    const source = outcomeQueue.shift()!;
    if (visited.has(source.id)) continue;
    visited.add(source.id);

    const originalSource = originalMatchMap.get(source.id)!;
    const edges = [
      { matchId: source.next_match_id, slot: source.next_match_slot, isLoser: false },
      { matchId: source.next_loser_match_id, slot: source.next_loser_match_slot, isLoser: true },
    ];

    for (const edge of edges) {
      if (!edge.matchId || (edge.slot !== 1 && edge.slot !== 2)) continue;
      const parentMatch = matchMap.get(edge.matchId);
      const originalParent = originalMatchMap.get(edge.matchId);
      if (!parentMatch || !originalParent) continue;

      const priorPlayerId = getOutcome(originalSource, edge.isLoser);
      const nextPlayerId = getOutcome(source, edge.isLoser);
      const currentSlotPlayerId = edge.slot === 1 ? parentMatch.player1_id : parentMatch.player2_id;
      if (currentSlotPlayerId !== priorPlayerId && !matchUpdates.has(parentMatch.id)) continue;
      if (currentSlotPlayerId === nextPlayerId) continue;

      const oldParentWinnerId = parentMatch.winner_id;
      const newPlayer1Id = edge.slot === 1 ? nextPlayerId : parentMatch.player1_id;
      const newPlayer2Id = edge.slot === 2 ? nextPlayerId : parentMatch.player2_id;
      if (parentMatch.board_id) boardsToFree.add(parentMatch.board_id);
      const parentStartingScore = getStartingScore(parentMatch.game_mode || tournamentGameMode);

      const shouldClearReferee =
        parentMatch.referee_id &&
        (parentMatch.referee_id === newPlayer1Id || parentMatch.referee_id === newPlayer2Id);

      if (shouldClearReferee) {
        parentMatch.referee_id = null;
      }

      matchUpdates.set(parentMatch.id, {
        ...(matchUpdates.get(parentMatch.id) || {}),
        player1_id: newPlayer1Id,
        player2_id: newPlayer2Id,
        ...(shouldClearReferee ? { referee_id: null } : {}),
        player1_legs_won: 0,
        player2_legs_won: 0,
        player1_score: parentStartingScore,
        player2_score: parentStartingScore,
        current_leg: 1,
        current_turn_player_id: newPlayer1Id && newPlayer2Id ? newPlayer1Id : newPlayer1Id || newPlayer2Id,
        board_id: null,
        status: 'pending',
        winner_id: null,
        ended_at: null,
        updated_at: now,
      });
      parentMatch.player1_id = newPlayer1Id;
      parentMatch.player2_id = newPlayer2Id;
      parentMatch.winner_id = null;
      parentMatch.board_id = null;
      parentMatch.status = 'pending';
      if (oldParentWinnerId) {
        clearNextMatchRefereeIfAssignedBySource(parentMatch, originalParent.winner_id, matchMap, matchUpdates, now);
        outcomeQueue.push(parentMatch);
      }
    }
  }

  // The grand final only needs a reset match when the lower-bracket finalist wins.
  if (
    targetMatch.next_match_id &&
    targetMatch.next_match_id === targetMatch.next_loser_match_id
  ) {
    const resetMatch = matchMap.get(targetMatch.next_match_id);
    if (resetMatch) {
      const isResetNeeded = resolution.type === 'settle' && resolution.winnerId === targetMatch.player2_id;
      matchUpdates.set(resetMatch.id, {
        ...(matchUpdates.get(resetMatch.id) || {}),
        status: isResetNeeded ? 'pending' : 'cancelled',
        winner_id: null,
        updated_at: now,
      });
    }
  }

  return ok({ matchUpdates, boardsToFree });
}
