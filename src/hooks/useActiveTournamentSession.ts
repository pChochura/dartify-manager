'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  type ActiveTournamentSession,
  filterActiveSessions,
  upsertActiveSession as upsertSessionDomain,
  removeActiveSession as removeSessionDomain,
} from '@/domain/tournament/active-session';
import { checkActiveTournamentSessionsAction } from '@/app/join/actions';
import type { TournamentSessionStatusResult } from '@/application/join/ports';
import { subscribeToTournamentStatus } from '@/lib/supabase/realtime';
import { usePageRestorationSync } from './usePageRestorationSync';

export const ACTIVE_SESSIONS_STORAGE_KEY = 'dartify_active_tournament_sessions';
export const ACTIVE_SESSIONS_CHANGED_EVENT = 'dartify_active_sessions_changed';

/** Pure helper to reconcile stored sessions with backend status checks */
export function reconcileSessionStatuses(
  currentSessions: ActiveTournamentSession[],
  statusResults: TournamentSessionStatusResult[]
): { updatedSessions: ActiveTournamentSession[]; hasChanged: boolean } {
  let hasChanged = false;
  let next = currentSessions;
  const resultMap = new Map(statusResults.map((r) => [r.tournamentId, r]));

  for (const session of currentSessions) {
    const res = resultMap.get(session.tournamentId) || resultMap.get(session.tournamentSlug);
    if (!res) continue;

    if (!res.isActive) {
      next = removeSessionDomain(next, session.tournamentId);
      hasChanged = true;
    } else {
      const needsUpdate =
        (res.actualStatus && session.status !== res.actualStatus) ||
        (res.tournamentName && session.tournamentName !== res.tournamentName) ||
        (res.tournamentSlug && session.tournamentSlug !== res.tournamentSlug);

      if (needsUpdate) {
        next = upsertSessionDomain(next, {
          ...session,
          status: res.actualStatus || session.status,
          tournamentName: res.tournamentName || session.tournamentName,
          tournamentSlug: res.tournamentSlug || session.tournamentSlug,
        });
        hasChanged = true;
      }
    }
  }

  return { updatedSessions: next, hasChanged };
}

function loadStoredSessions(): ActiveTournamentSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return filterActiveSessions(parsed);
  } catch {
    return [];
  }
}

function saveStoredSessions(sessions: ActiveTournamentSession[]) {
  if (typeof window === 'undefined') return;
  try {
    const valid = filterActiveSessions(sessions);
    window.localStorage.setItem(ACTIVE_SESSIONS_STORAGE_KEY, JSON.stringify(valid));
    window.dispatchEvent(new CustomEvent(ACTIVE_SESSIONS_CHANGED_EVENT));
  } catch {
    // ignore local storage errors
  }
}

export function useActiveTournamentSession() {
  const [sessions, setSessions] = useState<ActiveTournamentSession[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const refreshSessions = useCallback(() => {
    const loaded = loadStoredSessions();
    setSessions(loaded);
    setIsLoaded(true);
  }, []);

  const validateSessions = useCallback(async () => {
    const current = loadStoredSessions();
    if (current.length === 0) return;

    try {
      const results = await checkActiveTournamentSessionsAction(
        current.map((s) => ({ tournamentId: s.tournamentId, playerId: s.playerId }))
      );

      const { updatedSessions, hasChanged } = reconcileSessionStatuses(current, results);
      if (hasChanged) {
        saveStoredSessions(updatedSessions);
        setSessions(filterActiveSessions(updatedSessions));
      }
    } catch {
      // Ignore background network blip
    }
  }, []);

  useEffect(() => {
    refreshSessions();
    validateSessions();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === ACTIVE_SESSIONS_STORAGE_KEY) {
        refreshSessions();
      }
    };

    const handleCustomChange = () => {
      refreshSessions();
    };

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        validateSessions();
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(ACTIVE_SESSIONS_CHANGED_EVENT, handleCustomChange);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(ACTIVE_SESSIONS_CHANGED_EVENT, handleCustomChange);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshSessions, validateSessions]);

  usePageRestorationSync({
    onRestore: validateSessions,
  });

  const registerSession = useCallback(
    (
      data: Omit<ActiveTournamentSession, 'joinedAt' | 'lastActiveAt'> & {
        joinedAt?: string;
        lastActiveAt?: string;
      }
    ) => {
      const nowIso = new Date().toISOString();
      const current = loadStoredSessions();
      const existing = current.find(
        (s) => s.tournamentId === data.tournamentId || s.tournamentSlug === data.tournamentSlug
      );

      const nextSession: ActiveTournamentSession = {
        ...data,
        joinedAt: data.joinedAt || existing?.joinedAt || nowIso,
        lastActiveAt: data.lastActiveAt || nowIso,
      };

      const updated = upsertSessionDomain(current, nextSession);
      saveStoredSessions(updated);
      setSessions(filterActiveSessions(updated));
    },
    []
  );

  const removeSession = useCallback((tournamentIdOrSlug: string) => {
    const current = loadStoredSessions();
    const updated = removeSessionDomain(current, tournamentIdOrSlug);
    saveStoredSessions(updated);
    setSessions(updated);
  }, []);

  const updateSessionStatus = useCallback((tournamentId: string, status: string) => {
    const current = loadStoredSessions();
    const existing = current.find((s) => s.tournamentId === tournamentId);
    if (!existing) return;

    if (status === 'completed' || status === 'trashed' || status === 'cancelled') {
      const updated = removeSessionDomain(current, tournamentId);
      saveStoredSessions(updated);
      setSessions(updated);
      return;
    }

    const updated = upsertSessionDomain(current, {
      ...existing,
      status,
      lastActiveAt: new Date().toISOString(),
    });
    saveStoredSessions(updated);
    setSessions(filterActiveSessions(updated));
  }, []);

  const activeSession = sessions.length > 0 ? sessions[0] : null;

  // Reactively track realtime status/deletion of active tournament session
  useEffect(() => {
    if (!activeSession?.tournamentId) return;

    return subscribeToTournamentStatus(
      activeSession.tournamentId,
      (status, isDeleted) => {
        if (
          isDeleted ||
          status === 'completed' ||
          status === 'trashed' ||
          status === 'cancelled' ||
          status === 'removed' ||
          status === 'deleted'
        ) {
          removeSession(activeSession.tournamentId);
        } else if (status === 'open' || status === 'in_progress') {
          updateSessionStatus(activeSession.tournamentId, status);
        }
      },
      activeSession.playerId
    );
  }, [activeSession?.tournamentId, activeSession?.playerId, removeSession, updateSessionStatus]);

  return {
    isLoaded,
    activeSession,
    activeSessions: sessions,
    registerSession,
    removeSession,
    updateSessionStatus,
    validateSessions,
  };
}

/** Standalone registration helper for direct usage outside React hooks */
export function recordActiveTournamentSession(
  data: Omit<ActiveTournamentSession, 'joinedAt' | 'lastActiveAt'> & {
    joinedAt?: string;
    lastActiveAt?: string;
  }
) {
  if (typeof window === 'undefined') return;
  const nowIso = new Date().toISOString();
  const current = loadStoredSessions();
  const existing = current.find(
    (s) => s.tournamentId === data.tournamentId || s.tournamentSlug === data.tournamentSlug
  );

  const nextSession: ActiveTournamentSession = {
    ...data,
    joinedAt: data.joinedAt || existing?.joinedAt || nowIso,
    lastActiveAt: data.lastActiveAt || nowIso,
  };

  const updated = upsertSessionDomain(current, nextSession);
  saveStoredSessions(updated);
}

/** Standalone removal helper */
export function removeActiveTournamentSession(tournamentIdOrSlug: string) {
  if (typeof window === 'undefined') return;
  const current = loadStoredSessions();
  const updated = removeSessionDomain(current, tournamentIdOrSlug);
  saveStoredSessions(updated);
}
