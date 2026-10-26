export const STATION_VENUE_KEY = 'dartify_station_venue';
export const STATION_BOARD_KEY = 'dartify_station_board';
export const STATION_TOURNAMENT_KEY = 'dartify_station_tournament';
export const STATION_STICKY_KEY = 'dartify_station_sticky';

/**
 * Retrieves the persisted venue ID bound to this board station device from localStorage.
 */
export function getStationVenue(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(STATION_VENUE_KEY);
}

/**
 * Retrieves the persisted board number assigned to this station device from localStorage.
 */
export function getStationBoard(): number | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(STATION_BOARD_KEY);
  if (!raw) return null;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

/**
 * Retrieves the full persisted station binding state.
 */
export function getStationBinding(): {
  venueId: string | null;
  boardNumber: number | null;
  tournamentId: string | null;
  isSticky: boolean;
} {
  if (typeof window === 'undefined') {
    return { venueId: null, boardNumber: null, tournamentId: null, isSticky: false };
  }
  return {
    venueId: localStorage.getItem(STATION_VENUE_KEY),
    boardNumber: getStationBoard(),
    tournamentId: localStorage.getItem(STATION_TOURNAMENT_KEY),
    isSticky: localStorage.getItem(STATION_STICKY_KEY) === 'true',
  };
}

/**
 * Persists the venue ID on this station device in localStorage and sets a 1-year cookie
 * so subsequent server requests (SSR) automatically scope to this venue.
 */
export function rememberStationVenue(venueId: string): void {
  if (typeof window === 'undefined') return;
  const clean = venueId.trim();
  if (!clean) return;

  localStorage.setItem(STATION_VENUE_KEY, clean);
  document.cookie = `${STATION_VENUE_KEY}=${encodeURIComponent(clean)}; path=/; max-age=31536000; SameSite=Lax`;
}

/**
 * Persists the board number on this station device.
 */
export function rememberStationBoard(boardNumber: number): void {
  if (typeof window === 'undefined') return;
  if (!Number.isInteger(boardNumber) || boardNumber < 1) return;

  const str = String(boardNumber);
  localStorage.setItem(STATION_BOARD_KEY, str);
  document.cookie = `${STATION_BOARD_KEY}=${encodeURIComponent(str)}; path=/; max-age=31536000; SameSite=Lax`;
}

/**
 * Persists complete station binding (venue, board, optional tournament, and sticky flag).
 */
export function rememberStationBinding(params: {
  venueId?: string | null;
  boardNumber?: number | null;
  tournamentId?: string | null;
  isSticky?: boolean;
}): void {
  if (typeof window === 'undefined') return;

  if (params.venueId) {
    rememberStationVenue(params.venueId);
  }
  if (params.boardNumber) {
    rememberStationBoard(params.boardNumber);
  }
  if (params.tournamentId) {
    const cleanTourn = params.tournamentId.trim();
    localStorage.setItem(STATION_TOURNAMENT_KEY, cleanTourn);
    document.cookie = `${STATION_TOURNAMENT_KEY}=${encodeURIComponent(cleanTourn)}; path=/; max-age=31536000; SameSite=Lax`;
  }
  if (params.isSticky !== undefined) {
    const val = params.isSticky ? 'true' : 'false';
    localStorage.setItem(STATION_STICKY_KEY, val);
    document.cookie = `${STATION_STICKY_KEY}=${val}; path=/; max-age=31536000; SameSite=Lax`;
  }
}

/**
 * Clears the bound venue from localStorage and expires the cookie.
 */
export function forgetStationVenue(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STATION_VENUE_KEY);
  document.cookie = `${STATION_VENUE_KEY}=; path=/; max-age=0; SameSite=Lax`;
}

/**
 * Clears the bound board number from localStorage and expires the cookie.
 */
export function forgetStationBoard(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STATION_BOARD_KEY);
  document.cookie = `${STATION_BOARD_KEY}=; path=/; max-age=0; SameSite=Lax`;
}

/**
 * Clears all station bindings and expires relevant cookies.
 */
export function forgetStationBinding(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STATION_VENUE_KEY);
  localStorage.removeItem(STATION_BOARD_KEY);
  localStorage.removeItem(STATION_TOURNAMENT_KEY);
  localStorage.removeItem(STATION_STICKY_KEY);

  document.cookie = `${STATION_VENUE_KEY}=; path=/; max-age=0; SameSite=Lax`;
  document.cookie = `${STATION_BOARD_KEY}=; path=/; max-age=0; SameSite=Lax`;
  document.cookie = `${STATION_TOURNAMENT_KEY}=; path=/; max-age=0; SameSite=Lax`;
  document.cookie = `${STATION_STICKY_KEY}=; path=/; max-age=0; SameSite=Lax`;
}
