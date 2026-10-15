import { describe, expect, it } from 'vitest';
import {
  calculateBracketDimensions,
  getBracketSeedOrder,
  getStartingScore,
  resolveMatchGameMode,
  resolveMatchLegsToWin,
} from './bracket-utils';

describe('getStartingScore', () => {
  it('maps game modes to starting scores', () => {
    expect(getStartingScore('301')).toBe(301);
    expect(getStartingScore('501')).toBe(501);
    expect(getStartingScore('701')).toBe(701);
    expect(getStartingScore('1001')).toBe(1001);
    expect(getStartingScore('cricket')).toBe(0);
    expect(getStartingScore('201')).toBe(201);
    expect(getStartingScore('801')).toBe(801);
  });

  it('defaults to 501', () => {
    expect(getStartingScore('unknown')).toBe(501);
    expect(getStartingScore('')).toBe(501);
    expect(getStartingScore('-5')).toBe(501);
  });
});

describe('calculateBracketDimensions', () => {
  it('rejects fewer than two players', () => {
    expect(() => calculateBracketDimensions(1)).toThrow();
  });

  it('computes byes for non power-of-two fields', () => {
    expect(calculateBracketDimensions(6)).toEqual({
      playerCount: 6,
      bracketSize: 8,
      totalRounds: 3,
      byes: 2,
      competingInR1: 4,
      matchesInR1: 4,
    });
  });

  it('has no byes for exact power of two', () => {
    expect(calculateBracketDimensions(8).byes).toBe(0);
  });
});

describe('getBracketSeedOrder', () => {
  it('produces standard seeding', () => {
    expect(getBracketSeedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it('contains every seed exactly once', () => {
    expect([...getBracketSeedOrder(16)].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 16 }, (_, i) => i + 1)
    );
  });
});

describe('resolveMatchGameMode', () => {
  it('prefers explicit override if passed', () => {
    expect(
      resolveMatchGameMode({
        overrideGameMode: '701',
        match: { game_mode: '501' },
        tournament: { game_mode: '301' },
      })
    ).toBe('701');
  });

  it('infers 701 from initial throws even if tournament is 501', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: null },
        tournament: { game_mode: '501' },
        throws: [
          { round_number: 1, score_before: 701 },
          { round_number: 1, score_before: 701 },
          { round_number: 2, score_before: 641 },
        ],
      })
    ).toBe('701');
  });

  it('prefers cricket if match.game_mode is cricket', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: 'cricket' },
        tournament: { game_mode: '501' },
      })
    ).toBe('cricket');
  });

  it('uses match.game_mode when throws are absent', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: '301' },
        tournament: { game_mode: '501' },
        throws: [],
      })
    ).toBe('301');
  });

  it('resolves phase gameMode when match game_mode is absent', () => {
    expect(
      resolveMatchGameMode({
        match: { game_mode: null, phase_index: 1 },
        tournament: {
          game_mode: '501',
          phases: [
            { name: 'Groups', format: 'groups', gameMode: '501' },
            { name: 'Finals', format: 'single_elimination', gameMode: '701' },
          ],
        },
      })
    ).toBe('701');
  });

  it('falls back to tournament game_mode and then 501', () => {
    expect(resolveMatchGameMode({ tournament: { game_mode: '301' } })).toBe('301');
    expect(resolveMatchGameMode({})).toBe('501');
  });
});

describe('resolveMatchLegsToWin', () => {
  it('resolves legs to win through override, match, phase, tournament, fallback', () => {
    expect(resolveMatchLegsToWin({ overrideLegsToWin: 5, match: { legs_to_win: 3 } })).toBe(5);
    expect(resolveMatchLegsToWin({ match: { legs_to_win: 4 } })).toBe(4);
    expect(
      resolveMatchLegsToWin({
        match: { phase_index: 0 },
        tournament: {
          phases: [{ name: 'Phase 1', format: 'groups', legsToWin: 3 }],
          legs_to_win: 2,
        },
      })
    ).toBe(3);
    expect(resolveMatchLegsToWin({ tournament: { legs_to_win: 4 } })).toBe(4);
    expect(resolveMatchLegsToWin({})).toBe(2);
  });
});
