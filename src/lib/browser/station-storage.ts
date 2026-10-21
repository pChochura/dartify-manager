export const STATION_VENUE_KEY = 'dartify_station_venue';

/**
 * Retrieves the persisted venue ID bound to this board station device from localStorage.
 */
export function getStationVenue(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(STATION_VENUE_KEY);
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
 * Clears the bound venue from localStorage and expires the cookie.
 */
export function forgetStationVenue(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STATION_VENUE_KEY);
  document.cookie = `${STATION_VENUE_KEY}=; path=/; max-age=0; SameSite=Lax`;
}
