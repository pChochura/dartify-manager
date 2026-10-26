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

/**
 * Generates an ephemeral 4-character pairing code for a board station.
 * Uses unambiguous uppercase alphanumeric characters (excluding confusing 0, O, 1, I).
 */
export function generateStationPairingCode(random: () => number = Math.random): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let randomStr = '';
  for (let i = 0; i < 4; i++) {
    randomStr += chars.charAt(Math.floor(random() * chars.length));
  }
  return randomStr;
}

/**
 * Cleans and formats a station pairing code into 4 uppercase characters.
 * Tolerates legacy "SC-" prefix or random whitespace/hyphens if pasted.
 */
export function cleanStationPairingCode(code: string): string {
  const raw = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (raw.startsWith('SC') && raw.length === 6) {
    return raw.slice(2);
  }
  return raw.slice(0, 4);
}

/**
 * Validates whether a pairing code matches the expected station pairing format (4 characters).
 */
export function isStationPairingCodeValid(code: unknown): boolean {
  if (typeof code !== 'string') return false;
  const cleaned = cleanStationPairingCode(code);
  return /^[2-9A-Z]{4}$/.test(cleaned);
}

export interface StationPairingPayload {
  pairingCode: string;
  tournamentId: string;
  tournamentName: string;
  boardNumber: number;
  boardId?: string;
  authToken: string;
  organizerId: string;
  venueName?: string | null;
  slug?: string | null;
}

export interface PairingTournamentBoard {
  id: string;
  board_number: number;
  status: string;
}

export interface PairingActiveTournament {
  id: string;
  name: string;
  public_slug: string | null;
  status: string;
  boards_count: number;
  boards: PairingTournamentBoard[];
  activeMatches: {
    board_id: string | null;
    player1_name?: string;
    player2_name?: string;
    status: string;
  }[];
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
  | 'cookie_tournament'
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
  cookieTournament?: string | null;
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

  const cookieTourn = params.cookieTournament?.trim();
  if (cookieTourn) {
    return { venueId: null, tournamentId: cookieTourn, slug: null, source: 'cookie_tournament' };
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

