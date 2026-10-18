import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  getStoredInbox,
  saveStoredInbox,
  type TournamentNotification,
} from './useNotificationInbox';

describe('useNotificationInbox', () => {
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

  it('returns empty inbox when storage is unpopulated', () => {
    expect(getStoredInbox()).toEqual([]);
  });

  it('saves and limits inbox to 50 items', () => {
    const items: TournamentNotification[] = Array.from({ length: 60 }, (_, i) => ({
      id: `notif_${i}`,
      timestamp: Date.now() - i * 1000,
      type: 'match_call',
      title: `Call ${i}`,
      message: `Board ${i}`,
      isRead: false,
    }));

    saveStoredInbox(items);
    const stored = getStoredInbox();

    expect(stored.length).toBe(50);
    expect(stored[0].id).toBe('notif_0');
  });
});
