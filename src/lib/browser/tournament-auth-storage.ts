const authKey = (tournamentId: string) => `dartify_tourn_auth_${tournamentId}`;
const matchIntentKey = (matchId: string) => `dartify_intent_confirmed_${matchId}`;

/**
 * Checks whether this browser remembers tournament authorization for the device.
 */
export function isTournamentDeviceAuthorized(tournamentId: string): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(authKey(tournamentId)) === 'true';
}

/**
 * Persists tournament device authorization in localStorage.
 */
export function rememberTournamentDevice(tournamentId: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(authKey(tournamentId), 'true');
}

/**
 * Removes tournament device authorization from localStorage.
 */
export function forgetTournamentDevice(tournamentId: string): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(authKey(tournamentId));
}

/**
 * Checks if explicit intent to score this match was already confirmed in this session.
 */
export function isMatchConfirmedInSession(matchId: string): boolean {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem(matchIntentKey(matchId)) === 'true';
}

/**
 * Remembers that the user confirmed their intent to score this match.
 */
export function rememberMatchConfirmedInSession(matchId: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(matchIntentKey(matchId), 'true');
}

/**
 * Clears the intent confirmation for a completed or aborted match.
 */
export function forgetMatchConfirmedInSession(matchId: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(matchIntentKey(matchId));
}
