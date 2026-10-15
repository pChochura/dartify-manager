'use client';

import { useCallback, useEffect, useState } from 'react';
import { revokeTournamentAccessAction } from '@/app/match/actions';
import {
  forgetMatchConfirmedInSession,
  forgetTournamentDevice,
  isMatchConfirmedInSession,
  isTournamentDeviceAuthorized,
  rememberMatchConfirmedInSession,
} from '@/lib/browser/tournament-auth-storage';
import { isIntentConfirmationRequired } from '@/domain/match/intent-guard';

interface UseMatchIntentGuardOptions {
  tournamentId: string;
  matchId?: string | null;
  matchStatus?: string | null;
  isInitiallyAuthorized?: boolean;
  hasTournamentPassword?: boolean;
  onStartMatch?: () => Promise<void> | void;
}

export function useMatchIntentGuard({
  tournamentId,
  matchId,
  matchStatus,
  isInitiallyAuthorized = false,
  hasTournamentPassword = false,
  onStartMatch,
}: UseMatchIntentGuardOptions) {
  const [isAuthorized, setIsAuthorized] = useState(() => {
    if (isInitiallyAuthorized || !hasTournamentPassword) return true;
    return isTournamentDeviceAuthorized(tournamentId);
  });

  const [isMatchConfirmed, setIsMatchConfirmed] = useState<boolean>(() => {
    if (!matchId) return false;
    return isMatchConfirmedInSession(matchId);
  });

  const [isStarting, setIsStarting] = useState(false);

  // Sync confirmed state whenever current active match changes
  useEffect(() => {
    if (!matchId) {
      setIsMatchConfirmed(false);
      return;
    }

    if (matchStatus === 'completed' || matchStatus === 'walkover') {
      forgetMatchConfirmedInSession(matchId);
      setIsMatchConfirmed(false);
      return;
    }

    setIsMatchConfirmed(isMatchConfirmedInSession(matchId));
  }, [matchId, matchStatus]);

  const confirmAndEnter = useCallback(async () => {
    if (!matchId) return;

    rememberMatchConfirmedInSession(matchId);
    setIsMatchConfirmed(true);

    if (matchStatus === 'calling' && onStartMatch) {
      setIsStarting(true);
      try {
        await onStartMatch();
      } finally {
        setIsStarting(false);
      }
    }
  }, [matchId, matchStatus, onStartMatch]);

  const markAuthorized = useCallback(() => {
    setIsAuthorized(true);
  }, []);

  const revokeAuthorization = useCallback(async () => {
    forgetTournamentDevice(tournamentId);
    setIsAuthorized(false);
    if (matchId) {
      forgetMatchConfirmedInSession(matchId);
      setIsMatchConfirmed(false);
    }
    await revokeTournamentAccessAction(tournamentId);
  }, [tournamentId, matchId]);

  const needsIntentGuard =
    Boolean(matchId) && isIntentConfirmationRequired(matchStatus) && !isMatchConfirmed;

  return {
    isAuthorized,
    isMatchConfirmed,
    needsIntentGuard,
    isStarting,
    confirmAndEnter,
    markAuthorized,
    revokeAuthorization,
  };
}
