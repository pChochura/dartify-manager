import { describe, expect, it, vi } from 'vitest';
import { createPlayerDashboardRepository } from './player-dashboard-repository';
import type { Db } from './match-mappers';

const TARGET_ID = 'b6a83bd8-e437-40b4-b127-df1ae72f6b72';

function createMockDb(options: {
  profileRow: Record<string, unknown>;
  authUser: { id: string; user_metadata?: Record<string, unknown> } | null;
}) {
  const profileUpdates: Array<Record<string, unknown>> = [];

  const mockDb = {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: options.authUser },
        error: null,
      }),
    },
    from: vi.fn((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: options.profileRow, error: null }),
          update: vi.fn((payload: Record<string, unknown>) => {
            profileUpdates.push(payload);
            return {
              eq: vi.fn().mockResolvedValue({ error: null }),
            };
          }),
        };
      }
      if (table === 'club_memberships' || table === 'organizer_applications') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    }),
  } as unknown as Db;

  return { mockDb, profileUpdates };
}

describe('createPlayerDashboardRepository.getPlayerProfile', () => {
  it('exposes nakkaPlayerId and nakkaStats from profiles for unauthenticated viewers', async () => {
    const nakkaSnapshot = {
      nakkaId: 'Dominik Gaweł',
      name: 'Dominik Gaweł',
      threeDartAvg: 48.77,
      oneEighties: 3,
      importedAt: '2026-11-11T10:00:00Z',
    };

    const { mockDb, profileUpdates } = createMockDb({
      authUser: null,
      profileRow: {
        id: TARGET_ID,
        email: 'player@example.com',
        full_name: 'Paweł Chochura',
        nickname: 'Paweł Chochura',
        avatar_url: null,
        venue_name: null,
        phone: null,
        address: null,
        venue_image_url: null,
        venue_description: null,
        website: null,
        role: 'player',
        organizer_status: 'none',
        organizer_approved_at: null,
        organizer_requested_at: null,
        organizer_rejection_reason: null,
        nakka_player_id: 'Dominik Gaweł',
        nakka_stats: nakkaSnapshot,
        created_at: '2026-11-01T10:00:00Z',
      },
    });

    const repo = createPlayerDashboardRepository(mockDb);
    const profile = await repo.getPlayerProfile(TARGET_ID);

    expect(profile).not.toBeNull();
    expect(profile?.nakkaPlayerId).toBe('Dominik Gaweł');
    expect(profile?.nakkaStats?.threeDartAvg).toBe(48.77);
    expect(profileUpdates).toHaveLength(0);
  });

  it('self-heals missing profile columns from owner user_metadata when signed in', async () => {
    const nakkaSnapshot = {
      nakkaId: 'Dominik Gaweł',
      name: 'Dominik Gaweł',
      threeDartAvg: 51.2,
      oneEighties: 5,
      importedAt: '2026-11-11T10:00:00Z',
    };

    const { mockDb, profileUpdates } = createMockDb({
      authUser: {
        id: TARGET_ID,
        user_metadata: {
          nakka_player_id: 'Dominik Gaweł',
          nakka_stats: nakkaSnapshot,
        },
      },
      profileRow: {
        id: TARGET_ID,
        email: 'player@example.com',
        full_name: 'Paweł Chochura',
        nickname: 'Paweł Chochura',
        avatar_url: null,
        venue_name: null,
        phone: null,
        address: null,
        venue_image_url: null,
        venue_description: null,
        website: null,
        role: 'player',
        organizer_status: 'none',
        organizer_approved_at: null,
        organizer_requested_at: null,
        organizer_rejection_reason: null,
        nakka_player_id: null,
        nakka_stats: null,
        created_at: '2026-11-01T10:00:00Z',
      },
    });

    const repo = createPlayerDashboardRepository(mockDb);
    const profile = await repo.getPlayerProfile(TARGET_ID);

    expect(profile?.nakkaPlayerId).toBe('Dominik Gaweł');
    expect(profile?.nakkaStats?.threeDartAvg).toBe(51.2);
    expect(profileUpdates).toHaveLength(1);
    expect(profileUpdates[0].nakka_player_id).toBe('Dominik Gaweł');
  });
});
