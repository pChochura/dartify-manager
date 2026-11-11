import { describe, it, expect, vi } from 'vitest';
import { shouldPollNakkaData } from './useNakkaEphemeralCache';

describe('shouldPollNakkaData', () => {
  it('returns true when data is null (initial load state)', () => {
    expect(shouldPollNakkaData(null)).toBe(true);
  });

  it('returns true when tournament is actively in_progress', () => {
    expect(shouldPollNakkaData({ status: 'in_progress', isCompleted: false })).toBe(true);
    expect(shouldPollNakkaData({ data: { status: 'in_progress', isCompleted: false } })).toBe(true);
  });

  it('returns false when tournament is completed', () => {
    expect(shouldPollNakkaData({ status: 'completed', isCompleted: true })).toBe(false);
    expect(shouldPollNakkaData({ data: { status: 'completed', isCompleted: true } })).toBe(false);
    expect(shouldPollNakkaData({ status: 'completed' })).toBe(false);
    expect(shouldPollNakkaData({ isCompleted: true })).toBe(false);
  });

  it('returns false when tournament is not in_progress (e.g. cancelled or drafted)', () => {
    expect(shouldPollNakkaData({ status: 'open' })).toBe(false);
    expect(shouldPollNakkaData({ status: 'cancelled' })).toBe(false);
  });

  it('respects custom predicate function when provided', () => {
    const customPredicate = vi.fn((data: unknown) => (data as { customCheck?: boolean })?.customCheck === true);

    expect(shouldPollNakkaData({ customCheck: true }, customPredicate)).toBe(true);
    expect(shouldPollNakkaData({ customCheck: false }, customPredicate)).toBe(false);
    expect(customPredicate).toHaveBeenCalledTimes(2);
  });
});
