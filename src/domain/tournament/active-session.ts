export interface ActiveTournamentSession {
  tournamentId: string;
  tournamentSlug: string;
  tournamentName: string;
  status: string; // 'open' | 'in_progress' | 'completed' | etc.
  playerId: string;
  playerNickname?: string | null;
  joinedAt: string;
  lastActiveAt: string;
}

const MAX_SESSION_AGE_MS = 36 * 60 * 60 * 1000; // 36 hours

/**
 * Filters out sessions that are completed or older than 36 hours.
 */
export function filterActiveSessions(
  sessions: ActiveTournamentSession[],
  nowMs = Date.now()
): ActiveTournamentSession[] {
  return sessions.filter((session) => {
    if (
      session.status === 'completed' ||
      session.status === 'trashed' ||
      session.status === 'cancelled'
    ) {
      return false;
    }
    const lastActive = new Date(session.lastActiveAt || session.joinedAt).getTime();
    if (Number.isNaN(lastActive)) return false;
    return nowMs - lastActive < MAX_SESSION_AGE_MS;
  });
}

/**
 * Inserts or updates an active session. Moves the updated session to the top (most recent).
 */
export function upsertActiveSession(
  sessions: ActiveTournamentSession[],
  newSession: ActiveTournamentSession
): ActiveTournamentSession[] {
  const filtered = sessions.filter(
    (s) => s.tournamentId !== newSession.tournamentId && s.tournamentSlug !== newSession.tournamentSlug
  );
  return [newSession, ...filtered];
}

/**
 * Removes an active session by tournament ID or slug.
 */
export function removeActiveSession(
  sessions: ActiveTournamentSession[],
  tournamentIdOrSlug: string
): ActiveTournamentSession[] {
  return sessions.filter(
    (s) => s.tournamentId !== tournamentIdOrSlug && s.tournamentSlug !== tournamentIdOrSlug
  );
}
