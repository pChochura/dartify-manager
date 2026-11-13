import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type {
  AdminUserTierRecord,
  AdminUserTierRepository,
  SetUserTierInput,
} from '@/application/admin/user-tier-ports';
import { resolveEffectiveTier } from '@/domain/entitlements/evaluator';
import { err, ok, type Result } from '@/lib/result';

export type Db = SupabaseClient<Database>;

export function createSupabaseAdminUserTierRepository(db: Db): AdminUserTierRepository {
  return {
    async listUsersWithTiers(): Promise<Result<AdminUserTierRecord[]>> {
      // 1. Fetch profiles
      const { data: profiles, error: profilesError } = await db
        .from('profiles')
        .select('id, email, full_name, nickname, role, organizer_status, avatar_url, created_at')
        .order('created_at', { ascending: false });

      if (profilesError) {
        console.error('Error listing profiles:', profilesError);
        return err('unexpected', profilesError.message);
      }

      // 2. Fetch subscriptions
      const { data: subs, error: subsError } = await db
        .from('account_subscriptions')
        .select('*');

      if (subsError) {
        console.error('Error listing subscriptions:', subsError);
        return err('unexpected', subsError.message);
      }

      const subMap = new Map((subs || []).map((s) => [s.user_id, s]));
      const now = new Date();

      const records: AdminUserTierRecord[] = (profiles || []).map((p) => {
        const sub = subMap.get(p.id);
        const effectiveTier = resolveEffectiveTier(
          sub
            ? {
                userId: sub.user_id,
                tier: sub.tier,
                status: sub.status,
                subscribedAt: sub.subscribed_at,
                cycleAnchorDay: sub.cycle_anchor_day,
                currentPeriodEnd: sub.current_period_end,
              }
            : null,
          now
        );

        return {
          userId: p.id,
          email: p.email,
          fullName: p.full_name,
          nickname: p.nickname,
          role: p.role,
          organizerStatus: p.organizer_status,
          avatarUrl: p.avatar_url,
          tier: effectiveTier,
          status: sub?.status ?? 'active',
          currentPeriodEnd: sub?.current_period_end ?? null,
          subscribedAt: sub?.subscribed_at ?? p.created_at ?? new Date().toISOString(),
          cycleAnchorDay: sub?.cycle_anchor_day ?? 1,
        };
      });

      return ok(records);
    },

    async setUserTier(input: SetUserTierInput): Promise<Result<true>> {
      const now = new Date();
      const payload: Database['public']['Tables']['account_subscriptions']['Insert'] = {
        user_id: input.userId,
        tier: input.tier,
        status: 'active',
        current_period_end: input.periodEnd,
        subscribed_at: now.toISOString(),
        cycle_anchor_day: now.getUTCDate(),
        updated_at: now.toISOString(),
      };

      let { error } = await db.from('account_subscriptions').upsert(
        payload,
        { onConflict: 'user_id' }
      );

      // Graceful fallback: If current_period_end column is not yet present in PostgREST schema cache
      // and periodEnd is null (permanent tier), retry without current_period_end
      if (
        error &&
        input.periodEnd === null &&
        typeof error.message === 'string' &&
        error.message.includes('current_period_end')
      ) {
        const fallbackPayload = { ...payload };
        delete fallbackPayload.current_period_end;
        const retryResult = await db.from('account_subscriptions').upsert(
          fallbackPayload,
          { onConflict: 'user_id' }
        );
        error = retryResult.error;
      }

      if (error) {
        console.error('Error updating user tier:', error);
        return err('unexpected', error.message);
      }

      return ok(true);
    },
  };
}
