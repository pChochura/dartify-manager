export interface BoardAssignmentMatch {
  id: string;
  boardId: string | null;
  startedAt: string | null;
}

export interface BoardReassignmentPlan {
  /** Matches that lose their board and return to the queue. */
  matchesToUnassign: string[];
  /** Boards that become idle. */
  boardsToFree: string[];
  /** The match that receives the target board, if any. */
  assignment: { matchId: string; boardId: string; startedAt: string } | null;
  /** Whether queued matches should be offered the boards that were freed. */
  redistribute: boolean;
}

/**
 * Plans moving `match` to `targetBoardId` (or removing its board when null).
 * Any other match occupying the target board is bumped back to the queue.
 */
export function planBoardReassignment(
  match: BoardAssignmentMatch,
  targetBoardId: string | null,
  matchesOnTargetBoard: BoardAssignmentMatch[],
  now: string
): BoardReassignmentPlan {
  const oldBoardId = match.boardId;

  if (!targetBoardId) {
    return {
      matchesToUnassign: [match.id],
      boardsToFree: oldBoardId ? [oldBoardId] : [],
      assignment: null,
      redistribute: true,
    };
  }

  const boardChanged = oldBoardId !== null && oldBoardId !== targetBoardId;
  return {
    matchesToUnassign: matchesOnTargetBoard.filter((m) => m.id !== match.id).map((m) => m.id),
    boardsToFree: boardChanged && oldBoardId ? [oldBoardId] : [],
    assignment: { matchId: match.id, boardId: targetBoardId, startedAt: match.startedAt || now },
    redistribute: boardChanged,
  };
}
