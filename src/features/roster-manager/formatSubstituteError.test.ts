import { describe, it, expect } from 'vitest';
import { formatSubstituteError } from './formatSubstituteError';

describe('formatSubstituteError', () => {
  const dummyT = (key: string, values?: Record<string, string | number>) => {
    if (values && values.name) {
      return `${key}:${values.name}`;
    }
    return key;
  };

  it('returns null for null or empty input', () => {
    expect(formatSubstituteError(null, dummyT)).toBeNull();
    expect(formatSubstituteError(undefined, dummyT)).toBeNull();
    expect(formatSubstituteError('', dummyT)).toBeNull();
  });

  it('formats finished match error message and code', () => {
    expect(
      formatSubstituteError('Cannot substitute player: Player was part of a finished match.', dummyT)
    ).toBe('roster.substituteErrorFinishedMatch');
    expect(formatSubstituteError('substituteErrorFinishedMatch', dummyT)).toBe(
      'roster.substituteErrorFinishedMatch'
    );
  });

  it('formats darts thrown error message and code', () => {
    expect(
      formatSubstituteError('Cannot substitute player: Player has already thrown darts in this tournament.', dummyT)
    ).toBe('roster.substituteErrorDartsThrown');
    expect(formatSubstituteError('substituteErrorDartsThrown', dummyT)).toBe(
      'roster.substituteErrorDartsThrown'
    );
  });

  it('formats nickname taken error message with interpolation', () => {
    expect(formatSubstituteError('Nickname "DartMaster" is already taken.', dummyT)).toBe(
      'roster.substituteErrorNicknameTaken:DartMaster'
    );
  });

  it('falls back to raw string when no match found', () => {
    expect(formatSubstituteError('Some unknown network error', dummyT)).toBe(
      'Some unknown network error'
    );
  });
});
