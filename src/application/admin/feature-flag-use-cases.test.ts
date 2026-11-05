import { describe, it, expect, vi } from 'vitest';
import {
  listFeatureFlagsUseCase,
  isFeatureEnabledUseCase,
  updateFeatureFlagUseCase,
} from './feature-flag-use-cases';
import type { FeatureFlagRepository } from './feature-flag-ports';
import type { FeatureFlag } from '@/domain/feature-flags/types';
import { ok } from '@/lib/result';

describe('Feature Flag Use Cases', () => {
  const sampleFlags: FeatureFlag[] = [
    {
      id: 'chromecast_button',
      name: 'Chromecast / TV Casting',
      description: 'Show Chromecast streaming button and dialog in TV Scoreboard',
      enabled: false,
      createdAt: '2026-11-05T00:00:00Z',
      updatedAt: '2026-11-05T00:00:00Z',
    },
  ];

  it('lists all feature flags successfully', async () => {
    const mockRepo: FeatureFlagRepository = {
      listAll: vi.fn().mockResolvedValue(ok(sampleFlags)),
      getFlag: vi.fn(),
      setFlag: vi.fn(),
    };

    const result = await listFeatureFlagsUseCase(mockRepo);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual(sampleFlags);
    }
  });

  it('checks if a feature flag is enabled correctly', async () => {
    const mockRepo: FeatureFlagRepository = {
      listAll: vi.fn(),
      getFlag: vi.fn().mockImplementation(async (key: string) => {
        if (key === 'chromecast_button') return ok(sampleFlags[0]);
        return ok(null);
      }),
      setFlag: vi.fn(),
    };

    expect(await isFeatureEnabledUseCase(mockRepo, 'chromecast_button')).toBe(false);
    expect(await isFeatureEnabledUseCase(mockRepo, 'non_existent')).toBe(false);
  });

  it('updates a feature flag state', async () => {
    const updatedFlag: FeatureFlag = { ...sampleFlags[0], enabled: true };
    const mockRepo: FeatureFlagRepository = {
      listAll: vi.fn(),
      getFlag: vi.fn(),
      setFlag: vi.fn().mockResolvedValue(ok(updatedFlag)),
    };

    const result = await updateFeatureFlagUseCase(mockRepo, 'chromecast_button', true);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.enabled).toBe(true);
    }
    expect(mockRepo.setFlag).toHaveBeenCalledWith('chromecast_button', true);
  });

  it('returns error when flag key is empty', async () => {
    const mockRepo: FeatureFlagRepository = {
      listAll: vi.fn(),
      getFlag: vi.fn(),
      setFlag: vi.fn(),
    };

    const result = await updateFeatureFlagUseCase(mockRepo, '', true);
    expect(result.ok).toBe(false);
  });
});
