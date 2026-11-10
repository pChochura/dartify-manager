'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { syncLiveNakkaTournamentAction } from '@/app/actions/nakka';

export interface UseNakkaLiveSyncOptions {
  tournamentId: string;
  isNakkaLive: boolean;
  intervalMs?: number;
  onSyncComplete?: (res: { updatedMatchesCount: number; isCompleted: boolean }) => void;
}

export function useNakkaLiveSync({
  tournamentId,
  isNakkaLive,
  intervalMs = 60_000, // 60s default per user specification
  onSyncComplete,
}: UseNakkaLiveSyncOptions) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const lastSyncTimeRef = useRef<number>(0);
  const isSyncingRef = useRef<boolean>(false);
  const onSyncCompleteRef = useRef(onSyncComplete);
  onSyncCompleteRef.current = onSyncComplete;

  const performSync = useCallback(async () => {
    if (!tournamentId || !isNakkaLive || isSyncingRef.current) {
      return;
    }

    // Skip if document is hidden to conserve resources
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }

    try {
      isSyncingRef.current = true;
      setIsSyncing(true);
      const res = await syncLiveNakkaTournamentAction(tournamentId);

      if (res && res.success) {
        const now = Date.now();
        lastSyncTimeRef.current = now;
        setLastSyncedAt(new Date(now));

        if (onSyncCompleteRef.current) {
          onSyncCompleteRef.current({
            updatedMatchesCount: res.updatedMatchesCount ?? 0,
            isCompleted: Boolean(res.isCompleted),
          });
        }
      }
    } catch (err) {
      console.error('[useNakkaLiveSync] Background sync failed:', err);
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [tournamentId, isNakkaLive]);

  // Manual trigger (bypasses visibility checks)
  const manualSync = useCallback(async () => {
    if (!tournamentId || isSyncingRef.current) {
      return;
    }

    try {
      isSyncingRef.current = true;
      setIsSyncing(true);
      const res = await syncLiveNakkaTournamentAction(tournamentId);

      if (res && res.success) {
        const now = Date.now();
        lastSyncTimeRef.current = now;
        setLastSyncedAt(new Date(now));

        if (onSyncCompleteRef.current) {
          onSyncCompleteRef.current({
            updatedMatchesCount: res.updatedMatchesCount ?? 0,
            isCompleted: Boolean(res.isCompleted),
          });
        }
      }
      return res;
    } catch (err) {
      console.error('[useNakkaLiveSync] Manual sync failed:', err);
      throw err;
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    if (!isNakkaLive || !tournamentId) {
      return;
    }

    // Schedule periodic timer
    const timer = setInterval(() => {
      void performSync();
    }, intervalMs);

    // Sync on tab visibility restoration if interval has elapsed
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const elapsed = Date.now() - lastSyncTimeRef.current;
        if (elapsed >= intervalMs) {
          void performSync();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isNakkaLive, tournamentId, intervalMs, performSync]);

  return {
    isSyncing,
    lastSyncedAt,
    manualSync,
  };
}
