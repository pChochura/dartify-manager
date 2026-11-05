import type { FeatureFlag, FeatureFlagKey } from '@/domain/feature-flags/types';
import type { Result } from '@/lib/result';

export interface FeatureFlagRepository {
  listAll(): Promise<Result<FeatureFlag[]>>;
  getFlag(key: FeatureFlagKey): Promise<Result<FeatureFlag | null>>;
  setFlag(key: FeatureFlagKey, enabled: boolean): Promise<Result<FeatureFlag>>;
}
