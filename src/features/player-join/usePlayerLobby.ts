'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { subscribeToLobby } from '@/lib/supabase/realtime';
import { joinTournamentBySlugAction, leaveTournamentAction, updatePlayerRegistrationAction } from '@/app/join/actions';
import type { PlayerRow, TournamentRow } from '@/types/rows';

export interface StoredPlayer {
  id: string;
  nickname: string;
  seed_number: number | null;
  tournament_id: string;
  check_in_status?: string | null;
  fee_paid?: boolean | null;
  registration_data?: Record<string, string | number | boolean> | null;
}

type JoinValidationError = 'tooShort' | 'tooLong' | 'full' | 'passwordRequired';

const POLL_INTERVAL_MS = 12000;

interface Options {
  tournament: TournamentRow;
  players: PlayerRow[];
  initialNickname?: string | null;
  currentUser?: { id: string; nickname?: string | null } | null;
  /** Translates validation error codes into display text. */
  translateError: (code: JoinValidationError) => string;
}

/** Owns the lobby session: the locally remembered player, join/leave, and live roster refresh. */
export function usePlayerLobby({ tournament, players, initialNickname, currentUser, translateError }: Options) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [nickname, setNickname] = useState(initialNickname || '');
  const [password, setPassword] = useState('');
  const [registrationData, setRegistrationData] = useState<Record<string, string | number | boolean>>({});
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [storedPlayer, setStoredPlayer] = useState<StoredPlayer | null>(null);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [removedNotice, setRemovedNotice] = useState<string | null>(null);

  const storageKey = `dartify_player_${tournament.id}`;
  const userInitiatedLeave = useRef(false);
  const storedPlayerRef = useRef<StoredPlayer | null>(storedPlayer);

  useEffect(() => {
    storedPlayerRef.current = storedPlayer;
  }, [storedPlayer]);

  // If user is already logged in, remove any guest claim token for this tournament from localStorage
  useEffect(() => {
    if (currentUser) {
      try {
        localStorage.removeItem(`dartify_player_id_${tournament.public_slug}`);
      } catch {
        // ignore
      }
    }
  }, [currentUser, tournament.public_slug]);

  const refresh = useCallback(() => {
    startTransition(() => {
      router.refresh();
    });
  }, [router]);

  // Restore the remembered player and detect removal or status updates by organizer
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed: StoredPlayer = JSON.parse(raw);
      const matched = players.find((p) => p.id === parsed.id);
      if (matched) {
        const synced: StoredPlayer = {
          ...parsed,
          check_in_status: matched.check_in_status,
          fee_paid: matched.fee_paid,
          registration_data:
            (matched.registration_data as Record<string, string | number | boolean>) ||
            parsed.registration_data,
        };
        setStoredPlayer(synced);
      } else {
        localStorage.removeItem(storageKey);
        setStoredPlayer(null);
        if (!userInitiatedLeave.current) setRemovedNotice(parsed.nickname);
      }
    } catch {
      localStorage.removeItem(storageKey);
    }
  }, [players, storageKey]);

  useEffect(() => {
    const unsubscribe = subscribeToLobby(
      tournament.id,
      (playerId) => storedPlayerRef.current?.id === playerId,
      {
        onPlayersChange: ({ removedPlayerId, removedNickname }) => {
          const me = storedPlayerRef.current;
          if (removedPlayerId && !userInitiatedLeave.current && me && me.id === removedPlayerId) {
            localStorage.removeItem(storageKey);
            setStoredPlayer(null);
            setRemovedNotice(me.nickname || removedNickname || 'Player');
          }
          refresh();
        },
        onTournamentUpdate: refresh,
      }
    );

    // Fallback polling in case WebSockets drop
    const poll = setInterval(refresh, POLL_INTERVAL_MS);
    return () => {
      unsubscribe();
      clearInterval(poll);
    };
  }, [tournament.id, storageKey, refresh]);

  const isOpen = tournament.status === 'open';
  const isInProgress = tournament.status === 'in_progress';
  const remainingSlots = Math.max(0, tournament.max_players - players.length);
  const isCapacityFull = players.length >= tournament.max_players;

  const changeNickname = (value: string) => {
    setNickname(value);
    if (joinError) setJoinError(null);
  };

  const changePassword = (value: string) => {
    setPassword(value);
    if (joinError) setJoinError(null);
  };

  const changeRegistrationField = (fieldId: string, value: string | number | boolean) => {
    setRegistrationData((prev) => ({ ...prev, [fieldId]: value }));
    if (joinError) setJoinError(null);
  };

  const join = async () => {
    const trimmed = nickname.trim();
    if (!trimmed) return;
    if (trimmed.length < 2) return setJoinError(translateError('tooShort'));
    if (trimmed.length > 30) return setJoinError(translateError('tooLong'));
    if (isCapacityFull) return setJoinError(translateError('full'));
    const requiresPassword = Boolean(tournament.password && tournament.require_password_for_registration);
    if (requiresPassword && !password.trim()) {
      return setJoinError(translateError('passwordRequired'));
    }

    setJoinError(null);
    setIsJoining(true);
    userInitiatedLeave.current = false;

    try {
      const res = await joinTournamentBySlugAction(
        tournament.public_slug,
        trimmed,
        password.trim() || undefined,
        registrationData
      );
      if (res?.error) {
        setJoinError(res.error);
      } else if (res?.player) {
        localStorage.setItem(storageKey, JSON.stringify(res.player));
        if (currentUser || res.player.user_id) {
          localStorage.removeItem(`dartify_player_id_${tournament.public_slug}`);
        } else {
          localStorage.setItem(`dartify_player_id_${tournament.public_slug}`, res.player.id);
        }
        setStoredPlayer(res.player);
        setNickname('');
        setPassword('');
        setRegistrationData({});
        refresh();
      }
    } catch {
      setJoinError('Failed to join tournament. Please try again.');
    } finally {
      setIsJoining(false);
    }
  };

  const leave = async () => {
    if (!storedPlayer) return;
    userInitiatedLeave.current = true;
    setIsLeaving(true);
    try {
      await leaveTournamentAction(tournament.public_slug, storedPlayer.id);
      refresh();
    } catch {
      // Clean up locally regardless of the server outcome
    } finally {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(`dartify_player_id_${tournament.public_slug}`);
      setStoredPlayer(null);
      setShowLeaveDialog(false);
      setIsLeaving(false);
    }
  };

  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const updateRegistration = async (
    newNickname: string,
    newRegistrationData?: Record<string, string | number | boolean>
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!storedPlayer) return { ok: false, error: 'No player registered.' };
    const trimmed = newNickname.trim();
    if (trimmed.length < 2) return { ok: false, error: translateError('tooShort') };
    if (trimmed.length > 30) return { ok: false, error: translateError('tooLong') };

    setIsUpdating(true);
    setUpdateError(null);

    try {
      const res = await updatePlayerRegistrationAction(
        tournament.public_slug,
        storedPlayer.id,
        trimmed,
        newRegistrationData
      );
      if (res?.error) {
        setUpdateError(res.error);
        return { ok: false, error: res.error };
      } else if (res?.player) {
        const updated: StoredPlayer = {
          ...storedPlayer,
          nickname: res.player.nickname,
          registration_data: res.player.registration_data,
        };
        localStorage.setItem(storageKey, JSON.stringify(updated));
        setStoredPlayer(updated);
        refresh();
        return { ok: true };
      }
      return { ok: false, error: 'Failed to update.' };
    } catch {
      const msg = 'Failed to update player registration.';
      setUpdateError(msg);
      return { ok: false, error: msg };
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    nickname,
    changeNickname,
    password,
    changePassword,
    registrationData,
    changeRegistrationField,
    requiresPassword: Boolean(tournament.password && tournament.require_password_for_registration),
    isJoining,
    joinError,
    storedPlayer,
    showLeaveDialog,
    setShowLeaveDialog,
    isLeaving,
    removedNotice,
    dismissRemovedNotice: () => setRemovedNotice(null),
    isOpen,
    isInProgress,
    remainingSlots,
    isCapacityFull,
    join,
    leave,
    isUpdating,
    updateError,
    updateRegistration,
  };
}
