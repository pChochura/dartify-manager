import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  getStoredSettings,
  saveStoredSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
} from './useNotificationSettings';

describe('useNotificationSettings', () => {
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    const mockWindow = {
      localStorage: {
        getItem: vi.fn((key: string) => mockStorage[key] || null),
        setItem: vi.fn((key: string, val: string) => {
          mockStorage[key] = val;
        }),
      },
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('window', mockWindow);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns default settings when storage is empty', () => {
    const settings = getStoredSettings();
    expect(settings).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
    expect(settings.soundEnabled).toBe(true);
    expect(settings.soundVolume).toBe(70);
  });

  it('saves and reads updated settings properly', () => {
    const custom = {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      soundVolume: 100,
      matchCallTone: 'modern_triad' as const,
      notifyIdleBoard: false,
    };

    saveStoredSettings(custom);
    const read = getStoredSettings();

    expect(read.soundVolume).toBe(100);
    expect(read.matchCallTone).toBe('modern_triad');
    expect(read.notifyIdleBoard).toBe(false);
  });
});
