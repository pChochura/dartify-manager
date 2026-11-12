import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type {
  StartTournamentGuardParams,
  StartTournamentGuardResult,
  SubscriptionRepository,
} from '@/application/entitlements/ports';
import type { AccountSubscriptionState } from '@/domain/entitlements/types';
import { getNextTier } from '@/domain/entitlements/tier-matrix';

export type Db = SupabaseClient<Database>;

export function createSubscriptionRepository(db: Db): SubscriptionRepository {
  return {
    async getSubscription(userId: string): Promise<AccountSubscriptionState | null> {
      const { data, error } = await db
        .from('account_subscriptions')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching subscription:', error);
        return null;
      }

      if (!data) {
        // Return default Free tier state anchored on the 1st
        return {
          userId,
          tier: 'free',
          status: 'active',
          subscribedAt: new Date().toISOString(),
          cycleAnchorDay: 1,
        };
      }

      return {
        userId: data.user_id,
        tier: data.tier,
        status: data.status,
        subscribedAt: data.subscribed_at,
        cycleAnchorDay: data.cycle_anchor_day,
        currentPeriodEnd: data.current_period_end,
        customOverrides: (data.custom_overrides as AccountSubscriptionState['customOverrides']) ?? undefined,
      };
    },

    async getCycleStartsCount(organizerId: string, periodStart: Date): Promise<number> {
      const { count, error } = await db
        .from('tournament_start_events')
        .select('*', { count: 'exact', head: true })
        .eq('organizer_id', organizerId)
        .gte('started_at', periodStart.toISOString());

      if (error) {
        console.error('Error fetching cycle starts count:', error);
        return 0;
      }

      return count ?? 0;
    },

    async getActiveTournamentsCount(organizerId: string, excludeTournamentId?: string): Promise<number> {
      let query = db
        .from('tournaments')
        .select('*', { count: 'exact', head: true })
        .eq('organizer_id', organizerId)
        .eq('status', 'in_progress');

      if (excludeTournamentId) {
        query = query.neq('id', excludeTournamentId);
      }

      const { count, error } = await query;
      if (error) {
        console.error('Error fetching active tournaments count:', error);
        return 0;
      }

      return count ?? 0;
    },

    async startTournamentWithGuard(
      params: StartTournamentGuardParams
    ): Promise<StartTournamentGuardResult> {
      const { data, error } = await db.rpc('start_tournament_with_quota_guard', {
        p_tournament_id: params.tournamentId,
        p_organizer_id: params.organizerId,
        p_max_monthly_quota: params.maxMonthlyQuota,
        p_max_concurrent: params.maxConcurrent,
        p_period_start: params.periodStart.toISOString(),
        p_is_reopen: params.isReopen ?? false,
      });

      if (error) {
        console.error('RPC start_tournament_with_quota_guard error:', error);
        return {
          ok: false,
          error: {
            code: 'SUBSCRIPTION_INACTIVE',
            featureKey: 'tournaments_monthly_quota',
            requiredTier: 'free',
            currentUsage: 0,
            limit: 0,
          },
        };
      }

      const res = data as {
        success: boolean;
        error?: string;
        active_count?: number;
        starts_count?: number;
        limit?: number;
      };

      if (!res.success) {
        if (res.error === 'CONCURRENCY_LIMIT_REACHED') {
          return {
            ok: false,
            error: {
              code: 'CONCURRENCY_LIMIT_REACHED',
              featureKey: 'concurrent_active_tournaments',
              requiredTier: getNextTier('free'),
              currentUsage: res.active_count ?? params.maxConcurrent,
              limit: params.maxConcurrent,
            },
          };
        }

        if (res.error === 'MONTHLY_QUOTA_EXCEEDED') {
          return {
            ok: false,
            error: {
              code: 'MONTHLY_QUOTA_EXCEEDED',
              featureKey: 'tournaments_monthly_quota',
              requiredTier: getNextTier('free'),
              currentUsage: res.starts_count ?? params.maxMonthlyQuota,
              limit: params.maxMonthlyQuota,
            },
          };
        }

        return {
          ok: false,
          error: {
            code: 'FEATURE_LOCKED',
            featureKey: 'tournaments_monthly_quota',
            requiredTier: 'starter',
            currentUsage: 0,
            limit: 0,
          },
        };
      }

      return {
        ok: true,
        value: {
          startsCount: res.starts_count ?? 1,
          activeCount: res.active_count ?? 1,
        },
      };
    },
  };
}
