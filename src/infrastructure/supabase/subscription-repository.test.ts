/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from 'vitest';
import { createSubscriptionRepository } from './subscription-repository';

describe('createSubscriptionRepository', () => {
  it('returns default free subscription when no record exists', async () => {
    const mockDb = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      }),
    } as any;

    const repo = createSubscriptionRepository(mockDb);
    const sub = await repo.getSubscription('user-1');

    expect(sub).not.toBeNull();
    expect(sub?.tier).toBe('free');
    expect(sub?.status).toBe('active');
    expect(sub?.cycleAnchorDay).toBe(1);
  });

  it('maps existing subscription record properly', async () => {
    const mockDb = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({
              data: {
                user_id: 'user-2',
                tier: 'pro',
                status: 'active',
                subscribed_at: '2026-03-14T00:00:00Z',
                cycle_anchor_day: 14,
                custom_overrides: null,
              },
              error: null,
            }),
          }),
        }),
      }),
    } as any;

    const repo = createSubscriptionRepository(mockDb);
    const sub = await repo.getSubscription('user-2');

    expect(sub?.tier).toBe('pro');
    expect(sub?.cycleAnchorDay).toBe(14);
  });

  it('handles startTournamentWithGuard success', async () => {
    const mockDb = {
      rpc: vi.fn().mockResolvedValue({
        data: {
          success: true,
          starts_count: 2,
          active_count: 1,
        },
        error: null,
      }),
    } as any;

    const repo = createSubscriptionRepository(mockDb);
    const res = await repo.startTournamentWithGuard({
      tournamentId: 't-1',
      organizerId: 'u-1',
      maxMonthlyQuota: 2,
      maxConcurrent: 1,
      periodStart: new Date('2026-01-01T00:00:00Z'),
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.startsCount).toBe(2);
      expect(res.value.activeCount).toBe(1);
    }
  });

  it('handles concurrency limit error from RPC', async () => {
    const mockDb = {
      rpc: vi.fn().mockResolvedValue({
        data: {
          success: false,
          error: 'CONCURRENCY_LIMIT_REACHED',
          active_count: 1,
          limit: 1,
        },
        error: null,
      }),
    } as any;

    const repo = createSubscriptionRepository(mockDb);
    const res = await repo.startTournamentWithGuard({
      tournamentId: 't-1',
      organizerId: 'u-1',
      maxMonthlyQuota: 2,
      maxConcurrent: 1,
      periodStart: new Date('2026-01-01T00:00:00Z'),
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('CONCURRENCY_LIMIT_REACHED');
      expect(res.error.currentUsage).toBe(1);
    }
  });
});
