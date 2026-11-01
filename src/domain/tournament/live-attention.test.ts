import { describe, expect, it } from 'vitest';
import { buildAttentionItems } from './live-attention';
import type { QueueItem } from './board-allocation';
import { boardRow, matchRow } from './test-fixtures';

const now = new Date('2026-10-15T12:05:00Z');

const readyItem = (id: string): QueueItem => ({
  matchId: id,
  round: 1,
  matchOrder: 1,
  groupNumber: null,
  stage: 'winners',
  player1Id: 'a',
  player2Id: 'b',
  refereeId: null,
  status: 'ready',
  restRemainingSeconds: 0,
  calculatedPriority: 0,
  suggestedBoardNumber: null,
});

describe('buildAttentionItems', () => {
  it('returns nothing when all is well', () => {
    expect(
      buildAttentionItems({ boards: [boardRow('b1', 1)], matches: [], queue: [], autoAssignBoards: true, now })
    ).toEqual([]);
  });

  it('flags overdue calls with board number and elapsed time', () => {
    const match = matchRow({
      id: 'm1',
      status: 'calling',
      board_id: 'b1',
      updated_at: '2026-10-15T12:01:00Z',
    });
    const items = buildAttentionItems({
      boards: [boardRow('b1', 3)],
      matches: [match],
      queue: [],
      autoAssignBoards: true,
      now,
    });
    expect(items).toEqual([{ kind: 'overdueCall', matchId: 'm1', boardNumber: 3, elapsed: '4:00' }]);
  });

  it('flags idle boards with ready matches and paused auto-assign', () => {
    const items = buildAttentionItems({
      boards: [boardRow('b1', 1), boardRow('b2', 2)],
      matches: [],
      queue: [readyItem('m1')],
      autoAssignBoards: false,
      now,
    });
    expect(items).toEqual([{ kind: 'idleWithReady', count: 1 }, { kind: 'autoAssignPaused' }]);
  });
});
