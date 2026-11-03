'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  type ActiveTournamentSession,
  filterActiveSessions,
  upsertActiveSession as upsertSessionDomain,
  removeActiveSession as removeSessionDomain,
} from '@/domain/tournament/active-session';

export const ACTIVE_SESSIONS_STORAGE_KEY = 'dartify_active_tournament_sessions';
export const ACTIVE_SESSIONS_CHANGED_EVENT = 'dartify_active_sessions_changed';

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

  useEffect(() => {
    refreshSessions();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === ACTIVE_SESSIONS_STORAGE_KEY) {
        refreshSessions();
      }
    };

    const handleCustomChange = () => {
      refreshSessions();
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(ACTIVE_SESSIONS_CHANGED_EVENT, handleCustomChange);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(ACTIVE_SESSIONS_CHANGED_EVENT, handleCustomChange);
    };
  }, [refreshSessions]);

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

    if (status === 'completed' || status === 'trashed') {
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

  return {
    isLoaded,
    activeSession,
    activeSessions: sessions,
    registerSession,
    removeSession,
    updateSessionStatus,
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
