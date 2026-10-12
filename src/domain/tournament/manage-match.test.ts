import { describe, expect, it } from 'vitest';
import {
  applyLegChange,
  findBoardConflict,
  initialSettlement,
  shortenNickname,
} from './manage-match';
import { matchRow } from './test-fixtures';

const base = { p1Legs: 0, p2Legs: 0, winnerId: null };

describe('initialSettlement', () => {
  it('starts pending matches at 0:0', () => {
    expect(initialSettlement(matchRow({ status: 'pending' }))).toEqual(base);
  });

  it('keeps the stored result of settled matches', () => {
    const m = matchRow({ status: 'completed', player1_legs_won: 3, player2_legs_won: 1, winner_id: 'a' });
    expect(initialSettlement(m)).toEqual({ p1Legs: 3, p2Legs: 1, winnerId: 'a' });
  });
});

describe('applyLegChange', () => {
  const match = { player1_id: 'a', player2_id: 'b' };

  it('selects the editing side as winner when reaching legsToWin', () => {
    expect(applyLegChange(base, 'p1', 2, match, 2)).toEqual({ p1Legs: 2, p2Legs: 0, winnerId: 'a' });
    expect(applyLegChange(base, 'p2', 2, match, 2).winnerId).toBe('b');
  });

  it('keeps the existing winner when nobody has reached legsToWin', () => {
    const s = { p1Legs: 0, p2Legs: 0, winnerId: 'b' };
    expect(applyLegChange(s, 'p1', 1, match, 3).winnerId).toBe('b');
  });

  it('falls back to the other side when it already reached legsToWin', () => {
    const s = { p1Legs: 0, p2Legs: 2, winnerId: null };
    expect(applyLegChange(s, 'p1', 1, match, 2).winnerId).toBe('b');
  });
});

describe('findBoardConflict', () => {
  const matches = [matchRow({ id: 'm1', board_id: 'x' }), matchRow({ id: 'm2', board_id: 'y' })];

  it('ignores the match itself and empty selection', () => {
    expect(findBoardConflict(matches, 'm1', 'x')).toBeNull();
    expect(findBoardConflict(matches, 'm1', '')).toBeNull();
  });

  it('finds another match on the board', () => {
    expect(findBoardConflict(matches, 'm1', 'y')?.id).toBe('m2');
  });
});

describe('shortenNickname', () => {
  it('truncates long names and falls back when missing', () => {
    expect(shortenNickname('Bartholomew', 'P1')).toBe('Barthol…');
    expect(shortenNickname('Bob', 'P1')).toBe('Bob');
    expect(shortenNickname(undefined, 'P1')).toBe('P1');
  });
});
