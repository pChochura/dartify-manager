'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { isAdmin as checkIsAdmin, isOrganizer as checkIsOrganizer } from '@/domain/user/role';

export interface UserAccessState {
  isLoggedIn: boolean;
  isOrganizer: boolean;
  isAdmin: boolean;
  userId: string | null;
  role: string | null;
  organizerStatus: string | null;
  avatarUrl: string | null;
  isLoading: boolean;
}

export interface UseUserAccessOptions {
  initialIsOrganizer?: boolean;
  initialIsAdmin?: boolean;
  initialIsAuthenticated?: boolean;
  userId?: string | null;
}

const STORAGE_KEY = 'dartify_user_access_cache';

let inMemoryCache: UserAccessState | null = null;
const listeners = new Set<(state: UserAccessState) => void>();

function notifyListeners(state: UserAccessState) {
  inMemoryCache = state;
  listeners.forEach((listener) => {
    try {
      listener(state);
    } catch {
      // Ignore listener errors during dispatch
    }
  });
}

/**
 * Retrieves the cached access state from memory or sessionStorage.
 */
export function getStoredUserAccess(): UserAccessState | null {
  if (inMemoryCache) return inMemoryCache;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      inMemoryCache = { ...parsed, isLoading: false };
      return inMemoryCache;
    }
  } catch {
    // Ignore storage parse failure
  }
  return null;
}

/**
 * Persists the user access state in memory and sessionStorage.
 */
export function setStoredUserAccess(access: UserAccessState | null): void {
  inMemoryCache = access;
  if (typeof window === 'undefined') return;
  try {
    if (access) {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(access));
    } else {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage write failure
  }
}

/**
 * Fetches user profile permissions from Supabase and updates cache.
 */
export async function fetchClientUserAccess(): Promise<UserAccessState> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    const unauthState: UserAccessState = {
      isLoggedIn: false,
      isOrganizer: false,
      isAdmin: false,
      userId: null,
      role: null,
      organizerStatus: null,
      avatarUrl: null,
      isLoading: false,
    };
    setStoredUserAccess(null);
    notifyListeners(unauthState);
    return unauthState;
  }

  const userId = session.user.id;
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, organizer_status, avatar_url')
    .eq('id', userId)
    .maybeSingle();

  const role = profile?.role || 'player';
  const organizerStatus = profile?.organizer_status || 'none';
  const admin = checkIsAdmin(role);
  const organizer = checkIsOrganizer(role, organizerStatus);

  const authState: UserAccessState = {
    isLoggedIn: true,
    isOrganizer: organizer,
    isAdmin: admin,
    userId,
    role,
    organizerStatus,
    avatarUrl: profile?.avatar_url || null,
    isLoading: false,
  };

  setStoredUserAccess(authState);
  notifyListeners(authState);
  return authState;
}

/**
 * Force refresh of the user access cache across all listeners.
 */
export function refreshUserAccess(): Promise<UserAccessState> {
  return fetchClientUserAccess();
}

/**
 * React hook that guarantees reliable, persistent organizer and admin access
 * across all client pages and navigation overlays.
 */
export function useUserAccess(options?: UseUserAccessOptions): UserAccessState {
  const { initialIsOrganizer, initialIsAdmin, initialIsAuthenticated, userId } = options || {};

  const [state, setState] = useState<UserAccessState>(() => {
    // 1. If explicit server props indicate elevated access, seed state immediately
    if (initialIsAdmin || initialIsOrganizer || initialIsAuthenticated) {
      const admin = Boolean(initialIsAdmin);
      const organizer = Boolean(initialIsOrganizer || initialIsAdmin);
      const auth = Boolean(initialIsAuthenticated || initialIsAdmin || initialIsOrganizer);
      const seeded: UserAccessState = {
        isLoggedIn: auth,
        isOrganizer: organizer,
        isAdmin: admin,
        userId: userId ?? null,
        role: admin ? 'admin' : organizer ? 'organizer' : 'player',
        organizerStatus: organizer ? 'approved' : 'none',
        avatarUrl: null,
        isLoading: false,
      };
      setStoredUserAccess(seeded);
      return seeded;
    }

    // 2. Fall back to cached access from previous route navigations
    const stored = getStoredUserAccess();
    if (stored) return stored;

    // 3. Fall back to loading default
    return {
      isLoggedIn: false,
      isOrganizer: false,
      isAdmin: false,
      userId: null,
      role: null,
      organizerStatus: null,
      avatarUrl: null,
      isLoading: true,
    };
  });

  useEffect(() => {
    // If props update with positive permission, update immediately
    if (initialIsAdmin || initialIsOrganizer || initialIsAuthenticated) {
      const admin = Boolean(initialIsAdmin);
      const organizer = Boolean(initialIsOrganizer || initialIsAdmin);
      const auth = Boolean(initialIsAuthenticated || initialIsAdmin || initialIsOrganizer);
      const updated: UserAccessState = {
        isLoggedIn: auth,
        isOrganizer: organizer,
        isAdmin: admin,
        userId: userId ?? null,
        role: admin ? 'admin' : organizer ? 'organizer' : 'player',
        organizerStatus: organizer ? 'approved' : 'none',
        avatarUrl: inMemoryCache?.avatarUrl ?? null,
        isLoading: false,
      };
      setState((prev) => ({
        ...prev,
        isLoggedIn: auth || prev.isLoggedIn,
        isOrganizer: organizer || prev.isOrganizer,
        isAdmin: admin || prev.isAdmin,
        isLoading: false,
      }));
      setStoredUserAccess(updated);
    }

    const listener = (newState: UserAccessState) => {
      setState(newState);
    };

    listeners.add(listener);

    // Revalidate client session in background
    fetchClientUserAccess();

    // Subscribe to auth state transitions (sign in, sign out, token refresh)
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      fetchClientUserAccess();
    });

    return () => {
      listeners.delete(listener);
      subscription.unsubscribe();
    };
  }, [initialIsAdmin, initialIsOrganizer, initialIsAuthenticated, userId]);

  return state;
}
