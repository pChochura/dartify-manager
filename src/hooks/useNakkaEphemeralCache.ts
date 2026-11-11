'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

export interface UseNakkaEphemeralCacheOptions<T> {
  key: string;
  fetcher: () => Promise<{ success?: boolean; error?: string; data?: T; [key: string]: unknown }>;
  intervalMs?: number;
  enabled?: boolean;
  shouldPoll?: (data: T | null) => boolean;
}

/**
 * Determines whether background live polling should remain active.
 * Polling is disabled for completed tournaments and active exclusively for tournaments in progress.
 */
export function shouldPollNakkaData<T>(
  data: T | null,
  customPredicate?: (data: T | null) => boolean
): boolean {
  if (customPredicate) return customPredicate(data);
  if (!data) return true;
  if (typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const inner = (obj.data ?? obj) as Record<string, unknown>;
    if (inner.status === 'completed' || inner.isCompleted === true) {
      return false;
    }
    if (typeof inner.status === 'string' && inner.status !== 'in_progress') {
      return false;
    }
  }
  return true;
}

export function useNakkaEphemeralCache<T>({
  key,
  fetcher,
  intervalMs = 30_000,
  enabled = true,
  shouldPoll,
}: UseNakkaEphemeralCacheOptions<T>) {
  const [data, setData] = useState<T | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = window.localStorage.getItem(`nakka_cache_${key}`);
      return stored ? (JSON.parse(stored) as T) : null;
    } catch {
      return null;
    }
  });

  const isPollingActive = useCallback((currentData: T | null): boolean => {
    if (!enabled) return false;
    return shouldPollNakkaData(currentData, shouldPoll);
  }, [enabled, shouldPoll]);

  const [isLoading, setIsLoading] = useState(!data);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const performFetch = useCallback(async (isInitial = false) => {
    if (!enabled) return;

    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }

    if (isInitial) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const res = await fetcherRef.current();
      if (res && res.success) {
        const payload = (res.data ?? res) as T;
        setData(payload);
        setError(null);
        try {
          window.localStorage.setItem(`nakka_cache_${key}`, JSON.stringify(payload));
        } catch {
          // ignore localStorage quota errors
        }
      } else if (res && res.error) {
        setError(res.error);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to fetch live Nakka data.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [enabled, key]);

  useEffect(() => {
    if (!enabled) return;

    if (!data) {
      void performFetch(true);
    }

    if (!isPollingActive(data)) {
      return;
    }

    const timer = setInterval(() => {
      void performFetch(false);
    }, intervalMs);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void performFetch(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, intervalMs, performFetch, isPollingActive, data]);

  return {
    data,
    isLoading,
    isRefreshing,
    error,
    refresh: () => performFetch(false),
  };
}
