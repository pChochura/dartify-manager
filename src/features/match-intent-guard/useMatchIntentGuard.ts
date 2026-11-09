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
import { createTournamentAuthToken } from '@/domain/tournament/password';
import { subscribeToTournamentPassword } from '@/lib/supabase/realtime';

interface UseMatchIntentGuardOptions {
  tournamentId: string;
  tournamentPassword?: string | null;
  isOrganizer?: boolean;
  matchId?: string | null;
  matchStatus?: string | null;
  participantPlayerIds?: string[];
  isInitiallyAuthorized?: boolean;
  hasTournamentPassword?: boolean;
  onStartMatch?: () => Promise<void> | void;
}

export function useMatchIntentGuard({
  tournamentId,
  tournamentPassword,
  isOrganizer = false,
  matchId,
  matchStatus,
  participantPlayerIds,
  isInitiallyAuthorized = false,
  hasTournamentPassword = false,
  onStartMatch,
}: UseMatchIntentGuardOptions) {
  const [currentPassword, setCurrentPassword] = useState<string | null>(tournamentPassword ?? null);

  useEffect(() => {
    if (tournamentPassword !== undefined) {
      setCurrentPassword(tournamentPassword);
    }
  }, [tournamentPassword]);

  const hasPassword = Boolean(currentPassword);
  const expectedToken = createTournamentAuthToken(tournamentId, currentPassword);

  const isPlayerParticipant = useCallback(() => {
    if (typeof window === 'undefined') return false;
    if (!participantPlayerIds || participantPlayerIds.length === 0) return false;
    try {
      const raw = localStorage.getItem(`dartify_player_${tournamentId}`);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed?.id && participantPlayerIds.includes(parsed.id)) {
        return true;
      }
    } catch {
      // ignore JSON parse or storage errors
    }
    return false;
  }, [tournamentId, participantPlayerIds]);

  const [isAuthorized, setIsAuthorized] = useState(() => {
    if (isOrganizer) return true;
    if (!hasPassword && !hasTournamentPassword) return true;
    if (isInitiallyAuthorized) return true;
    if (isPlayerParticipant()) return true;
    return isTournamentDeviceAuthorized(tournamentId, expectedToken);
  });

  // On client mount, re-verify authorization from browser storage
  useEffect(() => {
    if (isOrganizer || isAuthorized) return;
    if (!hasPassword && !hasTournamentPassword) {
      setIsAuthorized(true);
      return;
    }
    if (isPlayerParticipant()) {
      setIsAuthorized(true);
      return;
    }
    if (isTournamentDeviceAuthorized(tournamentId, expectedToken)) {
      setIsAuthorized(true);
    }
  }, [tournamentId, expectedToken, isOrganizer, hasPassword, hasTournamentPassword, isAuthorized, isPlayerParticipant]);

  // Listen for real-time tournament password updates to immediately revoke connected devices
  useEffect(() => {
    return subscribeToTournamentPassword(tournamentId, (newPassword) => {
      setCurrentPassword(newPassword);
      if (!newPassword) {
        setIsAuthorized(true);
        return;
      }
      if (isOrganizer || isPlayerParticipant()) {
        return;
      }
      const newExpectedToken = createTournamentAuthToken(tournamentId, newPassword);
      const isDeviceValid = isTournamentDeviceAuthorized(tournamentId, newExpectedToken);
      if (!isDeviceValid) {
        setIsAuthorized(false);
      }
    });
  }, [tournamentId, isOrganizer, isPlayerParticipant]);

  const [isMatchConfirmed, setIsMatchConfirmed] = useState<boolean>(() => {
    if (isOrganizer) return true;
    if (matchStatus === 'in_progress') return true;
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

    if (isOrganizer || matchStatus === 'in_progress') {
      rememberMatchConfirmedInSession(matchId);
      setIsMatchConfirmed(true);
      return;
    }

    setIsMatchConfirmed(isMatchConfirmedInSession(matchId));
  }, [matchId, matchStatus, isOrganizer]);

  const confirmAndEnter = useCallback(async () => {
    if (!matchId) return;

    if (matchStatus === 'calling' && onStartMatch) {
      setIsStarting(true);
      try {
        await onStartMatch();
        rememberMatchConfirmedInSession(matchId);
        setIsMatchConfirmed(true);
      } catch (err) {
        console.error('Failed to start match:', err);
      } finally {
        setIsStarting(false);
      }
    } else {
      rememberMatchConfirmedInSession(matchId);
      setIsMatchConfirmed(true);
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
