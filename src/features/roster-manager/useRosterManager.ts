'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addPlayerAction, bulkAddPlayersAction, removePlayerAction } from '@/app/dashboard/tournaments/actions';
import { applyChange } from '@/domain/tournament/live-state';
import { analyzeBulkNames, isNicknameTaken } from '@/domain/tournament/roster';
import { subscribeToPlayers } from '@/lib/supabase/realtime';
import type { Translator } from './model';
import type { RosterPlayer } from './model';

interface Options {
  tournamentId: string;
  players: RosterPlayer[];
  maxPlayers: number;
  isOpen: boolean;
  t: Translator;
}

/** Roster state for the organizer: live player list, single/bulk add, removal and search. */
export function useRosterManager({ tournamentId, players, maxPlayers, isOpen, t }: Options) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [localPlayers, setLocalPlayers] = useState(players);
  const localPlayersRef = useRef(localPlayers);
  const [searchQuery, setSearchQuery] = useState('');

  const [singleNickname, setSingleNickname] = useState('');
  const [isAddingSingle, setIsAddingSingle] = useState(false);
  const [singleError, setSingleError] = useState<string | null>(null);

  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkText, setBulkTextState] = useState('');
  const [isAddingBulk, setIsAddingBulk] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  const [removingId, setRemovingId] = useState<string | null>(null);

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
        // A constant comparator makes duplicate INSERTs a no-op while preserving order
        setLocalPlayers((prev) => applyChange(prev, event, () => 0));
        refreshRef.current();
      }
    );
  }, [tournamentId]);

  const nicknames = useMemo(() => localPlayers.map((p) => p.nickname), [localPlayers]);
  const remainingSlots = Math.max(0, maxPlayers - localPlayers.length);
  const isFull = localPlayers.length >= maxPlayers;
  const bulkAnalysis = useMemo(
    () => analyzeBulkNames(bulkText, nicknames, remainingSlots),
    [bulkText, nicknames, remainingSlots]
  );

  const query = searchQuery.toLowerCase().trim();
  const filteredPlayers = localPlayers.filter((p) => p.nickname.toLowerCase().includes(query));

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
      else refresh();
    } catch {
      setSingleError('Failed to remove player.');
    } finally {
      setRemovingId(null);
    }
  };

  return {
    players: localPlayers,
    filteredPlayers,
    remainingSlots,
    isFull,
    searchQuery,
    setSearchQuery,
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
  };
}
