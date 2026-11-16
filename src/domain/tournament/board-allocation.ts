import type { StationBoard, TournamentMatchNode, AllocatorCandidate } from '@/types/local-hub';
import { dispatchIdleStations, evaluateMatchCandidates } from './allocator';
import type { BoardRow, MatchRow } from '@/types/rows';

export interface BoardAllocation {
  boardId: string;
  matchId: string;
}

export type BoardDispatchMode = 'dynamic' | 'group_pinned' | 'manual';

export interface PlanBoardAllocationsOptions {
  restTimeSeconds?: number;
  dispatchMode?: BoardDispatchMode;
  checkRefereeAvailability?: boolean;
  totalBoardsCount?: number;
  streamBoardNumber?: number;
  now?: Date;
  customGroupAssignments?: Record<number, number>;
  /**
   * Numbers of ALL boards available to the tournament (not only idle ones).
   * Group-to-board mapping must be derived from the full set, otherwise it shifts
   * whenever boards become busy and groups land on boards not meant for them.
   */
  allBoardNumbers?: number[];
}

export interface QueueItem {
  matchId: string;
  round: number;
  matchOrder: number;
  groupNumber: number | null;
  stage: 'winners' | 'losers' | 'final';
  player1Id: string | null;
  player2Id: string | null;
  refereeId: string | null;
  status: 'ready' | 'resting' | 'referee_busy' | 'player_busy' | 'unpaired';
  restRemainingSeconds: number;
  calculatedPriority: number;
  suggestedBoardNumber: number | null;
}

export interface CallingMatchStatus {
  matchId: string;
  boardId: string | null;
  elapsedSeconds: number;
  isOverdue: boolean;
  formattedElapsed: string;
}

const DEFAULT_REST_TIME_SECONDS = 300;

/**
 * Determines whether a given board is dedicated to a specific group number.
 * - When boards >= groups: Each group gets floor(B/G) dedicated boards (plus remainder).
 * - When boards < groups: Multiple groups share boards in round-robin sequence.
 */
export function isBoardAssignedToGroup(
  boardNumber: number,
  groupNumber: number,
  totalBoards: number,
  totalGroups: number,
  customGroupAssignments?: Record<number, number>
): boolean {
  if (customGroupAssignments && customGroupAssignments[boardNumber] !== undefined) {
    return customGroupAssignments[boardNumber] === groupNumber;
  }

  if (totalBoards <= 0 || totalGroups <= 0 || groupNumber <= 0 || boardNumber <= 0) {
    return true;
  }

  if (totalBoards >= totalGroups) {
    const base = Math.floor(totalBoards / totalGroups);
    const rem = totalBoards % totalGroups;
    const count = base + (groupNumber <= rem ? 1 : 0);
    const start = (groupNumber - 1) * base + Math.min(groupNumber - 1, rem) + 1;
    const end = start + count - 1;
    return boardNumber >= start && boardNumber <= end;
  }

  // totalBoards < totalGroups: multiple groups mapped round-robin to each board
  const targetBoard = ((groupNumber - 1) % totalBoards) + 1;
  return boardNumber === targetBoard;
}

/** Dispatch mode as applied everywhere: legacy 'dynamic' honours group board pinning. */
export function resolveDispatchMode(mode: string | null | undefined): BoardDispatchMode {
  if (mode === 'manual') return 'manual';
  return 'group_pinned';
}

interface GroupBoardContext {
  allBoardNumbers?: number[];
  totalBoardsCount?: number;
  customGroupAssignments?: Record<number, number>;
}

/**
 * Single source of truth for "is this physical board dedicated to this group?".
 * Custom assignments are keyed by board number; the default layout is derived from the
 * stable, sorted list of all tournament boards so the result never depends on which
 * boards happen to be idle.
 */
export function isBoardNumberAssignedToGroup(
  boardNumber: number,
  groupNumber: number,
  totalGroups: number,
  ctx: GroupBoardContext
): boolean {
  const custom = ctx.customGroupAssignments;
  if (custom && custom[boardNumber] !== undefined) return custom[boardNumber] === groupNumber;

  const numbers =
    ctx.allBoardNumbers && ctx.allBoardNumbers.length > 0
      ? Array.from(new Set(ctx.allBoardNumbers)).sort((a, b) => a - b)
      : Array.from({ length: Math.max(ctx.totalBoardsCount ?? totalGroups, 1) }, (_, i) => i + 1);
  const idx = numbers.indexOf(boardNumber);
  const rank = idx >= 0 ? idx + 1 : boardNumber;
  return isBoardAssignedToGroup(rank, groupNumber, numbers.length, totalGroups);
}

/** Checks whether any eligible match belongs to a group dedicated to this board. */
function hasDedicatedMatchesWaitingForBoard(
  boardNumber: number,
  candidates: AllocatorCandidate[],
  totalGroups: number,
  ctx: GroupBoardContext
): boolean {
  return candidates.some(
    (c) =>
      c.isEligible &&
      c.match.group_number !== null &&
      c.match.group_number !== undefined &&
      isBoardNumberAssignedToGroup(boardNumber, c.match.group_number, totalGroups, ctx)
  );
}

/** Decides which queued matches should be called to which idle boards. */
export function planBoardAllocations(
  idleBoards: BoardRow[],
  allMatches: MatchRow[],
  options?: number | PlanBoardAllocationsOptions
): BoardAllocation[] {
  const optionsObj: PlanBoardAllocationsOptions =
    typeof options === 'number'
      ? { restTimeSeconds: options }
      : options ?? {};

  const dispatchMode = optionsObj.dispatchMode ?? 'dynamic';
  if (dispatchMode === 'manual') return [];
  if (idleBoards.length === 0 || allMatches.length === 0) return [];

  const restTimeSeconds = optionsObj.restTimeSeconds ?? DEFAULT_REST_TIME_SECONDS;
  const activePlayingPlayerIds = new Set<string>();
  const playerLastMatchEndTimes = new Map<string, Date>();

  for (const m of allMatches) {
    if ((m.status === 'in_progress' || m.status === 'calling') && m.board_id) {
      if (m.player1_id) activePlayingPlayerIds.add(m.player1_id);
      if (m.player2_id) activePlayingPlayerIds.add(m.player2_id);
    }
    if ((m.status === 'completed' || m.status === 'walkover') && m.ended_at) {
      const endTime = new Date(m.ended_at);
      for (const playerId of [m.player1_id, m.player2_id]) {
        if (!playerId) continue;
        const prev = playerLastMatchEndTimes.get(playerId);
        if (!prev || endTime > prev) playerLastMatchEndTimes.set(playerId, endTime);
      }
    }
  }

  const pendingMatches = allMatches.filter(
    (m) =>
      m.status === 'pending' &&
      m.player1_id !== null &&
      m.player2_id !== null &&
      !m.board_id &&
      (!m.is_tiebreaker ||
        m.selected_tiebreaker_form === 'golden_leg' ||
        (m.selected_tiebreaker_form as string) === 'single_leg')
  );
  if (pendingMatches.length === 0) return [];

  const matchNodes: TournamentMatchNode[] = pendingMatches.map((m) => ({
    id: m.id,
    tournament_id: m.tournament_id,
    board_id: m.board_id,
    round: m.round,
    match_order: m.match_order,
    group_number: m.group_number,
    referee_id: m.referee_id,
    stage: m.next_match_id === null ? 'final' : 'winners',
    priority: 0,
    player1_id: m.player1_id,
    player2_id: m.player2_id,
    player1_legs_won: m.player1_legs_won,
    player2_legs_won: m.player2_legs_won,
    player1_score: m.player1_score,
    player2_score: m.player2_score,
    current_leg: m.current_leg,
    current_turn_player_id: m.current_turn_player_id,
    status: 'SCHEDULED',
    winner_id: m.winner_id,
    loser_id: null,
    next_match_winner_id: m.next_match_id,
    next_match_winner_slot: m.next_match_slot as 1 | 2 | null,
    next_match_loser_id: null,
    next_match_loser_slot: null,
    called_at: null,
    started_at: m.started_at,
    ended_at: m.ended_at,
  }));

  const stationBoards: StationBoard[] = idleBoards.map((b) => ({
    id: b.id,
    tournament_id: b.tournament_id,
    board_number: b.board_number,
    status: 'IDLE',
    current_match_id: null,
  }));

  const candidates = evaluateMatchCandidates(matchNodes, activePlayingPlayerIds, playerLastMatchEndTimes, {
    restTimeSeconds,
  });

  // Calculate group partition metrics if in group phase
  const distinctGroups = new Set<number>();
  for (const m of allMatches) {
    if (m.group_number !== null && m.group_number !== undefined) {
      distinctGroups.add(m.group_number);
    }
  }
  const totalGroups = distinctGroups.size;

  const groupCtx: GroupBoardContext = {
    allBoardNumbers: optionsObj.allBoardNumbers ?? idleBoards.map((b) => b.board_number),
    totalBoardsCount: optionsObj.totalBoardsCount,
    customGroupAssignments: optionsObj.customGroupAssignments,
  };

  const canAssignBoardToMatch = (board: StationBoard, match: TournamentMatchNode): boolean => {
    // Feature / Stream board reservation (e.g. Board 1)
    if (optionsObj.streamBoardNumber && board.board_number === optionsObj.streamBoardNumber) {
      const otherIdleBoardsExist = idleBoards.some((b) => b.board_number !== optionsObj.streamBoardNumber);
      if (otherIdleBoardsExist && match.stage !== 'final') {
        return false;
      }
    }

    // Group-pinned allocation mode
    if (dispatchMode === 'group_pinned' && totalGroups > 0 && match.group_number !== null && match.group_number !== undefined) {
      const hasDedicatedMatchesWaiting = hasDedicatedMatchesWaitingForBoard(
        board.board_number,
        candidates,
        totalGroups,
        groupCtx
      );
      if (hasDedicatedMatchesWaiting) {
        return isBoardNumberAssignedToGroup(board.board_number, match.group_number, totalGroups, groupCtx);
      }
      // Spillover: If this board has no dedicated eligible matches ready, it can accept any ready group match
      return true;
    }

    return true;
  };

  const { allocations } = dispatchIdleStations(stationBoards, candidates, canAssignBoardToMatch);

  return allocations.map((a) => ({ boardId: a.board_id, matchId: a.assigned_match_id }));
}

/** Previews the upcoming queued matches and their eligibility status for organizer display. */
export function previewNextQueue(
  allMatches: MatchRow[],
  idleBoards: BoardRow[] = [],
  options: PlanBoardAllocationsOptions = {}
): QueueItem[] {
  const restTimeSeconds = options.restTimeSeconds ?? DEFAULT_REST_TIME_SECONDS;
  const now = options.now ?? new Date();

  const activePlayingPlayerIds = new Set<string>();
  const playerLastMatchEndTimes = new Map<string, Date>();

  for (const m of allMatches) {
    if ((m.status === 'in_progress' || m.status === 'calling') && m.board_id) {
      if (m.player1_id) activePlayingPlayerIds.add(m.player1_id);
      if (m.player2_id) activePlayingPlayerIds.add(m.player2_id);
    }
    if ((m.status === 'completed' || m.status === 'walkover') && m.ended_at) {
      const endTime = new Date(m.ended_at);
      for (const playerId of [m.player1_id, m.player2_id]) {
        if (!playerId) continue;
        const prev = playerLastMatchEndTimes.get(playerId);
        if (!prev || endTime > prev) playerLastMatchEndTimes.set(playerId, endTime);
      }
    }
  }

  const pending = allMatches.filter((m) => m.status === 'pending' && !m.board_id);

  const distinctGroups = new Set<number>();
  for (const m of allMatches) {
    if (m.group_number !== null && m.group_number !== undefined) distinctGroups.add(m.group_number);
  }
  const totalGroups = distinctGroups.size;

  const groupCtx: GroupBoardContext = {
    allBoardNumbers: options.allBoardNumbers ?? idleBoards.map((b) => b.board_number),
    totalBoardsCount: options.totalBoardsCount,
    customGroupAssignments: options.customGroupAssignments,
  };
  const allNumbersSorted = Array.from(new Set(groupCtx.allBoardNumbers ?? [])).sort((a, b) => a - b);

  return pending
    .map((m): QueueItem => {
      const isUnpaired = !m.player1_id || !m.player2_id;
      const isP1Busy = Boolean(m.player1_id && activePlayingPlayerIds.has(m.player1_id));
      const isP2Busy = Boolean(m.player2_id && activePlayingPlayerIds.has(m.player2_id));
      const isRefBusy = Boolean(m.referee_id && activePlayingPlayerIds.has(m.referee_id));

      const p1Ended = m.player1_id ? playerLastMatchEndTimes.get(m.player1_id) : undefined;
      const p2Ended = m.player2_id ? playerLastMatchEndTimes.get(m.player2_id) : undefined;
      const p1Rest = p1Ended
        ? Math.max(0, Math.ceil((p1Ended.getTime() + restTimeSeconds * 1000 - now.getTime()) / 1000))
        : 0;
      const p2Rest = p2Ended
        ? Math.max(0, Math.ceil((p2Ended.getTime() + restTimeSeconds * 1000 - now.getTime()) / 1000))
        : 0;
      const maxRest = Math.max(p1Rest, p2Rest);

      let status: QueueItem['status'] = 'ready';
      if (isUnpaired) status = 'unpaired';
      else if (isP1Busy || isP2Busy) status = 'player_busy';
      else if (isRefBusy) status = 'referee_busy';
      else if (maxRest > 0) status = 'resting';

      let suggestedBoardNumber: number | null = null;
      if (options.dispatchMode === 'group_pinned' && m.group_number && totalGroups > 0) {
        if (idleBoards.length > 0) {
          for (const b of idleBoards) {
            if (isBoardNumberAssignedToGroup(b.board_number, m.group_number, totalGroups, groupCtx)) {
              suggestedBoardNumber = b.board_number;
              break;
            }
          }
        }
        if (!suggestedBoardNumber) {
          const pool =
            options.allBoardNumbers && options.allBoardNumbers.length > 0
              ? allNumbersSorted
              : Array.from({ length: options.totalBoardsCount ?? 0 }, (_, i) => i + 1);
          for (const b of pool) {
            if (isBoardNumberAssignedToGroup(b, m.group_number, totalGroups, groupCtx)) {
              suggestedBoardNumber = b;
              break;
            }
          }
        }
      }

      const isGroup = m.group_number !== null && m.group_number !== undefined;
      const stage = m.next_match_id === null ? 'final' : 'winners';
      const basePriority = isGroup
        ? Math.max(10, 200 - m.round * 10 - (m.match_order ?? 1) * 0.1)
        : m.round * 10 + (stage === 'final' ? 200 : 0);
      const calculatedPriority = Math.max(0, basePriority - maxRest * 0.5);

      return {
        matchId: m.id,
        round: m.round,
        matchOrder: m.match_order,
        groupNumber: m.group_number,
        stage,
        player1Id: m.player1_id,
        player2Id: m.player2_id,
        refereeId: m.referee_id,
        status,
        restRemainingSeconds: maxRest,
        calculatedPriority,
        suggestedBoardNumber,
      };
    })
    .sort((a, b) => {
      // Ready matches first, then sorted by calculated priority DESC
      if (a.status === 'ready' && b.status !== 'ready') return -1;
      if (b.status === 'ready' && a.status !== 'ready') return 1;
      if (b.calculatedPriority !== a.calculatedPriority) {
        return b.calculatedPriority - a.calculatedPriority;
      }
      const aIsGroup = a.groupNumber !== null && a.groupNumber !== undefined;
      const bIsGroup = b.groupNumber !== null && b.groupNumber !== undefined;
      if (aIsGroup && bIsGroup) {
        if (a.round !== b.round) return a.round - b.round;
        return a.matchOrder - b.matchOrder;
      }
      if (a.round !== b.round) return b.round - a.round;
      return a.matchOrder - b.matchOrder;
    });
}

/** Calculates calling duration and overdue status for match cards. */
export function getCallingMatchStatus(
  match: MatchRow,
  timeoutSeconds: number = 180,
  now: Date = new Date()
): CallingMatchStatus | null {
  if (match.status !== 'calling') return null;
  const calledTime = match.updated_at ? new Date(match.updated_at).getTime() : now.getTime();
  const elapsed = Math.max(0, Math.floor((now.getTime() - calledTime) / 1000));
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const formattedElapsed = `${mins}:${secs.toString().padStart(2, '0')}`;
  return {
    matchId: match.id,
    boardId: match.board_id,
    elapsedSeconds: elapsed,
    isOverdue: elapsed >= timeoutSeconds,
    formattedElapsed,
  };
}
