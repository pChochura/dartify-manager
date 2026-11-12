'use client';

import * as React from 'react';
import type { ExtendedMatchRecord } from '@/domain/player/extended-stats';

export const NAKKA_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes cache freshness
const NAKKA_CACHE_KEY_PREFIX = 'dartify_nakka_history_v1_';

export type NakkaHistorySyncState = 'idle' | 'loading' | 'ready' | 'error';

interface CachedNakkaPayload {
  fetchedAt: number;
  matches: ExtendedMatchRecord[];
}

export interface ReadCachedNakkaResult {
  matches: ExtendedMatchRecord[];
  isFresh: boolean;
}

export interface UseNakkaPlayerHistoryResult {
  nakkaMatches: ExtendedMatchRecord[];
  nakkaSyncState: NakkaHistorySyncState;
  refreshNakkaHistory: () => Promise<void>;
}

function getCacheKey(nakkaPlayerId: string): string {
  return `${NAKKA_CACHE_KEY_PREFIX}${nakkaPlayerId}`;
}

/**
 * Reads cached Nakka match history from persistent localStorage (with legacy sessionStorage fallback),
 * returning both the parsed matches and whether the entry is still within TTL.
 */
export function readCachedNakkaHistory(
  nakkaPlayerId: string,
  nowMs: number = Date.now(),
  storageOverride?: Pick<Storage, 'getItem'> | null
): ReadCachedNakkaResult | null {
  if (!nakkaPlayerId) return null;
  const cacheKey = getCacheKey(nakkaPlayerId);

  const candidates: Array<Pick<Storage, 'getItem'> | null | undefined> = storageOverride
    ? [storageOverride]
    : typeof window !== 'undefined'
    ? [window.localStorage, window.sessionStorage]
    : [];

  for (const store of candidates) {
    if (!store) continue;
    try {
      const raw = store.getItem(cacheKey);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as CachedNakkaPayload;
      if (parsed && Array.isArray(parsed.matches) && typeof parsed.fetchedAt === 'number') {
        return {
          matches: parsed.matches,
          isFresh: nowMs - parsed.fetchedAt < NAKKA_CACHE_TTL_MS,
        };
      }
    } catch {
      // Ignore malformed cache payloads
    }
  }

  return null;
}

/**
 * Persists Nakka match history to localStorage cleanly so subsequent visits show data immediately
 * without blocking initial render.
 */
export function writeCachedNakkaHistory(
  nakkaPlayerId: string,
  matches: ExtendedMatchRecord[],
  nowMs: number = Date.now(),
  storageOverride?: Pick<Storage, 'setItem' | 'removeItem' | 'key' | 'length'> | null
): void {
  if (!nakkaPlayerId) return;
  const store =
    storageOverride ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;

  const cacheKey = getCacheKey(nakkaPlayerId);
  const serialized = JSON.stringify({ fetchedAt: nowMs, matches } satisfies CachedNakkaPayload);

  try {
    store.setItem(cacheKey, serialized);
  } catch {
    // Evict older Nakka history entries and retry once on quota limits
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && k.startsWith(NAKKA_CACHE_KEY_PREFIX) && k !== cacheKey) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        store.removeItem(k);
      }
      store.setItem(cacheKey, serialized);
    } catch {
      // Ignore storage quota limits safely
    }
  }
}

/**
 * Fetches and caches online Nakka match history cleanly in the background via `/api/nakka/player-history`,
 * bypassing Next.js Server Action queues so initial profile and Stats tab renders never freeze.
 */
export function useNakkaPlayerHistory(
  nakkaPlayerId?: string | null
): UseNakkaPlayerHistoryResult {
  const [nakkaMatches, setNakkaMatches] = React.useState<ExtendedMatchRecord[]>([]);
  const [nakkaSyncState, setNakkaSyncState] = React.useState<NakkaHistorySyncState>(
    nakkaPlayerId ? 'loading' : 'idle'
  );
  const requestSeqRef = React.useRef(0);
  const abortRef = React.useRef<AbortController | null>(null);

  const performBackgroundFetch = React.useCallback(
    async (targetId: string, seq: number) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch(
          `/api/nakka/player-history?id=${encodeURIComponent(targetId)}`,
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store',
            signal: controller.signal,
          }
        );

        if (requestSeqRef.current !== seq) return;

        const data = (await res.json().catch(() => null)) as {
          success?: boolean;
          matches?: ExtendedMatchRecord[];
        } | null;

        if (requestSeqRef.current !== seq) return;

        if (res.ok && data?.success && Array.isArray(data.matches)) {
          const nextMatches = data.matches;
          writeCachedNakkaHistory(targetId, nextMatches);
          React.startTransition(() => {
            if (requestSeqRef.current !== seq) return;
            setNakkaMatches(nextMatches);
            setNakkaSyncState('ready');
          });
        } else {
          setNakkaSyncState('error');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        if (requestSeqRef.current === seq) {
          setNakkaSyncState('error');
        }
      }
    },
    []
  );

  React.useEffect(() => {
    const seq = ++requestSeqRef.current;

    if (!nakkaPlayerId) {
      abortRef.current?.abort();
      setNakkaMatches([]);
      setNakkaSyncState('idle');
      return;
    }

    // 1. Hydrate immediately from persistent cache so chart & stats show right away
    const cached = readCachedNakkaHistory(nakkaPlayerId);
    if (cached) {
      setNakkaMatches(cached.matches);
      if (cached.isFresh) {
        setNakkaSyncState('ready');
        return;
      }
    }

    // 2. Schedule background refresh after initial paint so first launch never stutters or blocks
    setNakkaSyncState('loading');
    let timeoutId: number | null = null;
    let rafId: number | null = null;

    const trigger = () => {
      timeoutId = window.setTimeout(() => {
        if (requestSeqRef.current === seq) {
          void performBackgroundFetch(nakkaPlayerId, seq);
        }
      }, 0);
    };

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(trigger);
    } else if (typeof window !== 'undefined') {
      trigger();
    }

    return () => {
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
      abortRef.current?.abort();
    };
  }, [nakkaPlayerId, performBackgroundFetch]);

  const refreshNakkaHistory = React.useCallback(async () => {
    if (!nakkaPlayerId) return;
    const seq = ++requestSeqRef.current;
    setNakkaSyncState('loading');
    await performBackgroundFetch(nakkaPlayerId, seq);
  }, [nakkaPlayerId, performBackgroundFetch]);

  return {
    nakkaMatches,
    nakkaSyncState,
    refreshNakkaHistory,
  };
}
