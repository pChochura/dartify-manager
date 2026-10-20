'use client';

import { useState, useEffect, useCallback } from 'react';
import type { SoundTone } from '@/lib/audio/sound-synthesizer';
import type { VibrationPattern } from '@/lib/audio/haptics';

export interface NotificationSettings {
  soundEnabled: boolean;
  soundVolume: number; // 30 | 70 | 100
  matchCallTone: SoundTone;
  refereeDutyTone: boolean;
  victoryTone: boolean;
  vibrationEnabled: boolean;
  vibrationPattern: VibrationPattern;
  systemNotificationsEnabled: boolean;

  // Player alerts
  notifyMatchCall: boolean;
  notifyOnDeck: boolean;
  notifyRefereeDuty: boolean;
  notifyAdvancement: boolean;
  notifyBoardChange: boolean;

  // Organizer alerts
  notifyIdleBoard: boolean;
  notifyStalledMatch: boolean;
  notifyPhaseComplete: boolean;
  notifyCheckinMilestone: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  soundEnabled: true,
  soundVolume: 70,
  matchCallTone: 'classic_chime',
  refereeDutyTone: true,
  victoryTone: true,
  vibrationEnabled: true,
  vibrationPattern: 'pub_alert',
  systemNotificationsEnabled: true,

  // Player alerts
  notifyMatchCall: true,
  notifyOnDeck: true,
  notifyRefereeDuty: true,
  notifyAdvancement: true,
  notifyBoardChange: true,

  // Organizer alerts
  notifyIdleBoard: true,
  notifyStalledMatch: true,
  notifyPhaseComplete: true,
  notifyCheckinMilestone: true,
};

const STORAGE_KEY = 'dartify_notification_settings_v1';
const SETTINGS_EVENT = 'dartify:notification-settings-changed';

/**
 * Loads notification settings from localStorage with fallback to defaults.
 */
export function getStoredSettings(): NotificationSettings {
  if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_NOTIFICATION_SETTINGS;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

/**
 * Saves notification settings to localStorage and broadcasts change.
 */
export function saveStoredSettings(settings: NotificationSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: settings }));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Hook to read and update user notification and sound settings.
 */
export function useNotificationSettings() {
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setSettings(getStoredSettings());
    setIsLoaded(true);

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(e.newValue) });
        } catch {
          // Ignore parse errors
        }
      }
    };

    const handleCustomChange = (e: Event) => {
      const customEvent = e as CustomEvent<NotificationSettings>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener(SETTINGS_EVENT, handleCustomChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener(SETTINGS_EVENT, handleCustomChange);
    };
  }, []);

  const updateSettings = useCallback((updates: Partial<NotificationSettings>) => {
    // Immediately persist to localStorage synchronously so any immediate alerts get updated settings
    try {
      const current = getStoredSettings();
      saveStoredSettings({ ...current, ...updates });
    } catch {
      // Ignore
    }
    setSettings((prev) => {
      const next = { ...prev, ...updates };
      saveStoredSettings(next);
      return next;
    });
  }, []);

  const resetDefaults = useCallback(() => {
    setSettings(DEFAULT_NOTIFICATION_SETTINGS);
    saveStoredSettings(DEFAULT_NOTIFICATION_SETTINGS);
  }, []);

  return {
    settings,
    isLoaded,
    updateSettings,
    resetDefaults,
  };
}
