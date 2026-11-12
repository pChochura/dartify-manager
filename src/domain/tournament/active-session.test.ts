import { describe, it, expect } from 'vitest';
import {
  filterActiveSessions,
  upsertActiveSession,
  removeActiveSession,
  type ActiveTournamentSession,
} from './active-session';

describe('domain/tournament/active-session', () => {
  const now = new Date('2026-11-03T12:00:00Z').getTime();

  const mockSession = (
    id: string,
    slug: string,
    status = 'in_progress',
    lastActiveHoursAgo = 1
  ): ActiveTournamentSession => ({
    tournamentId: id,
    tournamentSlug: slug,
    tournamentName: `Tournament ${id}`,
    status,
    playerId: `player-${id}`,
    joinedAt: new Date(now - lastActiveHoursAgo * 60 * 60 * 1000).toISOString(),
    lastActiveAt: new Date(now - lastActiveHoursAgo * 60 * 60 * 1000).toISOString(),
  });

  describe('filterActiveSessions', () => {
    it('keeps open and in_progress tournaments within 36 hours', () => {
      const sessions = [
        mockSession('1', 't-1', 'in_progress', 2),
        mockSession('2', 't-2', 'open', 10),
      ];
      const result = filterActiveSessions(sessions, now);
      expect(result).toHaveLength(2);
    });

    it('filters out completed, trashed, or cancelled tournaments', () => {
      const sessions = [
        mockSession('1', 't-1', 'in_progress', 2),
        mockSession('2', 't-2', 'completed', 1),
        mockSession('3', 't-3', 'trashed', 1),
        mockSession('4', 't-4', 'cancelled', 1),
      ];
      const result = filterActiveSessions(sessions, now);
      expect(result).toHaveLength(1);
      expect(result[0].tournamentId).toBe('1');
    });

    it('filters out tournaments older than 36 hours', () => {
      const sessions = [
        mockSession('1', 't-1', 'in_progress', 10),
        mockSession('2', 't-2', 'in_progress', 37), // expired
      ];
      const result = filterActiveSessions(sessions, now);
      expect(result).toHaveLength(1);
      expect(result[0].tournamentId).toBe('1');
    });
  });

  describe('upsertActiveSession', () => {
    it('prepends a new session to the list', () => {
      const existing = [mockSession('1', 't-1')];
      const next = mockSession('2', 't-2');
      const result = upsertActiveSession(existing, next);
      expect(result).toHaveLength(2);
      expect(result[0].tournamentId).toBe('2');
    });

    it('updates an existing session and brings it to the top', () => {
      const existing = [mockSession('1', 't-1'), mockSession('2', 't-2')];
      const updated = {
        ...mockSession('2', 't-2'),
        status: 'in_progress',
        lastActiveAt: new Date(now).toISOString(),
      };
      const result = upsertActiveSession(existing, updated);
      expect(result).toHaveLength(2);
      expect(result[0].tournamentId).toBe('2');
    });
  });

  describe('removeActiveSession', () => {
    it('removes a session by tournamentId or slug', () => {
      const existing = [mockSession('1', 't-1'), mockSession('2', 't-2')];
      const result1 = removeActiveSession(existing, '1');
      expect(result1).toHaveLength(1);
      expect(result1[0].tournamentId).toBe('2');

      const result2 = removeActiveSession(existing, 't-2');
      expect(result2).toHaveLength(1);
      expect(result2[0].tournamentId).toBe('1');
    });
  });
});
