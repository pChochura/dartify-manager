import type { BoardRow, MatchRow } from '@/types/rows';
import { getCallingMatchStatus, type QueueItem } from './board-allocation';

/** Semantic keys only; the UI is responsible for translating them. */
export type AttentionKind = 'overdueCall' | 'idleWithReady' | 'autoAssignPaused';

export interface AttentionItem {
  kind: AttentionKind;
  /** Board number the item refers to (overdueCall). */
  boardNumber?: number;
  /** Elapsed time label, e.g. "3:42" (overdueCall). */
  elapsed?: string;
  /** Number of idle boards / ready matches (idleWithReady). */
  count?: number;
  /** Match the item refers to, if any. */
  matchId?: string;
}

export interface AttentionInput {
  boards: BoardRow[];
  matches: MatchRow[];
  queue: QueueItem[];
  autoAssignBoards: boolean;
  now: Date;
  callTimeoutSeconds?: number;
}

/** Derives the list of exceptions an organizer should act on right now. */
export function buildAttentionItems({
  boards,
  matches,
  queue,
  autoAssignBoards,
  now,
  callTimeoutSeconds = 180,
}: AttentionInput): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const match of matches) {
    const status = getCallingMatchStatus(match, callTimeoutSeconds, now);
    if (!status?.isOverdue) continue;
    const board = boards.find((b) => b.id === status.boardId || b.current_match_id === match.id);
    items.push({
      kind: 'overdueCall',
      matchId: match.id,
      boardNumber: board?.board_number,
      elapsed: status.formattedElapsed,
    });
  }

  const idleCount = boards.filter((b) => b.status === 'idle').length;
  const readyCount = queue.filter((q) => q.status === 'ready').length;
  if (idleCount > 0 && readyCount > 0) {
    items.push({ kind: 'idleWithReady', count: Math.min(idleCount, readyCount) });
  }

  if (!autoAssignBoards) {
    items.push({ kind: 'autoAssignPaused' });
  }

  return items;
}
