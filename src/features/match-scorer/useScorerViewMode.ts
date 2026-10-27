'use client';

import { useCallback, useSyncExternalStore } from 'react';

export type ScorerViewMode = 'simple' | 'classic';

const STORAGE_KEY = 'dartify.scorerView';
const MOBILE_QUERY = '(max-width: 767px)';
const CHANGE_EVENT = 'dartify:scorer-view-change';

function subscribe(callback: () => void) {
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener('change', callback);
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    mql.removeEventListener('change', callback);
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function readPreference(): ScorerViewMode {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'classic' ? 'classic' : 'simple';
  } catch {
    return 'simple';
  }
}

/**
 * Simple (keyboard-first) view is the default. Narrow viewports always use the
 * classic keypad view without overwriting the stored preference.
 */
export function useScorerViewMode() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => 'simple' as ScorerViewMode);
  const isMobile = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  );

  const setPreference = useCallback((mode: ScorerViewMode) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // storage unavailable; ignore
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return {
    mode: isMobile ? ('classic' as ScorerViewMode) : preference,
    preference,
    isMobile,
    setPreference,
  };
}
