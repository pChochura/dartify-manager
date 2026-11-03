import type { BoardRow, MatchRow, PlayerRow } from '@/types/rows';
import { isBoardNumberAssignedToGroup, previewNextQueue, type BoardDispatchMode } from '@/domain/tournament/board-allocation';

export interface NextStationMatchResult {
  matchId: string;
  round: number;
  matchOrder: number;
  groupNumber: number | null;
  stage: 'winners' | 'losers' | 'final';
  player1Name: string | null;
  player2Name: string | null;
  player1Id: string | null;
  player2Id: string | null;
  refereeName?: string | null;
  refereeId?: string | null;
  status: 'ready' | 'resting' | 'waiting_opponent' | 'unpaired' | 'player_busy';
  busyPlayerName?: string | null;
  restRemainingSeconds: number;
  isPinnedToBoard: boolean;
}

export interface ResolveNextStationMatchOptions {
  dispatchMode?: BoardDispatchMode;
  totalBoardsCount?: number;
  /** Numbers of all tournament boards; keeps group-board mapping stable. */
  allBoardNumbers?: number[];
  customGroupAssignments?: Record<number, number>;
  now?: Date;
  restTimeSeconds?: number;
}

/**
 * Resolves the next upcoming match and player pair scheduled or predicted for a specific station/board.
 *
 * Evaluation hierarchy:
 * 1. Explicitly pinned match assigned to this board (`board_id === board.id` and status === 'pending')
 * 2. Group-pinned dispatch mode: next pending match in the group dedicated to this board
 * 3. Dynamic dispatch queue: top pending candidate from the tournament queue
 */
export function resolveNextStationMatch(
  board: Pick<BoardRow, 'id' | 'board_number'>,
  currentMatchId: string | null | undefined,
  allMatches: MatchRow[],
  playerMap: Map<string, Pick<PlayerRow, 'id' | 'nickname'>>,
  options: ResolveNextStationMatchOptions = {}
): NextStationMatchResult | null {
  if (!allMatches || allMatches.length === 0) return null;

  const now = options.now ?? new Date();
  const restTime = options.restTimeSeconds ?? 300;
  const dispatchMode = options.dispatchMode ?? 'dynamic';

  // Active players currently participating in an ongoing match on any board
  const activePlayingPlayerIds = new Set<string>();
  for (const m of allMatches) {
    if ((m.status === 'in_progress' || m.status === 'calling') && m.board_id && m.id !== currentMatchId) {
      if (m.player1_id) activePlayingPlayerIds.add(m.player1_id);
      if (m.player2_id) activePlayingPlayerIds.add(m.player2_id);
    }
  }

  const isMatchPlayable = (m: MatchRow) =>
    Boolean(
      m.player1_id &&
      m.player2_id &&
      !activePlayingPlayerIds.has(m.player1_id) &&
      !activePlayingPlayerIds.has(m.player2_id)
    );

  // 1. Look for an explicitly assigned pending match on this board (excluding current match)
  const explicitlyPinned = allMatches
    .filter(
      (m) =>
        m.board_id === board.id &&
        m.id !== currentMatchId &&
        m.status === 'pending'
    )
    .sort((a, b) => a.round - b.round || a.match_order - b.match_order);

  // If any explicitly pinned match is playable (both players free), prioritize it
  let targetMatch: MatchRow | null = explicitlyPinned.find(isMatchPlayable) ?? explicitlyPinned[0] ?? null;
  let isPinned = Boolean(targetMatch);

  // 2. If no explicitly pinned match, check group-pinned dispatch
  if (!targetMatch && dispatchMode === 'group_pinned') {
    const distinctGroups = new Set<number>();
    for (const m of allMatches) {
      if (m.group_number !== null && m.group_number !== undefined) {
        distinctGroups.add(m.group_number);
      }
    }
    const totalGroups = distinctGroups.size;

    const eligibleGroupMatches = allMatches
      .filter((m) => {
        if (m.status !== 'pending' || m.id === currentMatchId || m.board_id) return false;
        if (m.group_number === null || m.group_number === undefined) return false;
        return isBoardNumberAssignedToGroup(board.board_number, m.group_number, totalGroups, {
          allBoardNumbers: options.allBoardNumbers,
          totalBoardsCount: options.totalBoardsCount,
          customGroupAssignments: options.customGroupAssignments,
        });
      })
      .sort((a, b) => a.round - b.round || a.match_order - b.match_order);

    if (eligibleGroupMatches.length > 0) {
      // Prioritize playable match in the group where neither player is busy
      targetMatch = eligibleGroupMatches.find(isMatchPlayable) ?? eligibleGroupMatches[0];
      isPinned = true;
    }
  }

  // 3. Fallback to general pending queue (dynamic dispatch)
  if (!targetMatch) {
    const queue = previewNextQueue(allMatches, [], {
      restTimeSeconds: restTime,
      now,
      dispatchMode,
      totalBoardsCount: options.totalBoardsCount,
      allBoardNumbers: options.allBoardNumbers,
      customGroupAssignments: options.customGroupAssignments,
    });

    const readyCandidate = queue.find((item) => item.matchId !== currentMatchId && item.status === 'ready');
    const restingCandidate = queue.find((item) => item.matchId !== currentMatchId && item.status === 'resting');
    const candidate = readyCandidate ?? restingCandidate ?? queue.find((item) => item.matchId !== currentMatchId);

    if (candidate) {
      targetMatch = allMatches.find((m) => m.id === candidate.matchId) ?? null;
    }

    if (!targetMatch) {
      const fallbackPending = allMatches
        .filter((m) => m.status === 'pending' && m.id !== currentMatchId)
        .sort((a, b) => a.round - b.round || a.match_order - b.match_order);
      targetMatch = fallbackPending.find(isMatchPlayable) ?? fallbackPending[0] ?? null;
    }
  }

  if (!targetMatch) return null;

  const p1 = targetMatch.player1_id ? playerMap.get(targetMatch.player1_id) : null;
  const p2 = targetMatch.player2_id ? playerMap.get(targetMatch.player2_id) : null;
  const ref = targetMatch.referee_id ? playerMap.get(targetMatch.referee_id) : null;

  const p1Name = p1?.nickname ?? null;
  const p2Name = p2?.nickname ?? null;
  const refName = ref?.nickname ?? null;

  const isUnpaired = !targetMatch.player1_id || !targetMatch.player2_id;
  const isP1Busy = Boolean(targetMatch.player1_id && activePlayingPlayerIds.has(targetMatch.player1_id));
  const isP2Busy = Boolean(targetMatch.player2_id && activePlayingPlayerIds.has(targetMatch.player2_id));
  const isPlayerBusy = isP1Busy || isP2Busy;

  let status: NextStationMatchResult['status'] = 'ready';
  if (isUnpaired) {
    status = 'unpaired';
  } else if (isPlayerBusy) {
    status = 'player_busy';
  }

  const busyPlayerName = isP1Busy ? p1Name : isP2Busy ? p2Name : null;

  return {
    matchId: targetMatch.id,
    round: targetMatch.round,
    matchOrder: targetMatch.match_order,
    groupNumber: targetMatch.group_number,
    stage: targetMatch.next_match_id === null ? 'final' : 'winners',
    player1Name: p1Name,
    player2Name: p2Name,
    player1Id: targetMatch.player1_id,
    player2Id: targetMatch.player2_id,
    refereeName: refName,
    refereeId: targetMatch.referee_id,
    status,
    busyPlayerName,
    restRemainingSeconds: 0,
    isPinnedToBoard: isPinned,
  };
}
