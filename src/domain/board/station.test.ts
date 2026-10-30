import { describe, expect, it } from 'vitest';
import {
  cleanStationPairingCode,
  generateStationPairingCode,
  isStationPairingCodeValid,
  resolveStationBinding,
  resolveStationState,
  validateBoardNumber,
} from './station';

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

describe('resolveStationBinding', () => {
  it('prioritizes query tournament over all other params', () => {
    const res = resolveStationBinding({
      queryTournament: 'tourn-123',
      querySlug: 'slug-456',
      queryVenue: 'venue-789',
      cookieVenue: 'cookie-venue',
      userVenueId: 'user-venue',
    });
    expect(res).toEqual({
      venueId: null,
      tournamentId: 'tourn-123',
      slug: null,
      source: 'query_tournament',
    });
  });

  it('prioritizes query slug over venue and cookie params', () => {
    const res = resolveStationBinding({
      querySlug: '/friday-cup-2026',
      queryVenue: 'venue-789',
      cookieVenue: 'cookie-venue',
    });
    expect(res).toEqual({
      venueId: null,
      tournamentId: null,
      slug: 'friday-cup-2026',
      source: 'query_slug',
    });
  });

  it('prioritizes query venue over cookie and user venue', () => {
    const res = resolveStationBinding({
      queryVenue: 'venue-789',
      cookieVenue: 'cookie-venue',
      userVenueId: 'user-venue',
    });
    expect(res).toEqual({
      venueId: 'venue-789',
      tournamentId: null,
      slug: null,
      source: 'query_venue',
    });
  });

  it('falls back to cookie venue when query params are absent', () => {
    const res = resolveStationBinding({
      cookieVenue: 'cookie-venue-abc',
      userVenueId: 'user-venue',
    });
    expect(res).toEqual({
      venueId: 'cookie-venue-abc',
      tournamentId: null,
      slug: null,
      source: 'cookie',
    });
  });

  it('falls back to user venue when no cookie or query param exists', () => {
    const res = resolveStationBinding({
      userVenueId: 'user-venue-xyz',
    });
    expect(res).toEqual({
      venueId: 'user-venue-xyz',
      tournamentId: null,
      slug: null,
      source: 'user',
    });
  });

  it('returns source none when no context is provided (zero-guessing policy)', () => {
    const res = resolveStationBinding({});
    expect(res).toEqual({
      venueId: null,
      tournamentId: null,
      slug: null,
      source: 'none',
    });
  });

  it('supports cookieTournament', () => {
    const res = resolveStationBinding({
      cookieTournament: 't-from-cookie',
      cookieVenue: 'v-from-cookie',
    });
    expect(res).toEqual({
      venueId: null,
      tournamentId: 't-from-cookie',
      slug: null,
      source: 'cookie_tournament',
    });
  });
});

describe('station pairing codes', () => {
  it('generates a clean 4-digit numeric pairing code without SC- prefix', () => {
    const code = generateStationPairingCode();
    expect(code).toMatch(/^\d{4}$/);
    expect(isStationPairingCodeValid(code)).toBe(true);
  });

  it('cleans and canonicalizes station pairing codes', () => {
    expect(cleanStationPairingCode('sc-4x8k')).toBe('4X8K');
    expect(cleanStationPairingCode('4X8K')).toBe('4X8K');
    expect(cleanStationPairingCode('  sc - 4x 8k ')).toBe('4X8K');
    expect(cleanStationPairingCode('4x8k')).toBe('4X8K');
    expect(cleanStationPairingCode('7492')).toBe('7492');
    expect(cleanStationPairingCode('sc-7492')).toBe('7492');
  });

  it('validates pairing code format accurately', () => {
    expect(isStationPairingCodeValid('SC-4X8K')).toBe(true);
    expect(isStationPairingCodeValid('4X8K')).toBe(true);
    expect(isStationPairingCodeValid('sc-4x8k')).toBe(true);
    expect(isStationPairingCodeValid('7492')).toBe(true);
    expect(isStationPairingCodeValid('sc-7492')).toBe(true);
    expect(isStationPairingCodeValid('12')).toBe(false);
    expect(isStationPairingCodeValid('12345')).toBe(false);
    expect(isStationPairingCodeValid('')).toBe(false);
    expect(isStationPairingCodeValid(null)).toBe(false);
    expect(isStationPairingCodeValid(undefined)).toBe(false);
    expect(isStationPairingCodeValid(1234)).toBe(false);
  });
});
