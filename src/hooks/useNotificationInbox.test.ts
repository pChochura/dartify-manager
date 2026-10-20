import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  getStoredInbox,
  saveStoredInbox,
  dispatchNotificationSensoryAlert,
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

  it('triggers service worker showNotification when service worker is available', async () => {
    const showNotificationMock = vi.fn().mockResolvedValue(undefined);
    const mockWindow = {
      location: { href: 'https://dartify.app/match/123' },
      localStorage: {
        getItem: vi.fn(() => JSON.stringify({ systemNotificationsEnabled: true, soundEnabled: false, vibrationEnabled: false })),
        setItem: vi.fn(),
      },
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      Notification: {
        permission: 'granted',
      },
      navigator: {
        serviceWorker: {
          getRegistration: vi.fn().mockResolvedValue({
            showNotification: showNotificationMock,
          }),
        },
      },
    };
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('navigator', mockWindow.navigator);
    vi.stubGlobal('Notification', mockWindow.Notification);

    dispatchNotificationSensoryAlert('match_call', 'Board 1 Call', 'Please report to Board 1');

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(showNotificationMock).toHaveBeenCalledWith('Board 1 Call', expect.objectContaining({
      body: 'Please report to Board 1',
      icon: '/icons/notification-icon.svg',
      badge: '/icons/notification-badge.svg',
    }));
  });

  it('falls back to Notification constructor when service worker is unavailable', async () => {
    const instances: unknown[] = [];
    class MockNotification {
      static permission = 'granted';
      constructor(public title: string, public options: unknown) {
        instances.push({ title, options });
      }
    }

    const mockWindow = {
      location: { href: 'https://dartify.app/match/123' },
      localStorage: {
        getItem: vi.fn(() => JSON.stringify({ systemNotificationsEnabled: true, soundEnabled: false, vibrationEnabled: false })),
        setItem: vi.fn(),
      },
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      Notification: MockNotification,
      navigator: {},
    };
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('navigator', mockWindow.navigator);
    vi.stubGlobal('Notification', MockNotification);

    dispatchNotificationSensoryAlert('match_call', 'Board 2 Call', 'Please report to Board 2');

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(instances.length).toBe(1);
    expect(instances[0]).toEqual(expect.objectContaining({
      title: 'Board 2 Call',
      options: expect.objectContaining({
        body: 'Please report to Board 2',
        icon: '/icons/notification-icon.svg',
        badge: '/icons/notification-badge.svg',
      }),
    }));
  });
});
