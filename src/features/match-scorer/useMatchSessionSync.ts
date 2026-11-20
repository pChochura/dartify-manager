'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { syncMatchSnapshotAction, type SyncSnapshotPayload } from '@/app/match/actions';
import {
  sessionThrowToRow,
  type MatchSessionState,
} from '@/domain/match/session-engine';
import { useScorerLanClient } from '@/lib/lan/useScorerLanClient';

export interface UseMatchSessionSyncOptions {
  session: MatchSessionState;
  isAuthoritative?: boolean;
  isPendingFinalizeConfirmation?: boolean;
  onSyncSuccess?: (version: number) => void;
  onOutdatedVersion?: (serverVersion: number) => void;
  onLeaseSuperseded?: (serverEpoch: number, stationName: string | null) => void;
  debounceMs?: number;
}

export function buildSyncSnapshotPayload(
  current: MatchSessionState,
  isPendingFinalizeConfirmation = false
): SyncSnapshotPayload {
  const isCompleted = current.status === 'completed' && !isPendingFinalizeConfirmation;
  const statusToSync =
    current.status === 'calling' || current.status === 'pending'
      ? 'in_progress'
      : current.status === 'completed' && isPendingFinalizeConfirmation
      ? 'in_progress'
      : current.status;

  return {
    matchId: current.matchId,
    tournamentId: current.tournamentId,
    stationSessionId: current.stationSessionId,
    stationVersion: current.stationVersion,
    leaseEpoch: current.leaseEpoch,
    status: statusToSync,
    winnerId: isPendingFinalizeConfirmation ? null : current.winnerId,
    currentLeg: current.currentLeg,
    currentTurnPlayerId: current.currentTurnPlayerId,
    currentThrowerSlot: current.currentThrowerSlot,
    player1Score: current.player1Score,
    player2Score: current.player2Score,
    player1LegsWon: current.player1LegsWon,
    player2LegsWon: current.player2LegsWon,
    starterPlayerId: current.starterPlayerId,
    throws: current.throws.map(sessionThrowToRow),
    isCompleted,
  };
}

export function useMatchSessionSync({
  session,
  isAuthoritative = true,
  isPendingFinalizeConfirmation = false,
  onSyncSuccess,
  onOutdatedVersion,
  onLeaseSuperseded,
  debounceMs = 400,
}: UseMatchSessionSyncOptions) {
  const [lastSyncedVersion, setLastSyncedVersion] = useState<number>(session.stationVersion);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? !navigator.onLine : false;
  });

  // Local-first P2P Wi-Fi connection directly to the Organizer's laptop
  const lanClient = useScorerLanClient({
    tournamentId: session.tournamentId,
    stationSessionId: session.stationSessionId,
    stationName: session.activeStationName ?? null,
    boardId: session.boardId,
    matchId: session.matchId,
    enabled: isAuthoritative,
  });

  const sessionRef = useRef<MatchSessionState>(session);
  sessionRef.current = session;

  const isAuthoritativeRef = useRef<boolean>(isAuthoritative);
  isAuthoritativeRef.current = isAuthoritative;

  const isPendingFinalizeConfirmationRef = useRef<boolean>(isPendingFinalizeConfirmation);
  isPendingFinalizeConfirmationRef.current = isPendingFinalizeConfirmation;

  const isSyncingRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset or align last synced version (e.g. after server takeover/rehydration)
  const resetSyncedVersion = useCallback((version: number) => {
    setLastSyncedVersion(version);
  }, []);

  // Core flush function: sends latest snapshot to backend
  const flushSync = useCallback(async () => {
    if (!isAuthoritativeRef.current || isSyncingRef.current) return;

    const current = sessionRef.current;
    if (current.stationVersion <= lastSyncedVersion) return;

    isSyncingRef.current = true;
    setIsSyncing(true);

    const versionToSync = current.stationVersion;
    const payload = buildSyncSnapshotPayload(current, isPendingFinalizeConfirmationRef.current);

    try {
      const res = await syncMatchSnapshotAction(payload);
      if (res.success) {
        setIsOffline(false);
        if (res.code === 'SYNCED') {
          setLastSyncedVersion(versionToSync);
          onSyncSuccess?.(versionToSync);
        } else if (res.code === 'OUTDATED_VERSION' && res.currentServerVersion != null) {
          setLastSyncedVersion(Math.max(versionToSync, res.currentServerVersion));
          onOutdatedVersion?.(res.currentServerVersion);
        }
      } else if (res.code === 'LEASE_SUPERSEDED') {
        // Displaced writer: align synced version to drop pendingSync block and notify handler
        setLastSyncedVersion(versionToSync);
        onLeaseSuperseded?.(res.currentServerEpoch ?? 1, res.currentStationName ?? null);
      }
    } catch {
      // Network failure: mark offline, snapshot remains safely cached in IndexedDB
      setIsOffline(true);
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);

      // If more mutations occurred while in-flight and still authoritative, flush again
      if (isAuthoritativeRef.current && sessionRef.current.stationVersion > versionToSync) {
        flushSync();
      }
    }
  }, [lastSyncedVersion, onSyncSuccess, onOutdatedVersion, onLeaseSuperseded]);

  // Schedule instant LAN emit + debounced cloud sync on station version increment
  useEffect(() => {
    if (!isAuthoritative || session.stationVersion <= lastSyncedVersion) return;

    // 1. Instant 0ms LAN Dispatch directly to Organizer's laptop over local Wi-Fi
    if (lanClient.isConnected) {
      const lanPayload = buildSyncSnapshotPayload(session, isPendingFinalizeConfirmationRef.current);
      lanClient.sendSnapshot(lanPayload);
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Critical events (leg finished, match finished) sync immediately to cloud
    const isCritical =
      session.status === 'completed' ||
      session.player1Score === 0 ||
      session.player2Score === 0;

    if (isCritical) {
      void flushSync();
    } else {
      debounceTimerRef.current = setTimeout(() => {
        void flushSync();
      }, debounceMs);
    }

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [isAuthoritative, session, lastSyncedVersion, debounceMs, flushSync, lanClient]);

  // Listen to network status
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setIsOffline(false);
      if (isAuthoritativeRef.current) {
        void flushSync();
      }
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushSync]);

  const hasPendingSync = Boolean(isAuthoritative && session.stationVersion > lastSyncedVersion);

  return {
    isSyncing,
    isOffline,
    isLanConnected: lanClient.isConnected,
    lanRttMs: lanClient.rttMs,
    lastSyncedVersion,
    hasPendingSync,
    resetSyncedVersion,
    triggerImmediateSync: flushSync,
  };
}
