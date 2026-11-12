import type { AccountTier, SubscriptionStatus } from '@/domain/entitlements/types';
import type { Result } from '@/lib/result';

export interface AdminUserTierRecord {
  userId: string;
  email: string;
  fullName: string | null;
  nickname: string | null;
  role: string;
  organizerStatus: string;
  avatarUrl: string | null;
  tier: AccountTier;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  subscribedAt: string;
  cycleAnchorDay: number;
}

export interface SetUserTierInput {
  userId: string;
  tier: AccountTier;
  periodEnd: string | null; // ISO string or null
}

export interface AdminUserTierRepository {
  listUsersWithTiers(): Promise<Result<AdminUserTierRecord[]>>;
  setUserTier(input: SetUserTierInput): Promise<Result<true>>;
}
