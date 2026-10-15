/**
 * Smart Station Allocator (Event-Driven Dartboard Dispatcher)
 * Implements automated station assignment with match priority,
 * double-elimination loser bracket preference, and player rest cooldowns.
 */

import {
  StationBoard,
  TournamentMatchNode,
  AllocatorCandidate,
  StationAllocationResult,
  MatchCalledPayload,
} from '@/types/local-hub';

export interface AllocatorOptions {
  restTimeSeconds?: number; // default: 300s (5 min)
  losersBracketBoost?: number; // default: 100 priority boost
  roundMultiplier?: number; // default: 10 per round depth
}

/**
 * Calculates priority score for a match candidate.
 * Higher priority matches get dispatched to freed stations first.
 */
export function calculateMatchPriority(
  match: TournamentMatchNode,
  options: AllocatorOptions = {}
): number {
  const roundMultiplier = options.roundMultiplier ?? 10;
  const losersBracketBoost = options.losersBracketBoost ?? 100;

  let priority = match.round * roundMultiplier;

  // Double Elimination: Losers bracket matches must progress faster
  // to avoid blocking the Grand Final schedule
  if (match.stage === 'losers') {
    priority += losersBracketBoost;
  }

  // Final / Grand Final gets highest priority
  if (match.stage === 'final' || match.next_match_winner_id === null) {
    priority += 200;
  }

  return priority;
}

/**
 * Evaluates queued matches and filters those whose players are ready and not currently playing.
 */
export function evaluateMatchCandidates(
  pendingMatches: TournamentMatchNode[],
  activePlayingPlayerIds: Set<string>,
  playerLastMatchEndTimes: Map<string, Date>,
  options: AllocatorOptions = {}
): AllocatorCandidate[] {
  const restTimeSeconds = options.restTimeSeconds ?? 300;
  const now = Date.now();

  return pendingMatches.map((match) => {
    // 1. Both players must be present
    if (!match.player1_id || !match.player2_id) {
      return {
        match,
        player1RestRemainingSeconds: 0,
        player2RestRemainingSeconds: 0,
        calculatedPriority: 0,
        isEligible: false,
        ineligibilityReason: 'unpaired',
      };
    }

    // 2. Neither player can be currently playing on another active board
    if (activePlayingPlayerIds.has(match.player1_id)) {
      return {
        match,
        player1RestRemainingSeconds: 0,
        player2RestRemainingSeconds: 0,
        calculatedPriority: 0,
        isEligible: false,
        ineligibilityReason: 'player1_busy',
      };
    }

    if (activePlayingPlayerIds.has(match.player2_id)) {
      return {
        match,
        player1RestRemainingSeconds: 0,
        player2RestRemainingSeconds: 0,
        calculatedPriority: 0,
        isEligible: false,
        ineligibilityReason: 'player2_busy',
      };
    }

    // 2b. Designated referee must not be currently playing on another active board
    if (match.referee_id && activePlayingPlayerIds.has(match.referee_id)) {
      return {
        match,
        player1RestRemainingSeconds: 0,
        player2RestRemainingSeconds: 0,
        calculatedPriority: 0,
        isEligible: false,
        ineligibilityReason: 'referee_busy',
      };
    }

    // 3. Rest cooldown check
    const p1Ended = playerLastMatchEndTimes.get(match.player1_id);
    const p2Ended = playerLastMatchEndTimes.get(match.player2_id);

    const p1RestRemaining = p1Ended
      ? Math.max(0, Math.ceil((p1Ended.getTime() + restTimeSeconds * 1000 - now) / 1000))
      : 0;

    const p2RestRemaining = p2Ended
      ? Math.max(0, Math.ceil((p2Ended.getTime() + restTimeSeconds * 1000 - now) / 1000))
      : 0;

    const basePriority = calculateMatchPriority(match, options);

    // If resting, penalize priority so fully-rested players get called first
    const isResting = p1RestRemaining > 0 || p2RestRemaining > 0;
    const priorityPenalty = (p1RestRemaining + p2RestRemaining) * 0.5;
    const finalPriority = Math.max(0, basePriority - priorityPenalty);

    return {
      match,
      player1RestRemainingSeconds: p1RestRemaining,
      player2RestRemainingSeconds: p2RestRemaining,
      calculatedPriority: finalPriority,
      isEligible: true,
      ineligibilityReason: isResting ? 'rest_cooldown' : undefined,
    };
  });
}

/**
 * Core Allocator Loop:
 * Greedily dispatches highest-priority eligible matches to available idle stations.
 */
export function dispatchIdleStations(
  idleBoards: StationBoard[],
  candidates: AllocatorCandidate[],
  canAssignBoardToMatch?: (board: StationBoard, match: TournamentMatchNode) => boolean
): {
  allocations: StationAllocationResult[];
  remainingIdleBoards: StationBoard[];
  unallocatedCandidates: AllocatorCandidate[];
} {
  // Sort idle boards by board_number ASC
  const availableBoards = [...idleBoards].sort((a, b) => a.board_number - b.board_number);

  // Sort candidates by calculated priority DESC
  const eligibleSorted = candidates
    .filter((c) => c.isEligible)
    .sort((a, b) => b.calculatedPriority - a.calculatedPriority);

  const allocations: StationAllocationResult[] = [];
  const assignedMatchIds = new Set<string>();
  const newlyBusyPlayers = new Set<string>();

  const remainingIdleBoards: StationBoard[] = [];

  for (const board of availableBoards) {
    // Find highest priority match where neither player (nor referee) was just assigned in this batch
    // and which satisfies any custom board matching rules (e.g. group pinning).
    const matchIdx = eligibleSorted.findIndex(
      (c) =>
        !assignedMatchIds.has(c.match.id) &&
        !newlyBusyPlayers.has(c.match.player1_id!) &&
        !newlyBusyPlayers.has(c.match.player2_id!) &&
        (!c.match.referee_id || !newlyBusyPlayers.has(c.match.referee_id)) &&
        (!canAssignBoardToMatch || canAssignBoardToMatch(board, c.match))
    );

    if (matchIdx !== -1) {
      const candidate = eligibleSorted[matchIdx];
      assignedMatchIds.add(candidate.match.id);
      newlyBusyPlayers.add(candidate.match.player1_id!);
      newlyBusyPlayers.add(candidate.match.player2_id!);
      if (candidate.match.referee_id) {
        newlyBusyPlayers.add(candidate.match.referee_id);
      }

      const now = new Date().toISOString();

      allocations.push({
        board_id: board.id,
        board_number: board.board_number,
        assigned_match_id: candidate.match.id,
        player1_id: candidate.match.player1_id!,
        player2_id: candidate.match.player2_id!,
        called_at: now,
      });

      // Remove from candidate pool
      eligibleSorted.splice(matchIdx, 1);
    } else {
      remainingIdleBoards.push(board);
    }
  }

  return {
    allocations,
    remainingIdleBoards,
    unallocatedCandidates: eligibleSorted,
  };
}

/**
 * Creates the realtime WebSocket payload for a MATCH_CALLED broadcast event.
 */
export function createMatchCalledEventPayload(
  allocation: StationAllocationResult,
  player1Nickname: string,
  player2Nickname: string,
  callingTimeoutSeconds: number = 60
): MatchCalledPayload {
  const calledAt = new Date(allocation.called_at);
  const deadlineAt = new Date(calledAt.getTime() + callingTimeoutSeconds * 1000);

  return {
    board_id: allocation.board_id,
    board_number: allocation.board_number,
    match_id: allocation.assigned_match_id,
    player1: {
      id: allocation.player1_id,
      nickname: player1Nickname,
    },
    player2: {
      id: allocation.player2_id,
      nickname: player2Nickname,
    },
    called_at: allocation.called_at,
    deadline_at: deadlineAt.toISOString(),
  };
}
