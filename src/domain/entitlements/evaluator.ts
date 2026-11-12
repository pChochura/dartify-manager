import { isAdmin } from '@/domain/user/role';
import {
  getNextTier,
  getMinimumTierForFeature,
  getMinimumTierForQuota,
  TIER_DEFINITIONS,
} from './tier-matrix';
import type {
  AccountSubscriptionState,
  AccountTier,
  PaywallRejection,
  QualitativeFeatureKey,
} from './types';

export function resolveEffectiveTier(
  subscription: AccountSubscriptionState | null | undefined,
  now: Date = new Date()
): AccountTier {
  if (!subscription) return 'free';
  if (subscription.currentPeriodEnd) {
    const expiresAt = new Date(subscription.currentPeriodEnd).getTime();
    if (expiresAt < now.getTime()) {
      return 'free';
    }
  }
  if (subscription.status === 'active' || subscription.status === 'trialing') {
    return subscription.tier;
  }
  return 'free';
}

/**
 * Checks whether an account is entitled to access a qualitative feature.
 * Automatically grants access if the user is a platform administrator.
 */
export function canAccessFeature(
  subscription: AccountSubscriptionState | null | undefined,
  userRole: string | null | undefined,
  featureKey: QualitativeFeatureKey
): { allowed: boolean; rejection?: PaywallRejection } {
  if (isAdmin(userRole)) {
    return { allowed: true };
  }

  // 1. Check custom override
  if (subscription?.customOverrides?.features?.[featureKey] !== undefined) {
    const isGranted = Boolean(subscription.customOverrides.features[featureKey]);
    if (isGranted) return { allowed: true };
    return {
      allowed: false,
      rejection: {
        code: 'FEATURE_LOCKED',
        featureKey,
        requiredTier: getMinimumTierForFeature(featureKey),
        currentUsage: 0,
        limit: 0,
      },
    };
  }

  // 2. Standard tier matrix check
  const tier = resolveEffectiveTier(subscription);
  const tierDef = TIER_DEFINITIONS[tier];

  if (tierDef.features[featureKey]) {
    return { allowed: true };
  }

  return {
    allowed: false,
    rejection: {
      code: 'FEATURE_LOCKED',
      featureKey,
      requiredTier: getMinimumTierForFeature(featureKey),
      currentUsage: 0,
      limit: 0,
    },
  };
}

export interface TournamentStartEligibilityInput {
  startedCountInCycle: number;
  currentlyActiveCount: number;
  boardsCount: number;
  cycleRenewalDate?: Date;
}

/**
 * Evaluates whether an organizer can start a tournament (or restart a reset tournament)
 * based on their monthly tournament quota, concurrency limit, and board limit.
 */
export function evaluateTournamentStartEligibility(
  subscription: AccountSubscriptionState | null | undefined,
  userRole: string | null | undefined,
  input: TournamentStartEligibilityInput
): { allowed: boolean; rejection?: PaywallRejection } {
  if (isAdmin(userRole)) {
    return { allowed: true };
  }

  const tier = resolveEffectiveTier(subscription);
  const tierDef = TIER_DEFINITIONS[tier];

  // 1. Concurrency limit: maximum active (in_progress) tournaments at a time
  const maxConcurrent =
    subscription?.customOverrides?.limits?.concurrent_active_tournaments ??
    tierDef.limits.concurrent_active_tournaments;

  if (maxConcurrent !== -1 && input.currentlyActiveCount >= maxConcurrent) {
    return {
      allowed: false,
      rejection: {
        code: 'CONCURRENCY_LIMIT_REACHED',
        featureKey: 'concurrent_active_tournaments',
        requiredTier: getNextTier(tier),
        currentUsage: input.currentlyActiveCount,
        limit: maxConcurrent,
        cycleRenewalDate: input.cycleRenewalDate?.toISOString(),
      },
    };
  }

  // 2. Monthly quota: tournaments started in this anniversary cycle
  const maxMonthly =
    subscription?.customOverrides?.limits?.tournaments_monthly_quota ??
    tierDef.limits.tournaments_monthly_quota;

  if (maxMonthly !== -1 && input.startedCountInCycle >= maxMonthly) {
    return {
      allowed: false,
      rejection: {
        code: 'MONTHLY_QUOTA_EXCEEDED',
        featureKey: 'tournaments_monthly_quota',
        requiredTier: getNextTier(tier),
        currentUsage: input.startedCountInCycle,
        limit: maxMonthly,
        cycleRenewalDate: input.cycleRenewalDate?.toISOString(),
      },
    };
  }

  // 3. Board count: loose check enforced at start time
  const maxBoards =
    subscription?.customOverrides?.limits?.boards_per_tournament ??
    tierDef.limits.boards_per_tournament;

  if (maxBoards !== -1 && input.boardsCount > maxBoards) {
    return {
      allowed: false,
      rejection: {
        code: 'BOARDS_LIMIT_EXCEEDED',
        featureKey: 'boards_per_tournament',
        requiredTier: getMinimumTierForQuota('boards_per_tournament', input.boardsCount),
        currentUsage: input.boardsCount,
        limit: maxBoards,
        cycleRenewalDate: input.cycleRenewalDate?.toISOString(),
      },
    };
  }

  return { allowed: true };
}

export interface TournamentSettingsEntitlementInput {
  boardsCount?: number | null;
  parentTournamentId?: string | null;
  hasGroupReferees?: boolean | null;
  requiresFee?: boolean | null;
  registrationFieldsCount?: number | null;
}

/**
 * Validates tournament creation/edit settings against the account's feature entitlements.
 */
export function evaluateTournamentSettingsEntitlements(
  subscription: AccountSubscriptionState | null | undefined,
  userRole: string | null | undefined,
  settings: TournamentSettingsEntitlementInput
): { allowed: boolean; rejection?: PaywallRejection } {
  if (isAdmin(userRole)) {
    return { allowed: true };
  }

  const tier = resolveEffectiveTier(subscription);
  const tierDef = TIER_DEFINITIONS[tier];

  // 1. Multi-division / Consolation check
  if (settings.parentTournamentId && !tierDef.features.multi_division) {
    return {
      allowed: false,
      rejection: {
        code: 'FEATURE_LOCKED',
        featureKey: 'multi_division',
        requiredTier: 'pro',
        currentUsage: 0,
        limit: 0,
      },
    };
  }

  // 2. Custom registration fields check
  if (
    settings.registrationFieldsCount &&
    settings.registrationFieldsCount > 0 &&
    !tierDef.features.custom_registration_fields
  ) {
    return {
      allowed: false,
      rejection: {
        code: 'FEATURE_LOCKED',
        featureKey: 'custom_registration_fields',
        requiredTier: 'pro',
        currentUsage: settings.registrationFieldsCount,
        limit: 0,
      },
    };
  }

  // 3. Entry fee tracking check
  if (settings.requiresFee && !tierDef.features.entry_fee_tracking) {
    return {
      allowed: false,
      rejection: {
        code: 'FEATURE_LOCKED',
        featureKey: 'entry_fee_tracking',
        requiredTier: 'starter',
        currentUsage: 1,
        limit: 0,
      },
    };
  }

  // 4. Group referee scheduler check
  if (settings.hasGroupReferees && !tierDef.features.group_referee_scheduler) {
    return {
      allowed: false,
      rejection: {
        code: 'FEATURE_LOCKED',
        featureKey: 'group_referee_scheduler',
        requiredTier: 'starter',
        currentUsage: 1,
        limit: 0,
      },
    };
  }

  return { allowed: true };
}
