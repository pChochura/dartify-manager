import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getUserEntitlementsAction } from './entitlements';
import * as authGuard from '@/infrastructure/supabase/auth-guard';
import * as subRepoModule from '@/infrastructure/supabase/subscription-repository';

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}));

vi.mock('@/infrastructure/supabase/auth-guard', () => ({
  getAuthenticatedUserAccess: vi.fn(),
}));

vi.mock('@/infrastructure/supabase/subscription-repository', () => ({
  createSubscriptionRepository: vi.fn(),
}));

describe('getUserEntitlementsAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when user is not authenticated', async () => {
    vi.mocked(authGuard.getAuthenticatedUserAccess).mockResolvedValueOnce({
      user: null,
      profile: null,
      isApprovedOrganizer: false,
      isAdmin: false,
    });

    const result = await getUserEntitlementsAction();
    expect(result).toBeNull();
  });

  it('returns free tier limits and usage for normal organizer', async () => {
    vi.mocked(authGuard.getAuthenticatedUserAccess).mockResolvedValueOnce({
      user: { id: 'u-1', email: 'org@dartify.com' },
      profile: {
        id: 'u-1',
        email: 'org@dartify.com',
        role: 'organizer',
        organizer_status: 'approved',
      },
      isApprovedOrganizer: true,
      isAdmin: false,
    });

    vi.mocked(subRepoModule.createSubscriptionRepository).mockReturnValueOnce({
      getSubscription: vi.fn().mockResolvedValue({
        userId: 'u-1',
        tier: 'free',
        status: 'active',
        subscribedAt: '2026-01-01T00:00:00Z',
        cycleAnchorDay: 1,
      }),
      getCycleStartsCount: vi.fn().mockResolvedValue(1),
      getActiveTournamentsCount: vi.fn().mockResolvedValue(0),
      startTournamentWithGuard: vi.fn(),
    });

    const result = await getUserEntitlementsAction();
    expect(result).not.toBeNull();
    expect(result?.tier).toBe('free');
    expect(result?.limits.tournamentsMonthlyQuota).toBe(2);
    expect(result?.limits.concurrentActiveTournaments).toBe(1);
    expect(result?.limits.boardsPerTournament).toBe(3);
    expect(result?.usage.cycleStartsCount).toBe(1);
    expect(result?.features.nakka_integration).toBe(false);
  });

  it('grants enterprise and unlimited features for platform admin', async () => {
    vi.mocked(authGuard.getAuthenticatedUserAccess).mockResolvedValueOnce({
      user: { id: 'admin-1', email: 'admin@dartify.com' },
      profile: {
        id: 'admin-1',
        email: 'admin@dartify.com',
        role: 'admin',
        organizer_status: 'approved',
      },
      isApprovedOrganizer: true,
      isAdmin: true,
    });

    vi.mocked(subRepoModule.createSubscriptionRepository).mockReturnValueOnce({
      getSubscription: vi.fn().mockResolvedValue({
        userId: 'admin-1',
        tier: 'free',
        status: 'active',
        subscribedAt: '2026-01-01T00:00:00Z',
        cycleAnchorDay: 1,
      }),
      getCycleStartsCount: vi.fn().mockResolvedValue(0),
      getActiveTournamentsCount: vi.fn().mockResolvedValue(0),
      startTournamentWithGuard: vi.fn(),
    });

    const result = await getUserEntitlementsAction();
    expect(result).not.toBeNull();
    expect(result?.isAdmin).toBe(true);
    expect(result?.tier).toBe('enterprise');
    expect(result?.limits.tournamentsMonthlyQuota).toBe(-1);
    expect(result?.features.nakka_integration).toBe(true);
  });
});
