import type {
  AccountTier,
  QualitativeFeatureKey,
  QuantitativeFeatureKey,
  TierEntitlements,
} from './types';

export const TIER_DEFINITIONS: Record<AccountTier, TierEntitlements> = {
  free: {
    tier: 'free',
    limits: {
      tournaments_monthly_quota: 2,
      concurrent_active_tournaments: 1,
      boards_per_tournament: 3,
      players_per_tournament: 16,
    },
    features: {
      multi_division: false,
      advanced_phases: false,
      custom_registration_fields: false,
      entry_fee_tracking: false,
      group_referee_scheduler: false,
      nakka_integration: false,
      leagues_creation: false,
      clubs_creation: false,
      advanced_export_stats: false,
      chromecast_tv: false,
    },
  },
  starter: {
    tier: 'starter',
    limits: {
      tournaments_monthly_quota: 6,
      concurrent_active_tournaments: 2,
      boards_per_tournament: 8,
      players_per_tournament: 32,
    },
    features: {
      multi_division: false,
      advanced_phases: true,
      custom_registration_fields: false,
      entry_fee_tracking: true,
      group_referee_scheduler: true,
      nakka_integration: false,
      leagues_creation: false,
      clubs_creation: true,
      advanced_export_stats: false,
      chromecast_tv: false,
    },
  },
  pro: {
    tier: 'pro',
    limits: {
      tournaments_monthly_quota: 30,
      concurrent_active_tournaments: 6,
      boards_per_tournament: -1,
      players_per_tournament: -1,
    },
    features: {
      multi_division: true,
      advanced_phases: true,
      custom_registration_fields: true,
      entry_fee_tracking: true,
      group_referee_scheduler: true,
      nakka_integration: true,
      leagues_creation: true,
      clubs_creation: true,
      advanced_export_stats: true,
      chromecast_tv: true,
    },
  },
  enterprise: {
    tier: 'enterprise',
    limits: {
      tournaments_monthly_quota: -1,
      concurrent_active_tournaments: -1,
      boards_per_tournament: -1,
      players_per_tournament: -1,
    },
    features: {
      multi_division: true,
      advanced_phases: true,
      custom_registration_fields: true,
      entry_fee_tracking: true,
      group_referee_scheduler: true,
      nakka_integration: true,
      leagues_creation: true,
      clubs_creation: true,
      advanced_export_stats: true,
      chromecast_tv: true,
    },
  },
};

const TIER_ORDER: AccountTier[] = ['free', 'starter', 'pro', 'enterprise'];

export function getNextTier(tier: AccountTier): AccountTier {
  const index = TIER_ORDER.indexOf(tier);
  if (index === -1 || index >= TIER_ORDER.length - 1) {
    return 'enterprise';
  }
  return TIER_ORDER[index + 1];
}

export function getMinimumTierForFeature(featureKey: QualitativeFeatureKey): AccountTier {
  for (const tier of TIER_ORDER) {
    if (TIER_DEFINITIONS[tier].features[featureKey]) {
      return tier;
    }
  }
  return 'enterprise';
}

export function getMinimumTierForQuota(
  key: QuantitativeFeatureKey,
  requiredAmount: number
): AccountTier {
  for (const tier of TIER_ORDER) {
    const limit = TIER_DEFINITIONS[tier].limits[key];
    if (limit === -1 || limit >= requiredAmount) {
      return tier;
    }
  }
  return 'enterprise';
}
