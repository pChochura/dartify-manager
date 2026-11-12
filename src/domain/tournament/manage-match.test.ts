import { describe, expect, it } from 'vitest';
import {
  applyLegChange,
  findBoardConflict,
  hasPlayerPlayedMatches,
  initialSettlement,
  setQuickWinner,
  shortenNickname,
} from './manage-match';
import { matchRow } from './test-fixtures';

const base = { mode: 'score' as const, p1Legs: 0, p2Legs: 0, winnerId: null };

describe('initialSettlement', () => {
  it('starts pending matches at 0:0 with score mode', () => {
    expect(initialSettlement(matchRow({ status: 'pending' }))).toEqual(base);
  });

  it('keeps the stored result of settled matches', () => {
    const m = matchRow({ status: 'completed', player1_legs_won: 3, player2_legs_won: 1, winner_id: 'a' });
    expect(initialSettlement(m)).toEqual({ mode: 'score', p1Legs: 3, p2Legs: 1, winnerId: 'a' });
  });

  it('initializes walkover matches in walkover mode', () => {
    const m = matchRow({ status: 'walkover', player1_legs_won: 0, player2_legs_won: 0, winner_id: 'a' });
    expect(initialSettlement(m)).toEqual({ mode: 'walkover', p1Legs: 0, p2Legs: 0, winnerId: 'a' });
  });
});

describe('applyLegChange', () => {
  const match = { player1_id: 'a', player2_id: 'b' };

  it('selects the editing side as winner when reaching legsToWin', () => {
    expect(applyLegChange(base, 'p1', 2, match, 2)).toEqual({ mode: 'score', p1Legs: 2, p2Legs: 0, winnerId: 'a' });
    expect(applyLegChange(base, 'p2', 2, match, 2).winnerId).toBe('b');
  });

  it('keeps the existing winner when nobody has reached legsToWin', () => {
    const s = { mode: 'score' as const, p1Legs: 0, p2Legs: 0, winnerId: 'b' };
    expect(applyLegChange(s, 'p1', 1, match, 3).winnerId).toBe('b');
  });

  it('falls back to the other side when it already reached legsToWin', () => {
    const s = { mode: 'score' as const, p1Legs: 0, p2Legs: 2, winnerId: null };
    expect(applyLegChange(s, 'p1', 1, match, 2).winnerId).toBe('b');
  });
});

describe('setQuickWinner', () => {
  const match = { player1_id: 'a', player2_id: 'b' };

  it('sets player 1 as winner with legsToWin and caps opponent score', () => {
    const s = { mode: 'score' as const, p1Legs: 0, p2Legs: 3, winnerId: 'b' };
    expect(setQuickWinner(s, 'p1', match, 3)).toEqual({
      mode: 'score',
      p1Legs: 3,
      p2Legs: 2,
      winnerId: 'a',
    });
  });

  it('sets player 2 as winner directly', () => {
    expect(setQuickWinner(base, 'p2', match, 2)).toEqual({
      mode: 'score',
      p1Legs: 0,
      p2Legs: 2,
      winnerId: 'b',
    });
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

describe('hasPlayerPlayedMatches', () => {
  it('returns false when playerId is empty or no matches played', () => {
    expect(hasPlayerPlayedMatches('', [])).toBe(false);
    expect(
      hasPlayerPlayedMatches('p1', [
        matchRow({ id: 'm1', player1_id: 'p1', player2_id: 'p2', status: 'pending' }),
      ])
    ).toBe(false);
  });

  it('returns true if player participated in completed or walkover match', () => {
    expect(
      hasPlayerPlayedMatches('p1', [
        matchRow({ id: 'm1', player1_id: 'p1', player2_id: 'p2', status: 'completed' }),
      ])
    ).toBe(true);

    expect(
      hasPlayerPlayedMatches('p2', [
        matchRow({ id: 'm1', player1_id: 'p1', player2_id: 'p2', status: 'walkover' }),
      ])
    ).toBe(true);
  });

  it('returns true if in-progress match has legs recorded', () => {
    expect(
      hasPlayerPlayedMatches('p1', [
        matchRow({
          id: 'm1',
          player1_id: 'p1',
          player2_id: 'p2',
          status: 'in_progress',
          player1_legs_won: 1,
          player2_legs_won: 0,
        }),
      ])
    ).toBe(true);
  });

  it('returns false for in-progress match with 0 legs if it is the current match being managed', () => {
    expect(
      hasPlayerPlayedMatches(
        'p1',
        [
          matchRow({
            id: 'm1',
            player1_id: 'p1',
            player2_id: 'p2',
            status: 'in_progress',
            player1_legs_won: 0,
            player2_legs_won: 0,
          }),
        ],
        'm1'
      )
    ).toBe(false);
  });

  it('returns true for in-progress match on another board even with 0 legs recorded', () => {
    expect(
      hasPlayerPlayedMatches(
        'p1',
        [
          matchRow({
            id: 'm2',
            player1_id: 'p1',
            player2_id: 'p3',
            status: 'in_progress',
            player1_legs_won: 0,
            player2_legs_won: 0,
          }),
        ],
        'm1'
      )
    ).toBe(true);
  });
});

