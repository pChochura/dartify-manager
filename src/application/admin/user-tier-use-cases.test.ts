/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from 'vitest';
import { listUserTiersUseCase, setUserTierUseCase } from './user-tier-use-cases';
import { ok } from '@/lib/result';
import type { AdminUserTierRepository } from './user-tier-ports';

describe('user-tier-use-cases', () => {
  it('listUserTiersUseCase delegates to repository', async () => {
    const mockRepo: AdminUserTierRepository = {
      listUsersWithTiers: vi.fn().mockResolvedValue(ok([])),
      setUserTier: vi.fn(),
    };

    const res = await listUserTiersUseCase(mockRepo);
    expect(res.ok).toBe(true);
    expect(mockRepo.listUsersWithTiers).toHaveBeenCalled();
  });

  it('setUserTierUseCase validates userId and tier', async () => {
    const mockRepo: AdminUserTierRepository = {
      listUsersWithTiers: vi.fn(),
      setUserTier: vi.fn().mockResolvedValue(ok(true)),
    };

    // Missing userId
    const noUser = await setUserTierUseCase(mockRepo, {
      userId: '',
      tier: 'pro',
      periodEnd: null,
    });
    expect(noUser.ok).toBe(false);

    // Invalid tier
    const badTier = await setUserTierUseCase(mockRepo, {
      userId: 'u-1',
      tier: 'vip' as any,
      periodEnd: null,
    });
    expect(badTier.ok).toBe(false);

    // Invalid date
    const badDate = await setUserTierUseCase(mockRepo, {
      userId: 'u-1',
      tier: 'starter',
      periodEnd: 'invalid-date',
    });
    expect(badDate.ok).toBe(false);

    // Valid invocation
    const valid = await setUserTierUseCase(mockRepo, {
      userId: 'u-1',
      tier: 'pro',
      periodEnd: '2026-12-31T23:59:59.000Z',
    });
    expect(valid.ok).toBe(true);
    expect(mockRepo.setUserTier).toHaveBeenCalledWith({
      userId: 'u-1',
      tier: 'pro',
      periodEnd: '2026-12-31T23:59:59.000Z',
    });
  });
});
