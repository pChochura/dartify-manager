export const MIN_BOARD_NUMBER = 1;
export const MAX_BOARD_NUMBER = 32;

/**
 * Validates and normalizes a board station number.
 * Returns null if the value is not a valid positive integer within allowed bounds.
 */
export function validateBoardNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(num)) return null;
  if (num < MIN_BOARD_NUMBER || num > MAX_BOARD_NUMBER) return null;
  return num;
}

export type StationOperationalState =
  | 'no_tournament'
  | 'unauthorized'
  | 'idle_station'
  | 'active_match';

export interface StationStateContext {
  hasActiveTournament: boolean;
  hasBoard: boolean;
  hasActiveMatch: boolean;
  isAuthorized: boolean;
}

/**
 * Resolves the operational lifecycle state of a venue board station.
 */
export function resolveStationState(ctx: StationStateContext): StationOperationalState {
  if (!ctx.hasActiveTournament || !ctx.hasBoard) {
    return 'no_tournament';
  }
  if (!ctx.isAuthorized) {
    return 'unauthorized';
  }
  if (ctx.hasActiveMatch) {
    return 'active_match';
  }
  return 'idle_station';
}

export type StationBindingSource =
  | 'query_tournament'
  | 'query_slug'
  | 'query_venue'
  | 'cookie'
  | 'user'
  | 'none';

export interface ResolvedStationBinding {
  venueId: string | null;
  tournamentId: string | null;
  slug: string | null;
  source: StationBindingSource;
}

export interface ActiveVenueOption {
  id: string;
  name: string;
  address: string | null;
  activeTournamentName: string | null;
  activeTournamentSlug: string | null;
}

/**
 * Resolves the tournament or venue binding for a board station in strict precedence order.
 * Ensures zero-guessing: if no explicit parameter or saved device binding is available,
 * returns source 'none'.
 */
export function resolveStationBinding(params: {
  queryTournament?: string | null;
  querySlug?: string | null;
  queryVenue?: string | null;
  cookieVenue?: string | null;
  userVenueId?: string | null;
}): ResolvedStationBinding {
  const queryTourn = params.queryTournament?.trim();
  if (queryTourn) {
    return { venueId: null, tournamentId: queryTourn, slug: null, source: 'query_tournament' };
  }

  const querySlug = params.querySlug?.trim().replace(/^\//, '');
  if (querySlug) {
    return { venueId: null, tournamentId: null, slug: querySlug, source: 'query_slug' };
  }

  const queryVenue = params.queryVenue?.trim();
  if (queryVenue) {
    return { venueId: queryVenue, tournamentId: null, slug: null, source: 'query_venue' };
  }

  const cookieVenue = params.cookieVenue?.trim();
  if (cookieVenue) {
    return { venueId: cookieVenue, tournamentId: null, slug: null, source: 'cookie' };
  }

  const userVenue = params.userVenueId?.trim();
  if (userVenue) {
    return { venueId: userVenue, tournamentId: null, slug: null, source: 'user' };
  }

  return { venueId: null, tournamentId: null, slug: null, source: 'none' };
}

