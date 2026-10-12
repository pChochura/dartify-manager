import { describe, expect, it } from 'vitest';
import { calculateBracketDimensions, getBracketSeedOrder, getStartingScore } from './bracket-utils';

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
