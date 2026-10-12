import { describe, expect, it } from 'vitest';
import { computeBracketMetrics } from './bracket-metrics';

describe('computeBracketMetrics', () => {
  it('handles exact powers of two', () => {
    expect(computeBracketMetrics(8)).toEqual({ bracketSize: 8, byes: 0, firstRoundMatches: 4 });
  });
  it('computes byes for odd sizes', () => {
    expect(computeBracketMetrics(5)).toEqual({ bracketSize: 8, byes: 3, firstRoundMatches: 1 });
  });
  it('clamps tiny player counts', () => {
    expect(computeBracketMetrics(0).bracketSize).toBe(2);
    expect(computeBracketMetrics(1).firstRoundMatches).toBe(0);
  });
});
