import { describe, it, expect } from 'vitest';
import { reconcileSessionStatuses } from './useActiveTournamentSession';
import type { ActiveTournamentSession } from '@/domain/tournament/active-session';
import type { TournamentSessionStatusResult } from '@/application/join/ports';

describe('reconcileSessionStatuses', () => {
  const mockSession = (
    id: string,
    slug: string,
    status = 'in_progress',
    name = `Tournament ${id}`
  ): ActiveTournamentSession => ({
    tournamentId: id,
    tournamentSlug: slug,
    tournamentName: name,
    status,
    playerId: `player-${id}`,
    joinedAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
  });

  it('removes sessions whose status results indicate inactive (completed, trashed, not_found, or cancelled)', () => {
    const sessions = [
      mockSession('t-1', 'slug-1', 'in_progress'),
      mockSession('t-2', 'slug-2', 'open'),
      mockSession('t-3', 'slug-3', 'in_progress'),
      mockSession('t-4', 'slug-4', 'open'),
    ];

    const results: TournamentSessionStatusResult[] = [
      { tournamentId: 't-1', isActive: false, status: 'completed' },
      { tournamentId: 't-2', isActive: false, status: 'not_found' },
      { tournamentId: 't-3', isActive: false, status: 'trashed' },
      { tournamentId: 't-4', isActive: false, status: 'cancelled' },
    ];

    const { updatedSessions, hasChanged } = reconcileSessionStatuses(sessions, results);

    expect(hasChanged).toBe(true);
    expect(updatedSessions).toHaveLength(0);
  });

  it('keeps active sessions and updates metadata if status or name has changed', () => {
    const sessions = [
      mockSession('t-1', 'slug-1', 'open', 'Old Name'),
      mockSession('t-2', 'slug-2', 'in_progress'),
    ];

    const results: TournamentSessionStatusResult[] = [
      {
        tournamentId: 't-1',
        isActive: true,
        status: 'active',
        actualStatus: 'in_progress',
        tournamentName: 'New Name',
        tournamentSlug: 'slug-1',
      },
      {
        tournamentId: 't-2',
        isActive: true,
        status: 'active',
        actualStatus: 'in_progress',
        tournamentName: 'Tournament t-2',
        tournamentSlug: 'slug-2',
      },
    ];

    const { updatedSessions, hasChanged } = reconcileSessionStatuses(sessions, results);

    expect(hasChanged).toBe(true);
    expect(updatedSessions).toHaveLength(2);
    const updated1 = updatedSessions.find((s) => s.tournamentId === 't-1');
    expect(updated1?.status).toBe('in_progress');
    expect(updated1?.tournamentName).toBe('New Name');
  });

  it('does not mutate sessions when status and metadata are identical', () => {
    const sessions = [mockSession('t-1', 'slug-1', 'in_progress', 'Tournament t-1')];

    const results: TournamentSessionStatusResult[] = [
      {
        tournamentId: 't-1',
        isActive: true,
        status: 'active',
        actualStatus: 'in_progress',
        tournamentName: 'Tournament t-1',
        tournamentSlug: 'slug-1',
      },
    ];

    const { updatedSessions, hasChanged } = reconcileSessionStatuses(sessions, results);

    expect(hasChanged).toBe(false);
    expect(updatedSessions).toHaveLength(1);
  });

  it('matches results by tournamentSlug if tournamentId lookup is not direct', () => {
    const sessions = [mockSession('t-1', 'custom-slug', 'in_progress')];

    const results: TournamentSessionStatusResult[] = [
      {
        tournamentId: 'custom-slug',
        isActive: false,
        status: 'completed',
      },
    ];

    const { updatedSessions, hasChanged } = reconcileSessionStatuses(sessions, results);

    expect(hasChanged).toBe(true);
    expect(updatedSessions).toHaveLength(0);
  });
});
