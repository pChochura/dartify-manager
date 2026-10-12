import { describe, expect, it } from 'vitest';
import { analyzeBulkNames, isNicknameTaken } from './roster';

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

  it('returns an empty analysis for blank input', () => {
    expect(analyzeBulkNames('  ', [], 5).uniqueNames).toEqual([]);
  });
});

describe('isNicknameTaken', () => {
  it('ignores case and surrounding whitespace', () => {
    expect(isNicknameTaken(' ANN ', ['ann'])).toBe(true);
    expect(isNicknameTaken('bob', ['ann'])).toBe(false);
  });
});
