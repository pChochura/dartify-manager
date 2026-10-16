import { describe, expect, it } from 'vitest';
import { resolveStationState, validateBoardNumber } from './station';

describe('validateBoardNumber', () => {
  it('accepts valid integers within range', () => {
    expect(validateBoardNumber(1)).toBe(1);
    expect(validateBoardNumber('4')).toBe(4);
    expect(validateBoardNumber(' 12 ')).toBe(12);
    expect(validateBoardNumber(32)).toBe(32);
  });

  it('rejects invalid numbers, non-integers and out of bounds', () => {
    expect(validateBoardNumber(0)).toBeNull();
    expect(validateBoardNumber(-1)).toBeNull();
    expect(validateBoardNumber(33)).toBeNull();
    expect(validateBoardNumber(2.5)).toBeNull();
    expect(validateBoardNumber('abc')).toBeNull();
    expect(validateBoardNumber('')).toBeNull();
    expect(validateBoardNumber(null)).toBeNull();
    expect(validateBoardNumber(undefined)).toBeNull();
  });
});

describe('resolveStationState', () => {
  it('returns no_tournament if tournament or board is missing', () => {
    expect(
      resolveStationState({
        hasActiveTournament: false,
        hasBoard: false,
        hasActiveMatch: false,
        isAuthorized: true,
      })
    ).toBe('no_tournament');

    expect(
      resolveStationState({
        hasActiveTournament: true,
        hasBoard: false,
        hasActiveMatch: false,
        isAuthorized: true,
      })
    ).toBe('no_tournament');
  });

  it('returns unauthorized when board exists but device is not yet authorized', () => {
    expect(
      resolveStationState({
        hasActiveTournament: true,
        hasBoard: true,
        hasActiveMatch: false,
        isAuthorized: false,
      })
    ).toBe('unauthorized');
  });

  it('returns active_match when authorized and an active match is assigned', () => {
    expect(
      resolveStationState({
        hasActiveTournament: true,
        hasBoard: true,
        hasActiveMatch: true,
        isAuthorized: true,
      })
    ).toBe('active_match');
  });

  it('returns idle_station when authorized and no active match is assigned', () => {
    expect(
      resolveStationState({
        hasActiveTournament: true,
        hasBoard: true,
        hasActiveMatch: false,
        isAuthorized: true,
      })
    ).toBe('idle_station');
  });
});
