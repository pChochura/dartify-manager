import { describe, it, expect } from 'vitest';
import {
  canAccessFeature,
  evaluateTournamentStartEligibility,
  evaluateTournamentSettingsEntitlements,
  resolveEffectiveTier,
} from './evaluator';
import type { AccountSubscriptionState } from './types';

describe('domain/entitlements/evaluator', () => {
  const freeSub: AccountSubscriptionState = {
    userId: 'user-1',
    tier: 'free',
    status: 'active',
    subscribedAt: '2026-01-01T00:00:00Z',
    cycleAnchorDay: 1,
  };

  const starterSub: AccountSubscriptionState = {
    userId: 'user-2',
    tier: 'starter',
    status: 'active',
    subscribedAt: '2026-01-01T00:00:00Z',
    cycleAnchorDay: 1,
  };

  const proSub: AccountSubscriptionState = {
    userId: 'user-3',
    tier: 'pro',
    status: 'active',
    subscribedAt: '2026-01-01T00:00:00Z',
    cycleAnchorDay: 1,
  };

  describe('resolveEffectiveTier', () => {
    it('defaults to free when subscription is null or inactive', () => {
      expect(resolveEffectiveTier(null)).toBe('free');
      expect(resolveEffectiveTier(undefined)).toBe('free');
      expect(resolveEffectiveTier({ ...proSub, status: 'canceled' })).toBe('free');
      expect(resolveEffectiveTier({ ...proSub, status: 'past_due' })).toBe('free');
    });

    it('returns subscription tier when status is active or trialing', () => {
      expect(resolveEffectiveTier(proSub)).toBe('pro');
      expect(resolveEffectiveTier({ ...starterSub, status: 'trialing' })).toBe('starter');
    });

    it('returns free tier if currentPeriodEnd has expired', () => {
      const expiredSub = {
        ...proSub,
        currentPeriodEnd: '2026-05-01T00:00:00Z',
      };
      const now = new Date('2026-06-01T00:00:00Z');
      expect(resolveEffectiveTier(expiredSub, now)).toBe('free');

      const activeSub = {
        ...proSub,
        currentPeriodEnd: '2026-07-01T00:00:00Z',
      };
      expect(resolveEffectiveTier(activeSub, now)).toBe('pro');
    });
  });

  describe('canAccessFeature', () => {
    it('grants admin access to all features regardless of tier', () => {
      expect(canAccessFeature(freeSub, 'admin', 'nakka_integration').allowed).toBe(true);
      expect(canAccessFeature(freeSub, 'admin', 'multi_division').allowed).toBe(true);
    });

    it('blocks pro features on free tier', () => {
      const res = canAccessFeature(freeSub, 'organizer', 'nakka_integration');
      expect(res.allowed).toBe(false);
      expect(res.rejection?.code).toBe('FEATURE_LOCKED');
      expect(res.rejection?.requiredTier).toBe('pro');
    });

    it('allows starter features on starter tier, but blocks pro features', () => {
      expect(canAccessFeature(starterSub, 'organizer', 'clubs_creation').allowed).toBe(true);
      expect(canAccessFeature(starterSub, 'organizer', 'entry_fee_tracking').allowed).toBe(true);
      expect(canAccessFeature(starterSub, 'organizer', 'group_referee_scheduler').allowed).toBe(true);

      const nakkaRes = canAccessFeature(starterSub, 'organizer', 'nakka_integration');
      expect(nakkaRes.allowed).toBe(false);
      expect(nakkaRes.rejection?.requiredTier).toBe('pro');
    });

    it('allows all qualitative features on pro tier', () => {
      expect(canAccessFeature(proSub, 'organizer', 'nakka_integration').allowed).toBe(true);
      expect(canAccessFeature(proSub, 'organizer', 'multi_division').allowed).toBe(true);
      expect(canAccessFeature(proSub, 'organizer', 'custom_registration_fields').allowed).toBe(true);
      expect(canAccessFeature(proSub, 'organizer', 'leagues_creation').allowed).toBe(true);
      expect(canAccessFeature(proSub, 'organizer', 'chromecast_tv').allowed).toBe(true);
    });

    it('respects custom overrides on subscription', () => {
      const customSub: AccountSubscriptionState = {
        ...freeSub,
        customOverrides: {
          features: {
            nakka_integration: true,
          },
        },
      };
      expect(canAccessFeature(customSub, 'organizer', 'nakka_integration').allowed).toBe(true);
    });
  });

  describe('evaluateTournamentStartEligibility', () => {
    it('allows admin to start without quota or concurrency limits', () => {
      const res = evaluateTournamentStartEligibility(freeSub, 'admin', {
        startedCountInCycle: 100,
        currentlyActiveCount: 50,
        boardsCount: 30,
      });
      expect(res.allowed).toBe(true);
    });

    describe('Free Tier (2/month, 1 at a time, up to 3 boards)', () => {
      it('allows start when under limits', () => {
        const res = evaluateTournamentStartEligibility(freeSub, 'organizer', {
          startedCountInCycle: 0,
          currentlyActiveCount: 0,
          boardsCount: 3,
        });
        expect(res.allowed).toBe(true);
      });

      it('blocks start when concurrency limit (1 active) is already reached', () => {
        const res = evaluateTournamentStartEligibility(freeSub, 'organizer', {
          startedCountInCycle: 0,
          currentlyActiveCount: 1, // Already 1 in progress
          boardsCount: 2,
        });
        expect(res.allowed).toBe(false);
        expect(res.rejection?.code).toBe('CONCURRENCY_LIMIT_REACHED');
        expect(res.rejection?.limit).toBe(1);
        expect(res.rejection?.currentUsage).toBe(1);
      });

      it('blocks start when monthly quota (2 starts) is reached', () => {
        const res = evaluateTournamentStartEligibility(freeSub, 'organizer', {
          startedCountInCycle: 2, // 2 already started this cycle
          currentlyActiveCount: 0,
          boardsCount: 2,
        });
        expect(res.allowed).toBe(false);
        expect(res.rejection?.code).toBe('MONTHLY_QUOTA_EXCEEDED');
        expect(res.rejection?.limit).toBe(2);
      });

      it('blocks start when boards count exceeds free limit (3 boards)', () => {
        const res = evaluateTournamentStartEligibility(freeSub, 'organizer', {
          startedCountInCycle: 0,
          currentlyActiveCount: 0,
          boardsCount: 4, // 4 > 3
        });
        expect(res.allowed).toBe(false);
        expect(res.rejection?.code).toBe('BOARDS_LIMIT_EXCEEDED');
        expect(res.rejection?.limit).toBe(3);
        expect(res.rejection?.requiredTier).toBe('starter');
      });
    });

    describe('Starter Tier (6/month, 2 at a time, up to 8 boards)', () => {
      it('allows start with 7 boards and 1 currently active', () => {
        const res = evaluateTournamentStartEligibility(starterSub, 'organizer', {
          startedCountInCycle: 4,
          currentlyActiveCount: 1,
          boardsCount: 7,
        });
        expect(res.allowed).toBe(true);
      });

      it('blocks start when 2 tournaments are already active at once', () => {
        const res = evaluateTournamentStartEligibility(starterSub, 'organizer', {
          startedCountInCycle: 3,
          currentlyActiveCount: 2,
          boardsCount: 6,
        });
        expect(res.allowed).toBe(false);
        expect(res.rejection?.code).toBe('CONCURRENCY_LIMIT_REACHED');
        expect(res.rejection?.limit).toBe(2);
      });

      it('blocks start when 6 tournaments have been started in cycle', () => {
        const res = evaluateTournamentStartEligibility(starterSub, 'organizer', {
          startedCountInCycle: 6,
          currentlyActiveCount: 0,
          boardsCount: 6,
        });
        expect(res.allowed).toBe(false);
        expect(res.rejection?.code).toBe('MONTHLY_QUOTA_EXCEEDED');
        expect(res.rejection?.limit).toBe(6);
      });
    });

    describe('Pro Tier (30/month, 6 at a time, unlimited boards)', () => {
      it('allows up to 30 starts and unlimited boards', () => {
        const res = evaluateTournamentStartEligibility(proSub, 'organizer', {
          startedCountInCycle: 29,
          currentlyActiveCount: 5,
          boardsCount: 32,
        });
        expect(res.allowed).toBe(true);
      });

      it('blocks start when 30 starts reached', () => {
        const res = evaluateTournamentStartEligibility(proSub, 'organizer', {
          startedCountInCycle: 30,
          currentlyActiveCount: 0,
          boardsCount: 16,
        });
        expect(res.allowed).toBe(false);
        expect(res.rejection?.code).toBe('MONTHLY_QUOTA_EXCEEDED');
        expect(res.rejection?.limit).toBe(30);
      });
    });
  });

  describe('evaluateTournamentSettingsEntitlements', () => {
    it('allows admin all configurations', () => {
      const res = evaluateTournamentSettingsEntitlements(freeSub, 'admin', {
        parentTournamentId: 'parent-1',
        registrationFieldsCount: 5,
        hasGroupReferees: true,
        requiresFee: true,
      });
      expect(res.allowed).toBe(true);
    });

    it('blocks multi-division and custom registration fields on free tier', () => {
      const divRes = evaluateTournamentSettingsEntitlements(freeSub, 'organizer', {
        parentTournamentId: 'parent-123',
      });
      expect(divRes.allowed).toBe(false);
      expect(divRes.rejection?.featureKey).toBe('multi_division');
      expect(divRes.rejection?.requiredTier).toBe('pro');

      const customFieldsRes = evaluateTournamentSettingsEntitlements(freeSub, 'organizer', {
        registrationFieldsCount: 2,
      });
      expect(customFieldsRes.allowed).toBe(false);
      expect(customFieldsRes.rejection?.featureKey).toBe('custom_registration_fields');
    });

    it('allows entry fee and group referees on starter tier', () => {
      const res = evaluateTournamentSettingsEntitlements(starterSub, 'organizer', {
        hasGroupReferees: true,
        requiresFee: true,
      });
      expect(res.allowed).toBe(true);
    });
  });
});
