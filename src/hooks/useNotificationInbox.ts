'use client';

import { useState, useEffect, useCallback } from 'react';
import { getStoredSettings } from '@/hooks/useNotificationSettings';
import { playSynthesizedTone } from '@/lib/audio/sound-synthesizer';
import { triggerVibration } from '@/lib/audio/haptics';

export type NotificationType =
  | 'match_call'
  | 'on_deck'
  | 'referee_duty'
  | 'advancement'
  | 'board_change'
  | 'idle_board'
  | 'stalled_match'
  | 'system';

export interface TournamentNotification {
  id: string;
  timestamp: number;
  type: NotificationType;
  title: string;
  message: string;
  boardNumber?: number;
  matchId?: string;
  tournamentId?: string;
  actionUrl?: string;
  actionLabel?: string;
  isRead: boolean;
}

const STORAGE_KEY = 'dartify_notification_inbox_v1';
const INBOX_EVENT = 'dartify:notification-inbox-changed';
const MAX_NOTIFICATIONS = 50;

/**
 * Loads notification inbox items from localStorage.
 */
export function getStoredInbox(): TournamentNotification[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

/**
 * Saves notification inbox items to localStorage and broadcasts change.
 */
export function saveStoredInbox(items: TournamentNotification[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;

  try {
    const trimmed = items.slice(0, MAX_NOTIFICATIONS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    window.dispatchEvent(new CustomEvent(INBOX_EVENT, { detail: trimmed }));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Dispatches audio, vibration, and system notification for an alert according to user settings.
 */
export function dispatchNotificationSensoryAlert(
  type: NotificationType,
  title: string,
  message: string
): void {
  if (typeof window === 'undefined') return;

  const settings = getStoredSettings();
  const volumeNormalized = settings.soundVolume / 100;

  // 1. Audio playback
  if (settings.soundEnabled) {
    if (type === 'match_call') {
      playSynthesizedTone(settings.matchCallTone, volumeNormalized);
    } else if (type === 'referee_duty') {
      if (settings.refereeDutyTone) {
        playSynthesizedTone('referee_call', volumeNormalized);
      }
    } else if (type === 'advancement') {
      if (settings.victoryTone) {
        playSynthesizedTone('victory_fanfare', volumeNormalized);
      }
    } else {
      playSynthesizedTone('crisp_bell', volumeNormalized);
    }
  }

  // 2. Vibration
  if (settings.vibrationEnabled) {
    triggerVibration(settings.vibrationPattern);
  }

  // 3. System notification (if permission granted and enabled)
  if (
    settings.systemNotificationsEnabled &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    const showSysNotification = async () => {
      const targetUrl = typeof window !== 'undefined' && window.location ? window.location.href : '/';
      const options: NotificationOptions = {
        body: message,
        icon: '/icons/notification-icon.svg',
        badge: '/icons/notification-badge.svg',
        tag: `dartify_${type}`,
        data: { url: targetUrl },
      };

      // Try Service Worker registration first (mandatory on Android Chrome and iOS PWAs)
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && 'showNotification' in reg) {
            await reg.showNotification(title, options);
            return;
          }
        } catch {
          // Fall through to Notification constructor
        }
      }

      // Fallback to standard Notification constructor (Desktop Safari, Firefox, Chrome)
      try {
        const notif = new Notification(title, options);
        notif.onclick = () => {
          window.focus();
          notif.close();
        };
      } catch {
        // Ignore notification constructor errors in unsupported WebViews
      }
    };

    void showSysNotification();
  }
}

/**
 * Hook to manage the notification hub inbox.
 */
export function useNotificationInbox() {
  const [notifications, setNotifications] = useState<TournamentNotification[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setNotifications(getStoredInbox());
    setIsLoaded(true);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setNotifications(JSON.parse(e.newValue));
        } catch {
          // Ignore parse errors
        }
      }
    };

    const handleCustom = (e: Event) => {
      const customEvent = e as CustomEvent<TournamentNotification[]>;
      if (customEvent.detail) {
        setNotifications(customEvent.detail);
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(INBOX_EVENT, handleCustom);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(INBOX_EVENT, handleCustom);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const addNotification = useCallback(
    (item: Omit<TournamentNotification, 'id' | 'timestamp' | 'isRead'>) => {
      const newNotification: TournamentNotification = {
        ...item,
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        isRead: false,
      };

      setNotifications((prev) => {
        // Prevent immediate duplicates within 5 seconds for the same type & matchId
        const isDuplicate = prev.some(
          (p) =>
            p.type === item.type &&
            p.matchId === item.matchId &&
            Date.now() - p.timestamp < 5000
        );
        if (isDuplicate) return prev;

        const next = [newNotification, ...prev].slice(0, MAX_NOTIFICATIONS);
        saveStoredInbox(next);
        return next;
      });

      dispatchNotificationSensoryAlert(item.type, item.title, item.message);
    },
    []
  );

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...item, isRead: true } : item));
      saveStoredInbox(next);
      return next;
    });
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((item) => ({ ...item, isRead: true }));
      saveStoredInbox(next);
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setNotifications([]);
    saveStoredInbox([]);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveStoredInbox(next);
      return next;
    });
  }, []);

  return {
    notifications,
    unreadCount,
    isLoaded,
    addNotification,
    markAsRead,
    markAllAsRead,
    clearHistory,
    removeNotification,
  };
}
