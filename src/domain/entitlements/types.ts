export type AccountTier = 'free' | 'starter' | 'pro' | 'enterprise';
export type SubscriptionStatus = 'active' | 'past_due' | 'canceled' | 'trialing';

export type QuantitativeFeatureKey =
  | 'tournaments_monthly_quota'
  | 'concurrent_active_tournaments'
  | 'boards_per_tournament'
  | 'players_per_tournament';

export type QualitativeFeatureKey =
  | 'multi_division'
  | 'advanced_phases'
  | 'custom_registration_fields'
  | 'entry_fee_tracking'
  | 'group_referee_scheduler'
  | 'nakka_integration'
  | 'leagues_creation'
  | 'clubs_creation'
  | 'advanced_export_stats'
  | 'chromecast_tv';

export type FeatureKey = QuantitativeFeatureKey | QualitativeFeatureKey;

export interface TierEntitlements {
  tier: AccountTier;
  limits: Record<QuantitativeFeatureKey, number>; // -1 indicates unlimited
  features: Record<QualitativeFeatureKey, boolean>;
}

export interface BillingCyclePeriod {
  cycleAnchorDay: number; // 1 - 31 (day of month user subscribed)
  periodStart: Date;
  periodEnd: Date;
}

export interface AccountSubscriptionState {
  userId: string;
  tier: AccountTier;
  status: SubscriptionStatus;
  subscribedAt: string; // ISO 8601
  cycleAnchorDay: number; // 1 - 31
  currentPeriodEnd?: string | null;
  customOverrides?: Partial<{
    limits: Partial<Record<QuantitativeFeatureKey, number>>;
    features: Partial<Record<QualitativeFeatureKey, boolean>>;
  }>;
}

export type PaywallRejectionCode =
  | 'MONTHLY_QUOTA_EXCEEDED'
  | 'CONCURRENCY_LIMIT_REACHED'
  | 'BOARDS_LIMIT_EXCEEDED'
  | 'FEATURE_LOCKED'
  | 'SUBSCRIPTION_INACTIVE';

export interface PaywallRejection {
  code: PaywallRejectionCode;
  featureKey: FeatureKey;
  requiredTier: AccountTier;
  currentUsage: number;
  limit: number;
  cycleRenewalDate?: string;
}
