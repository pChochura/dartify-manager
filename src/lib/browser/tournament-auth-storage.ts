const authKey = (tournamentId: string) => `dartify_tourn_auth_${tournamentId}`;
const matchIntentKey = (matchId: string) => `dartify_intent_confirmed_${matchId}`;

/**
 * Checks whether this browser remembers tournament authorization for the device.
 * When expectedToken is specified, confirms that the stored token matches (invalidating upon password changes).
 */
export function isTournamentDeviceAuthorized(tournamentId: string, expectedToken?: string): boolean {
  if (typeof window === 'undefined') return false;
  const stored = localStorage.getItem(authKey(tournamentId));
  if (!stored) return false;
  if (expectedToken) {
    return stored === expectedToken;
  }
  return stored !== 'false';
}

/**
 * Persists tournament device authorization in localStorage with the given token.
 */
export function rememberTournamentDevice(tournamentId: string, token: string = 'authorized'): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(authKey(tournamentId), token);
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
