import { describe, expect, it } from 'vitest';
import {
  planBoardAllocations,
  isBoardAssignedToGroup,
  previewNextQueue,
  getCallingMatchStatus,
  resolveDispatchMode,
} from './board-allocation';
import { boardRow, matchRow } from './test-fixtures';

describe('planBoardAllocations', () => {
  it('returns nothing without idle boards or matches', () => {
    expect(planBoardAllocations([], [matchRow({ player1_id: 'a', player2_id: 'b' })])).toEqual([]);
    expect(planBoardAllocations([boardRow('b1', 1)], [])).toEqual([]);
  });

  it('assigns a ready match to an idle board', () => {
    const m = matchRow({ id: 'm1', player1_id: 'a', player2_id: 'b', next_match_id: 'x' });
    expect(planBoardAllocations([boardRow('b1', 1)], [m])).toEqual([{ boardId: 'b1', matchId: 'm1' }]);
  });

  it('skips unpaired matches and matches with busy players', () => {
    const playing = matchRow({ id: 'p', status: 'in_progress', board_id: 'b9', player1_id: 'a', player2_id: 'c', next_match_id: 'x' });
    const busy = matchRow({ id: 'busy', player1_id: 'a', player2_id: 'd', next_match_id: 'x' });
    const unpaired = matchRow({ id: 'u', player1_id: 'e', player2_id: null, next_match_id: 'x' });
    expect(planBoardAllocations([boardRow('b1', 1)], [playing, busy, unpaired])).toEqual([]);
  });

  it('prefers the later round and does not double-book players', () => {
    const early = matchRow({ id: 'early', round: 1, player1_id: 'a', player2_id: 'b', next_match_id: 'x' });
    const late = matchRow({ id: 'late', round: 3, player1_id: 'c', player2_id: 'd', next_match_id: 'x' });
    const result = planBoardAllocations([boardRow('b1', 1)], [early, late]);
    expect(result).toEqual([{ boardId: 'b1', matchId: 'late' }]);
  });

  it('summons group matches deterministically with earlier round and match order first', () => {
    const r1m1 = matchRow({ id: 'g_r1_m1', group_number: 1, round: 1, match_order: 1, player1_id: 'p1', player2_id: 'p2' });
    const r1m2 = matchRow({ id: 'g_r1_m2', group_number: 1, round: 1, match_order: 2, player1_id: 'p3', player2_id: 'p4' });
    const r2m3 = matchRow({ id: 'g_r2_m3', group_number: 1, round: 2, match_order: 3, player1_id: 'p1', player2_id: 'p3' });
    const result = planBoardAllocations([boardRow('b1', 1)], [r2m3, r1m2, r1m1]);
    expect(result).toEqual([{ boardId: 'b1', matchId: 'g_r1_m1' }]);
  });

  it('uses each board once for several matches', () => {
    const ms = [
      matchRow({ id: 'm1', player1_id: 'a', player2_id: 'b', next_match_id: 'x' }),
      matchRow({ id: 'm2', player1_id: 'c', player2_id: 'd', next_match_id: 'x' }),
    ];
    const result = planBoardAllocations([boardRow('b1', 1), boardRow('b2', 2)], ms);
    expect(new Set(result.map((r) => r.boardId)).size).toBe(2);
    expect(new Set(result.map((r) => r.matchId)).size).toBe(2);
  });

  it('returns nothing when dispatchMode is manual', () => {
    const m = matchRow({ id: 'm1', player1_id: 'a', player2_id: 'b', next_match_id: 'x' });
    expect(planBoardAllocations([boardRow('b1', 1)], [m], { dispatchMode: 'manual' })).toEqual([]);
  });

  it('skips match if designated referee is currently active on another board', () => {
    const activeMatch = matchRow({
      id: 'active',
      status: 'in_progress',
      board_id: 'b1',
      player1_id: 'ref1',
      player2_id: 'p99',
    });
    const pendingWithRef = matchRow({
      id: 'm_ref',
      status: 'pending',
      player1_id: 'p1',
      player2_id: 'p2',
      referee_id: 'ref1',
      next_match_id: 'x',
    });

    const result = planBoardAllocations([boardRow('b2', 2)], [activeMatch, pendingWithRef]);
    expect(result).toEqual([]);
  });

  it('pins group matches to dedicated boards in group_pinned mode', () => {
    const b1 = boardRow('b1', 1);
    const b2 = boardRow('b2', 2);

    const mGroup1 = matchRow({ id: 'm_g1', group_number: 1, player1_id: 'p1', player2_id: 'p2', next_match_id: 'x' });
    const mGroup2 = matchRow({ id: 'm_g2', group_number: 2, player1_id: 'p3', player2_id: 'p4', next_match_id: 'x' });

    // With 2 boards and 2 groups: Board 1 -> Group 1, Board 2 -> Group 2
    const result = planBoardAllocations([b1, b2], [mGroup1, mGroup2], {
      dispatchMode: 'group_pinned',
      totalBoardsCount: 2,
    });

    expect(result).toEqual([
      { boardId: 'b1', matchId: 'm_g1' },
      { boardId: 'b2', matchId: 'm_g2' },
    ]);
  });

  it('allows spillover in group_pinned mode when a board has no remaining matches in its group', () => {
    const b1 = boardRow('b1', 1);
    const mGroup2 = matchRow({ id: 'm_g2', group_number: 2, player1_id: 'p3', player2_id: 'p4', next_match_id: 'x' });

    // Board 1 is idle, but only Group 2 has a pending match. Board 1 should take it as spillover.
    const result = planBoardAllocations([b1], [mGroup2], {
      dispatchMode: 'group_pinned',
      totalBoardsCount: 2,
    });

    expect(result).toEqual([{ boardId: 'b1', matchId: 'm_g2' }]);
  });
});

describe('isBoardAssignedToGroup', () => {
  it('partitions boards equally when boards >= groups', () => {
    // 4 boards, 2 groups -> Group 1 gets boards 1,2; Group 2 gets boards 3,4
    expect(isBoardAssignedToGroup(1, 1, 4, 2)).toBe(true);
    expect(isBoardAssignedToGroup(2, 1, 4, 2)).toBe(true);
    expect(isBoardAssignedToGroup(3, 1, 4, 2)).toBe(false);

    expect(isBoardAssignedToGroup(3, 2, 4, 2)).toBe(true);
    expect(isBoardAssignedToGroup(4, 2, 4, 2)).toBe(true);
  });

  it('round-robins groups when boards < groups', () => {
    // 2 boards, 4 groups -> Board 1 gets Groups 1 & 3; Board 2 gets Groups 2 & 4
    expect(isBoardAssignedToGroup(1, 1, 2, 4)).toBe(true);
    expect(isBoardAssignedToGroup(2, 1, 2, 4)).toBe(false);
    expect(isBoardAssignedToGroup(1, 3, 2, 4)).toBe(true);
    expect(isBoardAssignedToGroup(2, 4, 2, 4)).toBe(true);
  });
});

describe('previewNextQueue', () => {
  it('marks resting and busy players correctly', () => {
    const now = new Date('2026-10-15T12:00:00Z');
    const justFinished = new Date('2026-10-15T11:58:00Z'); // 2 min ago -> 3 min rest remaining

    const matches = [
      matchRow({ id: 'm_done', player1_id: 'p1', player2_id: 'p2', status: 'completed', ended_at: justFinished.toISOString() }),
      matchRow({ id: 'm_active', player1_id: 'p3', player2_id: 'p4', status: 'in_progress', board_id: 'b1' }),
      matchRow({ id: 'm_ready', player1_id: 'p5', player2_id: 'p6', status: 'pending' }),
      matchRow({ id: 'm_resting', player1_id: 'p1', player2_id: 'p7', status: 'pending' }),
      matchRow({ id: 'm_busy', player1_id: 'p3', player2_id: 'p8', status: 'pending' }),
    ];

    const queue = previewNextQueue(matches, [], { now, restTimeSeconds: 300 });

    const readyItem = queue.find((q) => q.matchId === 'm_ready');
    const restingItem = queue.find((q) => q.matchId === 'm_resting');
    const busyItem = queue.find((q) => q.matchId === 'm_busy');

    expect(readyItem?.status).toBe('ready');
    expect(restingItem?.status).toBe('resting');
    expect(restingItem?.restRemainingSeconds).toBeGreaterThan(0);
    expect(busyItem?.status).toBe('player_busy');
  });
});

describe('getCallingMatchStatus', () => {
  it('computes elapsed calling time and overdue status', () => {
    const now = new Date('2026-10-15T12:05:00Z');
    const calledAt = new Date('2026-10-15T12:01:00Z'); // 4 min ago (240s)

    const match = matchRow({
      id: 'm1',
      status: 'calling',
      board_id: 'b1',
      updated_at: calledAt.toISOString(),
    });

    const status = getCallingMatchStatus(match, 180, now);
    expect(status).not.toBeNull();
    expect(status?.elapsedSeconds).toBe(240);
    expect(status?.isOverdue).toBe(true);
    expect(status?.formattedElapsed).toBe('4:00');
  });

  it('returns null for non-calling match', () => {
    const match = matchRow({ id: 'm1', status: 'in_progress' });
    expect(getCallingMatchStatus(match)).toBeNull();
  });
});

describe('group-pinned board mapping stays stable', () => {
  // 4 boards, 2 groups -> boards 1-2 serve group 1, boards 3-4 serve group 2.
  const groupMatches = [
    matchRow({ id: 'g1', group_number: 1, player1_id: 'a', player2_id: 'b', next_match_id: 'x' }),
    matchRow({ id: 'g2', group_number: 2, player1_id: 'c', player2_id: 'd', next_match_id: 'x' }),
  ];

  it('does not move a group onto another group\'s board when only some boards are idle', () => {
    // Only board 3 is idle (boards 1, 2, 4 busy). Idle-only ranking used to make board 3 look
    // like board #1 and hand it group 1; it must stay dedicated to group 2.
    const result = planBoardAllocations([boardRow('b3', 3)], groupMatches, {
      dispatchMode: 'group_pinned',
      allBoardNumbers: [1, 2, 3, 4],
    });
    expect(result).toEqual([{ boardId: 'b3', matchId: 'g2' }]);
  });

  it('respects custom assignments keyed by board number', () => {
    const result = planBoardAllocations([boardRow('b1', 1)], groupMatches, {
      dispatchMode: 'group_pinned',
      allBoardNumbers: [1, 2, 3, 4],
      customGroupAssignments: { 1: 2 },
    });
    expect(result).toEqual([{ boardId: 'b1', matchId: 'g2' }]);
  });

  it('suggests boards from the full board list in the queue preview', () => {
    const queue = previewNextQueue(groupMatches, [boardRow('b3', 3)], {
      dispatchMode: 'group_pinned',
      allBoardNumbers: [1, 2, 3, 4],
    });
    expect(queue.find((q) => q.matchId === 'g1')?.suggestedBoardNumber).toBe(1);
    expect(queue.find((q) => q.matchId === 'g2')?.suggestedBoardNumber).toBe(3);
  });

  it('treats the legacy dynamic mode as group-pinned', () => {
    expect(resolveDispatchMode('dynamic')).toBe('group_pinned');
    expect(resolveDispatchMode('group_pinned')).toBe('group_pinned');
    expect(resolveDispatchMode('manual')).toBe('manual');
    expect(resolveDispatchMode(undefined)).toBe('group_pinned');
  });
});
