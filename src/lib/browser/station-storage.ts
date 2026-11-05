export const STATION_VENUE_KEY = 'dartify_station_venue';
export const STATION_BOARD_KEY = 'dartify_station_board';
export const STATION_TOURNAMENT_KEY = 'dartify_station_tournament';
export const STATION_STICKY_KEY = 'dartify_station_sticky';
export const STATION_DEVICE_TOKEN_KEY = 'dartify_station_device_token';
export const STATION_SESSION_ID_KEY = 'dartify_station_session_id';
export const STATION_DEVICE_NAME_KEY = 'dartify_station_device_name';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let inMemorySessionId: string | null = null;
let inMemoryDeviceToken: string | null = null;

/**
 * Returns or initializes a persistent device token uniquely identifying this physical screen.
 */
export function getStationDeviceToken(): string {
  if (typeof window === 'undefined') return 'device-ssr';
  try {
    let token = localStorage.getItem(STATION_DEVICE_TOKEN_KEY);
    if (!token) {
      token = generateUuidV4();
      localStorage.setItem(STATION_DEVICE_TOKEN_KEY, token);
      document.cookie = `${STATION_DEVICE_TOKEN_KEY}=${encodeURIComponent(token)}; path=/; max-age=31536000; SameSite=Lax`;
    }
    return token;
  } catch {
    if (!inMemoryDeviceToken) inMemoryDeviceToken = generateUuidV4();
    return inMemoryDeviceToken;
  }
}

/**
 * Returns or initializes a persistent station session UUID identifying this browser tab session.
 * Guarantees a strictly RFC4122 v4 UUID format for compatibility with Postgres UUID column types.
 */
export function getStationSessionId(): string {
  if (typeof window === 'undefined') return '00000000-0000-0000-0000-000000000000';
  try {
    let id = localStorage.getItem(STATION_SESSION_ID_KEY);
    if (!id || !UUID_REGEX.test(id)) {
      id = generateUuidV4();
      localStorage.setItem(STATION_SESSION_ID_KEY, id);
    }
    return id;
  } catch {
    if (!inMemorySessionId) inMemorySessionId = generateUuidV4();
    return inMemorySessionId;
  }
}

/**
 * Retrieves the friendly device name stored on this device, or derives an informative default.
 */
export function getStationDeviceName(): string {
  if (typeof window === 'undefined') return 'Station';
  try {
    const stored = localStorage.getItem(STATION_DEVICE_NAME_KEY);
    if (stored?.trim()) return stored.trim();
  } catch {
    // ignore
  }

  const ua = window.navigator?.userAgent || '';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Tablet|Android/i.test(ua) && !/Mobile/i.test(ua)) return 'Tablet';
  if (/iPhone|Android.*Mobile/i.test(ua)) return 'Mobile Device';
  return 'Station Device';
}

/**
 * Stores a custom friendly name for this scoring station device.
 */
export function setStationDeviceName(name: string): void {
  if (typeof window === 'undefined') return;
  const clean = name.trim();
  if (clean) {
    localStorage.setItem(STATION_DEVICE_NAME_KEY, clean);
  } else {
    localStorage.removeItem(STATION_DEVICE_NAME_KEY);
  }
}

/**
 * Retrieves the persisted venue ID bound to this board station device from localStorage.
 */
export function getStationVenue(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(STATION_VENUE_KEY);
  } catch {
    return null;
  }
}

/**
 * Retrieves the persisted board number assigned to this station device from localStorage.
 */
export function getStationBoard(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STATION_BOARD_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isInteger(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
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
  try {
    return {
      venueId: localStorage.getItem(STATION_VENUE_KEY),
      boardNumber: getStationBoard(),
      tournamentId: localStorage.getItem(STATION_TOURNAMENT_KEY),
      isSticky: localStorage.getItem(STATION_STICKY_KEY) === 'true',
    };
  } catch {
    return { venueId: null, boardNumber: null, tournamentId: null, isSticky: false };
  }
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
