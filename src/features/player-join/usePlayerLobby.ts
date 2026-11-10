'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { mergePlayerName, normalizeNickname, resolveProfileIdentity, type PlayerIdentity } from '@/domain/player/identity';
import { resolveTeamDisplayName } from '@/domain/match/doubles-rotation';
import { applyChange } from '@/domain/tournament/live-state';
import { fetchTournamentLiveDataClient, subscribeToLobby } from '@/lib/supabase/realtime';
import { joinTournamentBySlugAction, leaveTournamentAction, updatePlayerRegistrationAction } from '@/app/join/actions';
import { recordActiveTournamentSession, removeActiveTournamentSession } from '@/hooks/useActiveTournamentSession';
import { usePageRestorationSync } from '@/hooks/usePageRestorationSync';
import type { PlayerRow, TournamentRow } from '@/types/rows';

export interface StoredPlayer {
  id: string;
  nickname: string;
  seed_number: number | null;
  tournament_id: string;
  check_in_status?: string | null;
  fee_paid?: boolean | null;
  registration_data?: Record<string, string | number | boolean> | null;
  team_name?: string | null;
  team_player1_name?: string | null;
  team_player2_name?: string | null;
  is_unpaired?: boolean | null;
}

type JoinValidationError = 'tooShort' | 'tooLong' | 'full' | 'passwordRequired';

interface Options {
  tournament: TournamentRow;
  players: PlayerRow[];
  currentUser?: { id: string; nickname?: string | null; fullName?: string | null } | null;
  /** Translates validation error codes into display text. */
  translateError: (code: JoinValidationError) => string;
}

/** Owns the lobby session: the locally remembered player, join/leave, and live roster refresh. */
export function usePlayerLobby({
  tournament: initialTournament,
  players: initialPlayers,
  currentUser,
  translateError,
}: Options) {
  const [tournament, setTournament] = useState(initialTournament);
  const [players, setPlayers] = useState(initialPlayers);

  const [initialIdentity] = useState(() => resolveProfileIdentity(currentUser));
  const [firstName, setFirstName] = useState(initialIdentity.firstName);
  const [lastName, setLastName] = useState(initialIdentity.lastName);
  const [nicknameHandle, setNicknameHandle] = useState(initialIdentity.nickname);
  const nickname = mergePlayerName(firstName, lastName);
  const [password, setPassword] = useState('');
  const [registrationData, setRegistrationData] = useState<Record<string, string | number | boolean>>({});
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [storedPlayer, setStoredPlayer] = useState<StoredPlayer | null>(null);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [removedNotice, setRemovedNotice] = useState<string | null>(null);

  const isDoubles = tournament.team_format === 'doubles';
  const doublesRegMode = (tournament.doubles_registration_mode as 'pairs_only' | 'open_individuals') || 'pairs_only';
  const [isSoloFreeAgent, setIsSoloFreeAgent] = useState(doublesRegMode === 'open_individuals');
  const [teamName, setTeamName] = useState('');
  const [teamPlayer1Name, setTeamPlayer1Name] = useState(() => mergePlayerName(initialIdentity.firstName, initialIdentity.lastName));
  const [teamPlayer2Name, setTeamPlayer2Name] = useState('');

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

  const reconcileLobby = useCallback(async () => {
    try {
      const snapshot = await fetchTournamentLiveDataClient(tournament.id);
      if (snapshot.players) setPlayers(snapshot.players);
      if (snapshot.tournament) setTournament((prev) => ({ ...prev, ...snapshot.tournament }));
    } catch {
      // background network blip
    }
  }, [tournament.id]);

  usePageRestorationSync({
    onRestore: reconcileLobby,
  });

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
          team_name: matched.team_name ?? parsed.team_name,
          team_player1_name: matched.team_player1_name ?? parsed.team_player1_name,
          team_player2_name: matched.team_player2_name ?? parsed.team_player2_name,
          is_unpaired: matched.is_unpaired ?? parsed.is_unpaired,
        };
        setStoredPlayer(synced);
        if (tournament.status === 'completed' || tournament.status === 'trashed') {
          removeActiveTournamentSession(tournament.id);
        } else {
          recordActiveTournamentSession({
            tournamentId: tournament.id,
            tournamentSlug: tournament.public_slug,
            tournamentName: tournament.name,
            status: tournament.status,
            playerId: synced.id,
            playerNickname: synced.nickname,
          });
        }
      } else {
        // Player not in current players list. Guard against stale router cache / hydration gap:
        // Keep storedPlayer set and trigger fresh DB check before any destructive eviction.
        setStoredPlayer(parsed);
        fetchTournamentLiveDataClient(tournament.id)
          .then((snapshot) => {
            if (snapshot.players) {
              setPlayers(snapshot.players);
              const freshMatch = snapshot.players.find((p) => p.id === parsed.id);
              if (!freshMatch || freshMatch.deleted_at) {
                // Confirmed genuine removal by organizer or deletion
                localStorage.removeItem(storageKey);
                removeActiveTournamentSession(tournament.id);
                setStoredPlayer(null);
                if (!userInitiatedLeave.current) setRemovedNotice(parsed.nickname);
              }
            }
          })
          .catch(() => {
            // Network blip: preserve session in storage rather than evicting
          });
      }
    } catch {
      localStorage.removeItem(storageKey);
      removeActiveTournamentSession(tournament.id);
    }
  }, [players, storageKey, tournament.id, tournament.name, tournament.public_slug, tournament.status]);

  useEffect(() => {
    return subscribeToLobby(tournament.id, {
      onPlayerChange: (event) => setPlayers((prev) => applyChange(prev, event)),
      onTournamentUpdate: (row) => {
        setTournament((prev) => {
          const next = { ...prev, ...row };
          if (storedPlayerRef.current) {
            if (next.status === 'completed' || next.status === 'trashed') {
              removeActiveTournamentSession(next.id);
            } else {
              recordActiveTournamentSession({
                tournamentId: next.id,
                tournamentSlug: next.public_slug,
                tournamentName: next.name,
                status: next.status,
                playerId: storedPlayerRef.current.id,
                playerNickname: storedPlayerRef.current.nickname,
              });
            }
          }
          return next;
        });
      },
      onReconnected: async () => {
        await reconcileLobby();
      },
    });
  }, [tournament.id, reconcileLobby]);

  const isOpen = tournament.status === 'open';
  const isInProgress = tournament.status === 'in_progress';
  const isCompleted = tournament.status === 'completed';
  const activePlayers = players.filter((p) => !p.deleted_at);
  const completeTeams = isDoubles ? activePlayers.filter((p) => !p.is_unpaired) : activePlayers;
  const soloPlayers = isDoubles ? activePlayers.filter((p) => p.is_unpaired) : [];
  const totalPlayersCount = isDoubles
    ? completeTeams.length * 2 + soloPlayers.length
    : activePlayers.length;
  const maxCapacity = isDoubles ? tournament.max_players * 2 : tournament.max_players;
  const remainingSlots = Math.max(0, maxCapacity - totalPlayersCount);
  const isCapacityFull = totalPlayersCount >= maxCapacity;

  const changeIdentity = (field: 'firstName' | 'lastName' | 'nickname', value: string) => {
    if (field === 'firstName') setFirstName(value);
    else if (field === 'lastName') setLastName(value);
    else setNicknameHandle(value);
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
    const isSolo = isSoloFreeAgent || doublesRegMode === 'open_individuals';

    let joinNickname = nickname.trim();
    let p1 = '';
    let p2 = '';

    if (isDoubles) {
      if (isSolo) {
        p1 = nickname;
        if (!p1) return;
        if (p1.length < 2) return setJoinError(translateError('tooShort'));
        if (p1.length > 30) return setJoinError(translateError('tooLong'));
        joinNickname = p1;
      } else {
        p1 = teamPlayer1Name.trim();
        p2 = teamPlayer2Name.trim();
        if (!p1 || !p2) return;
        if (p1.length < 2 || p2.length < 2) return setJoinError(translateError('tooShort'));
        if (p1.length > 30 || p2.length > 30) return setJoinError(translateError('tooLong'));
        joinNickname = resolveTeamDisplayName(teamName, p1, p2);
      }
    } else {
      if (!joinNickname) return;
      if (joinNickname.length < 2) return setJoinError(translateError('tooShort'));
      if (joinNickname.length > 30) return setJoinError(translateError('tooLong'));
    }

    if (isCapacityFull || (isDoubles && !isSolo && remainingSlots < 2)) return setJoinError(translateError('full'));
    const requiresPassword = Boolean(tournament.password && tournament.require_password_for_registration);
    if (requiresPassword && !password.trim()) {
      return setJoinError(translateError('passwordRequired'));
    }

    setJoinError(null);
    setIsJoining(true);
    userInitiatedLeave.current = false;

    try {
      const extra = isDoubles
        ? isSolo
          ? { teamPlayer1Name: p1, isUnpaired: true }
          : { teamName: teamName.trim() || null, teamPlayer1Name: p1, teamPlayer2Name: p2, isUnpaired: false }
        : undefined;

      const res = await joinTournamentBySlugAction(
        tournament.public_slug,
        joinNickname,
        password.trim() || undefined,
        registrationData,
        extra,
        { firstName, lastName, nickname: normalizeNickname(nicknameHandle) }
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
        recordActiveTournamentSession({
          tournamentId: tournament.id,
          tournamentSlug: tournament.public_slug,
          tournamentName: tournament.name,
          status: tournament.status,
          playerId: res.player.id,
          playerNickname: res.player.nickname,
        });
        setStoredPlayer(res.player);
        setFirstName('');
        setLastName('');
        setNicknameHandle('');
        setTeamName('');
        setTeamPlayer1Name('');
        setTeamPlayer2Name('');
        setPassword('');
        setRegistrationData({});
        setPlayers((prev) => applyChange(prev, { type: 'INSERT', row: res.player as PlayerRow }));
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
      setPlayers((prev) => applyChange(prev, { type: 'DELETE', id: storedPlayer.id }));
    } catch {
      // Clean up locally regardless of the server outcome
    } finally {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(`dartify_player_id_${tournament.public_slug}`);
      removeActiveTournamentSession(tournament.id);
      setStoredPlayer(null);
      setShowLeaveDialog(false);
      setIsLeaving(false);
    }
  };

  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const updateRegistration = async (
    newNickname: string,
    newRegistrationData?: Record<string, string | number | boolean>,
    extra?: {
      teamName?: string;
      teamPlayer1Name?: string;
      teamPlayer2Name?: string;
    },
    identity?: PlayerIdentity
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
        newRegistrationData,
        extra,
        identity
      );
      if (res?.error) {
        setUpdateError(res.error);
        return { ok: false, error: res.error };
      } else if (res?.player) {
        const updated: StoredPlayer = {
          ...storedPlayer,
          nickname: res.player.nickname,
          registration_data: res.player.registration_data,
          team_name: res.player.team_name,
          team_player1_name: res.player.team_player1_name,
          team_player2_name: res.player.team_player2_name,
          is_unpaired: res.player.is_unpaired,
        };
        localStorage.setItem(storageKey, JSON.stringify(updated));
        setStoredPlayer(updated);
        setPlayers((prev) =>
          prev.map((p) =>
            p.id === updated.id
              ? {
                  ...p,
                  nickname: updated.nickname,
                  registration_data: updated.registration_data ?? p.registration_data,
                  team_name: updated.team_name,
                  team_player1_name: updated.team_player1_name,
                  team_player2_name: updated.team_player2_name,
                  is_unpaired: updated.is_unpaired ?? p.is_unpaired,
                }
              : p
          )
        );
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
    tournament,
    players,
    nickname,
    firstName,
    lastName,
    nicknameHandle,
    changeIdentity,
    password,
    changePassword,
    registrationData,
    changeRegistrationField,
    isDoubles,
    doublesRegMode,
    isSoloFreeAgent,
    setIsSoloFreeAgent,
    teamName,
    setTeamName,
    teamPlayer1Name,
    setTeamPlayer1Name,
    teamPlayer2Name,
    setTeamPlayer2Name,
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
    isCompleted,
    remainingSlots,
    isCapacityFull,
    totalPlayersCount,
    maxCapacity,
    completeTeamsCount: isDoubles ? completeTeams.length : activePlayers.length,
    unpairedSoloCount: isDoubles ? soloPlayers.length : 0,
    join,
    leave,
    isUpdating,
    updateError,
    updateRegistration,
    refetch: reconcileLobby,
  };
}
