'use client';

import * as React from 'react';
import type { ExtendedMatchRecord } from '@/domain/player/extended-stats';
import { fetchNakkaPlayerHistoryAction } from '@/app/actions/nakka';

const NAKKA_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes session cache

export type NakkaHistorySyncState = 'idle' | 'loading' | 'ready' | 'error';

interface CachedNakkaPayload {
  fetchedAt: number;
  matches: ExtendedMatchRecord[];
}

export interface UseNakkaPlayerHistoryResult {
  nakkaMatches: ExtendedMatchRecord[];
  nakkaSyncState: NakkaHistorySyncState;
  refreshNakkaHistory: () => Promise<void>;
}

/**
 * Fetches and session-caches online Nakka match history for any linked player profile.
 * Works identically for profile owners, other authenticated users, and public viewers.
 */
export function useNakkaPlayerHistory(
  nakkaPlayerId?: string | null
): UseNakkaPlayerHistoryResult {
  const [nakkaMatches, setNakkaMatches] = React.useState<ExtendedMatchRecord[]>([]);
  const [nakkaSyncState, setNakkaSyncState] = React.useState<NakkaHistorySyncState>(
    nakkaPlayerId ? 'loading' : 'idle'
  );
  const requestSeqRef = React.useRef(0);

  const syncNakkaHistory = React.useCallback(
    async (forceRefresh = false) => {
      const seq = ++requestSeqRef.current;

      if (!nakkaPlayerId) {
        setNakkaMatches([]);
        setNakkaSyncState('idle');
        return;
      }

      const cacheKey = `dartify_nakka_history_v1_${nakkaPlayerId}`;
      if (!forceRefresh && typeof window !== 'undefined') {
        try {
          const cachedRaw = window.sessionStorage.getItem(cacheKey);
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw) as CachedNakkaPayload;
            if (
              parsed &&
              Array.isArray(parsed.matches) &&
              Date.now() - parsed.fetchedAt < NAKKA_CACHE_TTL_MS
            ) {
              if (requestSeqRef.current === seq) {
                setNakkaMatches(parsed.matches);
                setNakkaSyncState('ready');
              }
              return;
            }
          }
        } catch {
          // Ignore malformed sessionStorage payload
        }
      }

      setNakkaSyncState('loading');
      try {
        const res = await fetchNakkaPlayerHistoryAction(nakkaPlayerId);
        if (requestSeqRef.current !== seq) return;

        if (res.success && Array.isArray(res.matches)) {
          setNakkaMatches(res.matches);
          setNakkaSyncState('ready');
          if (typeof window !== 'undefined') {
            try {
              const payload: CachedNakkaPayload = {
                fetchedAt: Date.now(),
                matches: res.matches,
              };
              window.sessionStorage.setItem(cacheKey, JSON.stringify(payload));
            } catch {
              // Ignore storage quota limits
            }
          }
        } else {
          setNakkaSyncState('error');
        }
      } catch {
        if (requestSeqRef.current === seq) {
          setNakkaSyncState('error');
        }
      }
    },
    [nakkaPlayerId]
  );

  React.useEffect(() => {
    void syncNakkaHistory(false);
  }, [syncNakkaHistory]);

  const refreshNakkaHistory = React.useCallback(
    () => syncNakkaHistory(true),
    [syncNakkaHistory]
  );

  return {
    nakkaMatches,
    nakkaSyncState,
    refreshNakkaHistory,
  };
}
