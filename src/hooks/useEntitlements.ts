'use client';

import { useState, useEffect, useCallback } from 'react';
import { getUserEntitlementsAction, type UserEntitlementsState } from '@/app/actions/entitlements';
import type { AccountTier, QualitativeFeatureKey } from '@/domain/entitlements/types';
import { TIER_DEFINITIONS } from '@/domain/entitlements/tier-matrix';

const STORAGE_KEY = 'dartify_entitlements_cache';
let inMemoryCache: UserEntitlementsState | null = null;
const listeners = new Set<(state: UserEntitlementsState | null) => void>();

function notifyListeners(state: UserEntitlementsState | null) {
  inMemoryCache = state;
  listeners.forEach((listener) => {
    try {
      listener(state);
    } catch {
      // Ignore listener errors during dispatch
    }
  });
}

export function getStoredEntitlements(): UserEntitlementsState | null {
  if (inMemoryCache) return inMemoryCache;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      inMemoryCache = JSON.parse(raw);
      return inMemoryCache;
    }
  } catch {
    // Ignore storage parse failure
  }
  return null;
}

export function useEntitlements() {
  const [entitlements, setEntitlements] = useState<UserEntitlementsState | null>(() => getStoredEntitlements());
  const [isLoading, setIsLoading] = useState<boolean>(!entitlements);

  const refresh = useCallback(async () => {
    try {
      const fresh = await getUserEntitlementsAction();
      if (fresh) {
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
          } catch {
            // Ignore storage failure
          }
        }
        notifyListeners(fresh);
      }
    } catch {
      // Keep cached state on failure
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const listener = (nextState: UserEntitlementsState | null) => {
      setEntitlements(nextState);
    };
    listeners.add(listener);

    if (!inMemoryCache) {
      refresh();
    } else {
      setIsLoading(false);
    }

    return () => {
      listeners.delete(listener);
    };
  }, [refresh]);

  const tier: AccountTier = entitlements?.tier ?? 'free';
  const tierDef = TIER_DEFINITIONS[tier];

  const canUse = useCallback(
    (feature: QualitativeFeatureKey): boolean => {
      if (entitlements?.isAdmin) return true;
      if (entitlements?.features && entitlements.features[feature] !== undefined) {
        return Boolean(entitlements.features[feature]);
      }
      return Boolean(tierDef.features[feature]);
    },
    [entitlements, tierDef]
  );

  const monthlyQuota = entitlements?.limits.tournamentsMonthlyQuota ?? tierDef.limits.tournaments_monthly_quota;
  const cycleStartsCount = entitlements?.usage.cycleStartsCount ?? 0;
  const tournamentsRemaining =
    monthlyQuota === -1 ? 'unlimited' : Math.max(0, monthlyQuota - cycleStartsCount);

  const maxConcurrent =
    entitlements?.limits.concurrentActiveTournaments ?? tierDef.limits.concurrent_active_tournaments;
  const activeCount = entitlements?.usage.activeTournamentsCount ?? 0;
  const hasConcurrencyRoom = maxConcurrent === -1 || activeCount < maxConcurrent;
  const hasMonthlyRoom = monthlyQuota === -1 || cycleStartsCount < monthlyQuota;

  const canStartTournament = hasConcurrencyRoom && hasMonthlyRoom;

  return {
    tier,
    isAdmin: entitlements?.isAdmin ?? false,
    limits: entitlements?.limits ?? {
      tournamentsMonthlyQuota: tierDef.limits.tournaments_monthly_quota,
      concurrentActiveTournaments: tierDef.limits.concurrent_active_tournaments,
      boardsPerTournament: tierDef.limits.boards_per_tournament,
      playersPerTournament: tierDef.limits.players_per_tournament,
    },
    usage: entitlements?.usage ?? {
      cycleStartsCount: 0,
      activeTournamentsCount: 0,
      cycleRenewalDate: '',
    },
    tournamentsRemaining,
    canStartTournament,
    hasConcurrencyRoom,
    hasMonthlyRoom,
    canUse,
    isFeatureLocked: (feature: QualitativeFeatureKey) => !canUse(feature),
    isLoading,
    refresh,
  };
}
