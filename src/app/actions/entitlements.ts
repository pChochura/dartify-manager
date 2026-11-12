'use server';

import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';
import { createSubscriptionRepository } from '@/infrastructure/supabase/subscription-repository';
import { getBillingCyclePeriod } from '@/domain/entitlements/cycle';
import { resolveEffectiveTier } from '@/domain/entitlements/evaluator';
import { TIER_DEFINITIONS } from '@/domain/entitlements/tier-matrix';
import type { AccountTier } from '@/domain/entitlements/types';

export interface UserEntitlementsState {
  tier: AccountTier;
  isAdmin: boolean;
  limits: {
    tournamentsMonthlyQuota: number;
    concurrentActiveTournaments: number;
    boardsPerTournament: number;
    playersPerTournament: number;
  };
  usage: {
    cycleStartsCount: number;
    activeTournamentsCount: number;
    cycleRenewalDate: string;
  };
  features: Record<string, boolean>;
}

export async function getUserEntitlementsAction(): Promise<UserEntitlementsState | null> {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);
  if (!access.user) return null;

  const subRepo = createSubscriptionRepository(supabase);
  const subscription = await subRepo.getSubscription(access.user.id);
  const tier = resolveEffectiveTier(subscription);
  const cycle = getBillingCyclePeriod(subscription?.cycleAnchorDay ?? 1);
  const tierDef = TIER_DEFINITIONS[tier];

  const cycleStartsCount = await subRepo.getCycleStartsCount(access.user.id, cycle.periodStart);
  const activeTournamentsCount = await subRepo.getActiveTournamentsCount(access.user.id);

  return {
    tier: access.isAdmin ? 'enterprise' : tier,
    isAdmin: access.isAdmin,
    limits: {
      tournamentsMonthlyQuota: access.isAdmin
        ? -1
        : (subscription?.customOverrides?.limits?.tournaments_monthly_quota ??
          tierDef.limits.tournaments_monthly_quota),
      concurrentActiveTournaments: access.isAdmin
        ? -1
        : (subscription?.customOverrides?.limits?.concurrent_active_tournaments ??
          tierDef.limits.concurrent_active_tournaments),
      boardsPerTournament: access.isAdmin
        ? -1
        : (subscription?.customOverrides?.limits?.boards_per_tournament ??
          tierDef.limits.boards_per_tournament),
      playersPerTournament: access.isAdmin
        ? -1
        : (subscription?.customOverrides?.limits?.players_per_tournament ??
          tierDef.limits.players_per_tournament),
    },
    usage: {
      cycleStartsCount,
      activeTournamentsCount,
      cycleRenewalDate: cycle.periodEnd.toISOString(),
    },
    features: access.isAdmin
      ? Object.fromEntries(Object.keys(tierDef.features).map((k) => [k, true]))
      : {
          ...tierDef.features,
          ...(subscription?.customOverrides?.features || {}),
        },
  };
}
