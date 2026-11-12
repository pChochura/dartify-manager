/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from 'vitest';
import { createSupabaseAdminUserTierRepository } from './admin-user-tier-repository';

describe('admin-user-tier-repository', () => {
  it('lists users and joins their subscriptions correctly', async () => {
    const mockDb = {
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: 'u-1',
                    email: 'player@dartify.com',
                    full_name: 'John Doe',
                    nickname: 'JD',
                    role: 'player',
                    organizer_status: 'none',
                    avatar_url: null,
                    created_at: '2026-01-01T00:00:00Z',
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        if (table === 'account_subscriptions') {
          return {
            select: vi.fn().mockResolvedValue({
              data: [
                {
                  user_id: 'u-1',
                  tier: 'pro',
                  status: 'active',
                  subscribed_at: '2026-02-01T00:00:00Z',
                  cycle_anchor_day: 1,
                  current_period_end: '2026-12-31T23:59:59.000Z',
                },
              ],
              error: null,
            }),
          };
        }
        return {} as any;
      }),
    } as any;

    const repo = createSupabaseAdminUserTierRepository(mockDb);
    const res = await repo.listUsersWithTiers();

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toHaveLength(1);
      expect(res.value[0].userId).toBe('u-1');
      expect(res.value[0].tier).toBe('pro');
      expect(res.value[0].currentPeriodEnd).toBe('2026-12-31T23:59:59.000Z');
    }
  });

  it('updates user tier with upsert', async () => {
    const mockUpsert = vi.fn().mockResolvedValue({ error: null });
    const mockDb = {
      from: vi.fn().mockReturnValue({
        upsert: mockUpsert,
      }),
    } as any;

    const repo = createSupabaseAdminUserTierRepository(mockDb);
    const res = await repo.setUserTier({
      userId: 'u-2',
      tier: 'starter',
      periodEnd: '2026-06-01T00:00:00Z',
    });

    expect(res.ok).toBe(true);
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'u-2',
        tier: 'starter',
        status: 'active',
        current_period_end: '2026-06-01T00:00:00Z',
      }),
      { onConflict: 'user_id' }
    );
  });
});
