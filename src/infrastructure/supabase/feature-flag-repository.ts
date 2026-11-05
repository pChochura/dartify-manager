import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { FeatureFlagRepository } from '@/application/admin/feature-flag-ports';
import type { FeatureFlag, FeatureFlagKey } from '@/domain/feature-flags/types';
import { ok, err, type Result } from '@/lib/result';

export function createSupabaseFeatureFlagRepository(
  supabase: SupabaseClient<Database>
): FeatureFlagRepository {
  return {
    async listAll(): Promise<Result<FeatureFlag[]>> {
      const { data, error } = await supabase
        .from('feature_flags')
        .select('*')
        .order('id', { ascending: true });

      if (error) {
        return err('unexpected', error.message);
      }

      const flags: FeatureFlag[] = (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        enabled: row.enabled,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));

      return ok(flags);
    },

    async getFlag(key: FeatureFlagKey): Promise<Result<FeatureFlag | null>> {
      const { data, error } = await supabase
        .from('feature_flags')
        .select('*')
        .eq('id', key)
        .maybeSingle();

      if (error) {
        return err('unexpected', error.message);
      }

      if (!data) return ok(null);

      return ok({
        id: data.id,
        name: data.name,
        description: data.description,
        enabled: data.enabled,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      });
    },

    async setFlag(key: FeatureFlagKey, enabled: boolean): Promise<Result<FeatureFlag>> {
      const { data, error } = await supabase
        .from('feature_flags')
        .update({
          enabled,
          updated_at: new Date().toISOString(),
        })
        .eq('id', key)
        .select('*')
        .single();

      if (error) {
        return err('unexpected', error.message);
      }

      return ok({
        id: data.id,
        name: data.name,
        description: data.description,
        enabled: data.enabled,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      });
    },
  };
}

/**
 * Fast helper to check feature flag status in server components and server actions.
 */
export async function isFeatureFlagEnabled(
  supabase: SupabaseClient<Database>,
  key: FeatureFlagKey
): Promise<boolean> {
  const { data } = await supabase
    .from('feature_flags')
    .select('enabled')
    .eq('id', key)
    .maybeSingle();

  return Boolean(data?.enabled);
}
