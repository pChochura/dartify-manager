'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  addPlayerAction,
  bulkAddPlayersAction,
  removePlayerAction,
  updatePlayerCheckInAction,
  updatePlayerFeePaidAction,
  confirmAllPlayersAction,
  updatePlayerDetailsAction,
} from '@/app/dashboard/tournaments/actions';
import { applyChange } from '@/domain/tournament/live-state';
import {
  analyzeBulkNames,
  isNicknameTaken,
  computeRosterStats,
  filterRosterPlayers,
  resolveCheckInStatus,
  type RosterFilterOption,
} from '@/domain/tournament/roster';
import { subscribeToPlayers } from '@/lib/supabase/realtime';
import type { Translator, RosterPlayer } from './model';

interface Options {
  tournamentId: string;
  players: RosterPlayer[];
  maxPlayers: number;
  isOpen: boolean;
  t: Translator;
}

/** Roster state for the organizer: live player list, check-in, fee tracking, single/bulk add, removal and search. */
export function useRosterManager({ tournamentId, players, maxPlayers, isOpen, t }: Options) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [localPlayers, setLocalPlayers] = useState<RosterPlayer[]>(players);
  const localPlayersRef = useRef(localPlayers);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RosterFilterOption>('all');

  const [singleNickname, setSingleNickname] = useState('');
  const [isAddingSingle, setIsAddingSingle] = useState(false);
  const [singleError, setSingleError] = useState<string | null>(null);

  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkText, setBulkTextState] = useState('');
  const [isAddingBulk, setIsAddingBulk] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  const [removingId, setRemovingId] = useState<string | null>(null);
  const [updatingCheckInId, setUpdatingCheckInId] = useState<string | null>(null);
  const [updatingFeeId, setUpdatingFeeId] = useState<string | null>(null);
  const [isConfirmingAll, setIsConfirmingAll] = useState(false);

  const [editingPlayer, setEditingPlayer] = useState<RosterPlayer | null>(null);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  useEffect(() => setLocalPlayers(players), [players]);
  useEffect(() => {
    localPlayersRef.current = localPlayers;
  }, [localPlayers]);

  const refresh = () => startTransition(() => router.refresh());
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });

  useEffect(() => {
    return subscribeToPlayers<RosterPlayer>(
      tournamentId,
      (id) => localPlayersRef.current.some((p) => p.id === id),
      (event) => {
        setLocalPlayers((prev) => applyChange(prev, event, () => 0));
        refreshRef.current();
      }
    );
  }, [tournamentId]);

  const nicknames = useMemo(() => localPlayers.map((p) => p.nickname), [localPlayers]);
  const rosterStats = useMemo(() => computeRosterStats(localPlayers, maxPlayers), [localPlayers, maxPlayers]);
  const remainingSlots = rosterStats.remainingSlots;
  const isFull = rosterStats.isFull;

  const bulkAnalysis = useMemo(
    () => analyzeBulkNames(bulkText, nicknames, remainingSlots),
    [bulkText, nicknames, remainingSlots]
  );

  const filteredPlayers = useMemo(
    () => filterRosterPlayers(localPlayers, statusFilter, searchQuery),
    [localPlayers, statusFilter, searchQuery]
  );

  const changeSingleNickname = (value: string) => {
    setSingleNickname(value);
    if (singleError) setSingleError(null);
  };

  const setBulkText = (value: string) => {
    setBulkTextState(value);
    setBulkError(null);
  };

  const addSingle = async () => {
    const trimmed = singleNickname.trim();
    if (!trimmed) return;
    if (trimmed.length < 2) return setSingleError(t('playersManagement.nicknameTooShort'));
    if (isFull) return setSingleError(t('playersManagement.capacityReached', { max: maxPlayers }));
    if (isNicknameTaken(trimmed, nicknames)) {
      return setSingleError(t('playersManagement.nicknameTaken', { name: trimmed }));
    }

    setSingleError(null);
    setIsAddingSingle(true);
    try {
      const result = await addPlayerAction(tournamentId, trimmed);
      if (result.error) {
        setSingleError(result.error);
      } else {
        setSingleNickname('');
        refresh();
      }
    } catch {
      setSingleError('Failed to add player. Please try again.');
    } finally {
      setIsAddingSingle(false);
    }
  };

  const addBulk = async () => {
    const { uniqueNames, exceedsCapacity, conflictsWithExisting } = bulkAnalysis;
    if (uniqueNames.length === 0) return;
    if (exceedsCapacity) return setBulkError(t('playersManagement.capacityReached', { max: maxPlayers }));
    if (conflictsWithExisting.length > 0) {
      return setBulkError(t('playersManagement.nicknameTaken', { name: conflictsWithExisting.join(', ') }));
    }

    setBulkError(null);
    setIsAddingBulk(true);
    try {
      const result = await bulkAddPlayersAction(tournamentId, bulkText);
      if (result.error) {
        setBulkError(result.error);
      } else {
        setBulkTextState('');
        setIsBulkOpen(false);
        refresh();
      }
    } catch {
      setBulkError('Failed to bulk add players. Please try again.');
    } finally {
      setIsAddingBulk(false);
    }
  };

  const removePlayer = async (playerId: string) => {
    if (!isOpen || removingId) return;
    setRemovingId(playerId);
    try {
      const result = await removePlayerAction(tournamentId, playerId);
      if (result.error) setSingleError(result.error);
      else {
        setLocalPlayers((prev) => prev.filter((p) => p.id !== playerId));
        refresh();
      }
    } catch {
      setSingleError('Failed to remove player.');
    } finally {
      setRemovingId(null);
    }
  };

  const toggleCheckIn = async (playerId: string) => {
    if (updatingCheckInId) return;
    const player = localPlayers.find((p) => p.id === playerId);
    if (!player) return;

    const currentStatus = resolveCheckInStatus(player);
    const nextStatus = currentStatus === 'confirmed' ? 'registered' : 'confirmed';

    // Optimistic update
    setLocalPlayers((prev) =>
      prev.map((p) =>
        p.id === playerId
          ? {
              ...p,
              check_in_status: nextStatus,
              checked_in: nextStatus === 'confirmed',
              checked_in_at: nextStatus === 'confirmed' ? new Date().toISOString() : null,
            }
          : p
      )
    );

    setUpdatingCheckInId(playerId);
    try {
      const result = await updatePlayerCheckInAction(tournamentId, playerId, nextStatus);
      if (result.error) {
        setSingleError(result.error);
        // revert
        setLocalPlayers((prev) =>
          prev.map((p) => (p.id === playerId ? { ...p, check_in_status: currentStatus } : p))
        );
      } else {
        refresh();
      }
    } catch {
      setSingleError('Failed to update check-in status.');
    } finally {
      setUpdatingCheckInId(null);
    }
  };

  const toggleFee = async (playerId: string) => {
    if (updatingFeeId) return;
    const player = localPlayers.find((p) => p.id === playerId);
    if (!player) return;

    const nextFeePaid = !player.fee_paid;

    // Optimistic update
    setLocalPlayers((prev) =>
      prev.map((p) => (p.id === playerId ? { ...p, fee_paid: nextFeePaid } : p))
    );

    setUpdatingFeeId(playerId);
    try {
      const result = await updatePlayerFeePaidAction(tournamentId, playerId, nextFeePaid);
      if (result.error) {
        setSingleError(result.error);
        // revert
        setLocalPlayers((prev) =>
          prev.map((p) => (p.id === playerId ? { ...p, fee_paid: player.fee_paid } : p))
        );
      } else {
        refresh();
      }
    } catch {
      setSingleError('Failed to update fee status.');
    } finally {
      setUpdatingFeeId(null);
    }
  };

  const markAbsent = async (playerId: string) => {
    if (updatingCheckInId) return;
    const player = localPlayers.find((p) => p.id === playerId);
    if (!player) return;

    // Optimistic update
    setLocalPlayers((prev) =>
      prev.map((p) =>
        p.id === playerId
          ? { ...p, check_in_status: 'absent', checked_in: false, checked_in_at: null }
          : p
      )
    );

    setUpdatingCheckInId(playerId);
    try {
      const result = await updatePlayerCheckInAction(tournamentId, playerId, 'absent');
      if (result.error) {
        setSingleError(result.error);
        refresh();
      } else {
        refresh();
      }
    } catch {
      setSingleError('Failed to mark player absent.');
    } finally {
      setUpdatingCheckInId(null);
    }
  };

  const confirmAll = async () => {
    if (isConfirmingAll) return;
    setIsConfirmingAll(true);

    // Optimistic update
    setLocalPlayers((prev) =>
      prev.map((p) =>
        p.check_in_status !== 'absent'
          ? { ...p, check_in_status: 'confirmed', checked_in: true }
          : p
      )
    );

    try {
      const result = await confirmAllPlayersAction(tournamentId);
      if (result.error) {
        setSingleError(result.error);
      }
      refresh();
    } catch {
      setSingleError('Failed to confirm all players.');
    } finally {
      setIsConfirmingAll(false);
    }
  };

  const updatePlayerDetails = async (
    playerId: string,
    data: {
      nickname?: string;
      registrationData?: Record<string, string | number | boolean>;
      feePaid?: boolean;
      checkInStatus?: string;
      seedNumber?: number | null;
    }
  ) => {
    setIsSavingDetails(true);
    setDetailsError(null);
    try {
      const result = await updatePlayerDetailsAction(tournamentId, playerId, data);
      if (result.error) {
        setDetailsError(result.error);
        return false;
      }

      setLocalPlayers((prev) =>
        prev.map((p) => {
          if (p.id !== playerId) return p;
          return {
            ...p,
            nickname: data.nickname ?? p.nickname,
            registration_data: data.registrationData ?? p.registration_data,
            fee_paid: data.feePaid !== undefined ? data.feePaid : p.fee_paid,
            check_in_status: data.checkInStatus ?? p.check_in_status,
            checked_in: data.checkInStatus ? data.checkInStatus === 'confirmed' : p.checked_in,
            seed_number: data.seedNumber !== undefined ? data.seedNumber : p.seed_number,
          };
        })
      );

      setEditingPlayer(null);
      refresh();
      return true;
    } catch {
      setDetailsError('Failed to update player details.');
      return false;
    } finally {
      setIsSavingDetails(false);
    }
  };

  return {
    players: localPlayers,
    filteredPlayers,
    rosterStats,
    remainingSlots,
    isFull,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    singleNickname,
    changeSingleNickname,
    isAddingSingle,
    singleError,
    addSingle,
    isBulkOpen,
    setIsBulkOpen,
    bulkText,
    setBulkText,
    bulkAnalysis,
    bulkError,
    isAddingBulk,
    addBulk,
    removingId,
    removePlayer,
    toggleCheckIn,
    updatingCheckInId,
    toggleFee,
    updatingFeeId,
    markAbsent,
    confirmAll,
    isConfirmingAll,
    editingPlayer,
    setEditingPlayer,
    updatePlayerDetails,
    isSavingDetails,
    detailsError,
  };
}
