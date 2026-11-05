import type { FeatureFlagRepository } from './feature-flag-ports';
import type { FeatureFlag, FeatureFlagKey } from '@/domain/feature-flags/types';
import { err, type Result } from '@/lib/result';

export async function listFeatureFlagsUseCase(
  repo: FeatureFlagRepository
): Promise<Result<FeatureFlag[]>> {
  return repo.listAll();
}

export async function isFeatureEnabledUseCase(
  repo: FeatureFlagRepository,
  key: FeatureFlagKey
): Promise<boolean> {
  const result = await repo.getFlag(key);
  if (!result.ok || !result.value) {
    return false;
  }
  return result.value.enabled;
}

export async function updateFeatureFlagUseCase(
  repo: FeatureFlagRepository,
  key: FeatureFlagKey,
  enabled: boolean
): Promise<Result<FeatureFlag>> {
  if (!key || typeof key !== 'string') {
    return err('invalid_input', 'Invalid feature flag key');
  }
  return repo.setFlag(key, enabled);
}
