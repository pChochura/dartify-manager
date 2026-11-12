import { describe, expect, it } from 'vitest';
import { formatTournamentError } from './formatTournamentError';

describe('formatTournamentError', () => {
  const dummyT = (key: string) => `translated:${key}`;

  it('returns null for null or empty errors', () => {
    expect(formatTournamentError(null, dummyT)).toBeNull();
    expect(formatTournamentError(undefined, dummyT)).toBeNull();
    expect(formatTournamentError('', dummyT)).toBeNull();
  });

  it('translates "Each group needs at least two registered players."', () => {
    const result = formatTournamentError('Each group needs at least two registered players.', dummyT);
    expect(result).toBe('translated:errors.eachGroupNeedsTwoPlayers');
  });

  it('translates semantic code "eachGroupNeedsTwoPlayers"', () => {
    const result = formatTournamentError('eachGroupNeedsTwoPlayers', dummyT);
    expect(result).toBe('translated:errors.eachGroupNeedsTwoPlayers');
  });

  it('translates other engine errors', () => {
    expect(
      formatTournamentError('At least 2 confirmed players are required to start the tournament. Please confirm attendance before starting.', dummyT)
    ).toBe('translated:errors.minConfirmedPlayers');
    expect(
      formatTournamentError('Failed to start tournament.', dummyT)
    ).toBe('translated:errors.failedToStart');
    expect(
      formatTournamentError('MONTHLY_QUOTA_EXCEEDED', dummyT)
    ).toBe('translated:errors.monthlyQuotaExceeded');
    expect(
      formatTournamentError('CONCURRENCY_LIMIT_REACHED', dummyT)
    ).toBe('translated:errors.concurrencyLimitReached');
    expect(
      formatTournamentError('BOARDS_LIMIT_EXCEEDED', dummyT)
    ).toBe('translated:errors.boardLimitExceeded');
  });

  it('falls back to raw message when no mapping exists', () => {
    expect(formatTournamentError('Custom unexpected database error', dummyT)).toBe('Custom unexpected database error');
  });
});
