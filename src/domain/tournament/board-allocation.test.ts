import { describe, expect, it } from 'vitest';
import { planBoardAllocations } from './board-allocation';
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

  it('uses each board once for several matches', () => {
    const ms = [
      matchRow({ id: 'm1', player1_id: 'a', player2_id: 'b', next_match_id: 'x' }),
      matchRow({ id: 'm2', player1_id: 'c', player2_id: 'd', next_match_id: 'x' }),
    ];
    const result = planBoardAllocations([boardRow('b1', 1), boardRow('b2', 2)], ms);
    expect(new Set(result.map((r) => r.boardId)).size).toBe(2);
    expect(new Set(result.map((r) => r.matchId)).size).toBe(2);
  });
});
