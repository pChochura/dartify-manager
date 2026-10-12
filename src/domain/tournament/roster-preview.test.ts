import { describe, expect, it } from 'vitest';
import {
  analyzeBulkNames,
  analyzeCapacityThreshold,
  computeRosterStats,
  filterRosterPlayers,
  isNicknameTaken,
} from './roster';

describe('analyzeBulkNames', () => {
  it('dedupes names and flags internal duplicates', () => {
    const a = analyzeBulkNames('Ann, bob\nANN;x', [], 10);
    expect(a.uniqueNames).toEqual(['Ann', 'bob']);
    expect(a.hasInternalDuplicates).toBe(true);
  });

  it('flags conflicts with the existing roster, case-insensitively', () => {
    const a = analyzeBulkNames('Ann, Bob', ['bob'], 10);
    expect(a.conflictsWithExisting).toEqual(['Bob']);
    expect(a.hasInternalDuplicates).toBe(false);
  });

  it('flags capacity overflow', () => {
    expect(analyzeBulkNames('Ann, Bob, Cid', [], 2).exceedsCapacity).toBe(true);
    expect(analyzeBulkNames('Ann, Bob', [], 2).exceedsCapacity).toBe(false);
  });

  it('flags willReachLimit when uniqueNames equals remainingSlots', () => {
    const a = analyzeBulkNames('Ann, Bob', [], 2);
    expect(a.willReachLimit).toBe(true);
    expect(a.exceedsCapacity).toBe(false);

    const b = analyzeBulkNames('Ann', [], 2);
    expect(b.willReachLimit).toBe(false);
  });
});

describe('isNicknameTaken', () => {
  it('ignores case and surrounding whitespace', () => {
    expect(isNicknameTaken(' ANN ', ['ann'])).toBe(true);
    expect(isNicknameTaken('bob', ['ann'])).toBe(false);
  });
});

describe('computeRosterStats and attendance', () => {
  it('computes confirmed, registered, absent, and fee paid counts accurately', () => {
    const players = [
      { id: '1', nickname: 'Alice', check_in_status: 'confirmed', fee_paid: true },
      { id: '2', nickname: 'Bob', check_in_status: 'registered', fee_paid: false },
      { id: '3', nickname: 'Charlie', check_in_status: 'absent', fee_paid: true },
      { id: '4', nickname: 'Dave', checked_in: true, fee_paid: false }, // legacy fallback
    ];

    const stats = computeRosterStats(players, 8);
    expect(stats.total).toBe(4);
    expect(stats.confirmed).toBe(2); // Alice & Dave
    expect(stats.registered).toBe(1); // Bob
    expect(stats.absent).toBe(1); // Charlie
    expect(stats.feePaidCount).toBe(2);
    expect(stats.remainingSlots).toBe(4);
    expect(stats.canStart).toBe(true);
    expect(stats.isFull).toBe(false);
  });
});

describe('analyzeCapacityThreshold', () => {
  it('detects when limit will be reached', () => {
    const res = analyzeCapacityThreshold(10, 6, 16);
    expect(res.willReachLimit).toBe(true);
    expect(res.exceedsCapacity).toBe(false);
    expect(res.remainingAfter).toBe(0);
  });
});

describe('filterRosterPlayers', () => {
  it('filters by status and search query', () => {
    const players = [
      { id: '1', nickname: 'Alice', check_in_status: 'confirmed' },
      { id: '2', nickname: 'Bob', check_in_status: 'registered' },
      { id: '3', nickname: 'Alex', check_in_status: 'registered' },
    ];

    expect(filterRosterPlayers(players, 'all', '')).toHaveLength(3);
    expect(filterRosterPlayers(players, 'confirmed', '')).toHaveLength(1);
    expect(filterRosterPlayers(players, 'registered', 'al')).toHaveLength(1); // Alex only
  });
});

