'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerRow } from '@/types/rows';
import type { RosterPlayer } from '@/features/roster-manager/model';
import type { Json } from '@/types/database';
import {
  generateOrderedPlayers,
  buildGroupDraft,
  type DraftGenerationMode,
  type GroupDraft,
} from '@/domain/tournament/seeding';
import { parseTournamentPhases, recommendGroupCount } from '@/domain/tournament/phases';
import { resolveCheckInStatus } from '@/domain/tournament/roster';
import { applyChange } from '@/domain/tournament/live-state';
import { subscribeToPlayers } from '@/lib/supabase/realtime';
import { confirmAllPlayersAction, updateTournamentSeedingAction } from '@/app/dashboard/tournaments/actions';

export interface TournamentDraftContextValue {
  tournamentId: string;
  tournamentStatus: string;
  isOpen: boolean;
  teamFormat?: 'singles' | 'doubles';
  players: RosterPlayer[];
  confirmedPlayers: RosterPlayer[];
  unconfirmedPlayers: RosterPlayer[];
  confirmedCount: number;
  unconfirmedCount: number;
  canStart: boolean;
  draftMode: DraftGenerationMode;
  setDraftMode: (mode: DraftGenerationMode) => void;
  orderedPlayers: PlayerRow[];
  setOrderedPlayers: React.Dispatch<React.SetStateAction<PlayerRow[]>>;
  customGroups: GroupDraft[];
  setCustomGroups: React.Dispatch<React.SetStateAction<GroupDraft[]>>;
  isConfirmingAll: boolean;
  handleConfirmAll: () => Promise<void>;
  isGroupStage: boolean;
  isSavingSeeding: boolean;
}

const TournamentDraftContext = createContext<TournamentDraftContextValue | null>(null);

export function TournamentDraftProvider({
  tournamentId,
  tournamentStatus,
  bracketType,
  phases: rawPhases,
  initialPlayers = [],
  teamFormat = 'singles',
  children,
}: {
  tournamentId: string;
  tournamentStatus: string;
  bracketType?: string;
  phases?: Json | null;
  initialPlayers?: RosterPlayer[];
  teamFormat?: 'singles' | 'doubles';
  children: React.ReactNode;
}) {
  const isDoubles = teamFormat === 'doubles';
  const [localPlayers, setLocalPlayers] = useState<RosterPlayer[]>(initialPlayers);
  const localPlayersRef = useRef(localPlayers);
  const [isConfirmingAll, setIsConfirmingAll] = useState(false);
  const [isSavingSeeding, setIsSavingSeeding] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const filterEligible = useCallback((playersList: RosterPlayer[]): RosterPlayer[] => {
    return playersList.filter((p: RosterPlayer) => !p.deleted_at && (!isDoubles || !p.is_unpaired));
  }, [isDoubles]);

  const eligiblePlayers = useMemo(
    () => filterEligible(localPlayers),
    [localPlayers, filterEligible]
  );

  const lastSavedIdsRef = useRef<string[]>(
    eligiblePlayers && eligiblePlayers.length > 0
      ? generateOrderedPlayers(eligiblePlayers as PlayerRow[], 'seeded').map((p) => p.id)
      : []
  );
  const [draftMode, setDraftMode] = useState<DraftGenerationMode>('seeded');
  const [orderedPlayers, setOrderedPlayers] = useState<PlayerRow[]>(() => {
    const initialEligible = (initialPlayers || []).filter((p) => !p.deleted_at && (!isDoubles || !p.is_unpaired));
    return initialEligible.length > 0
      ? generateOrderedPlayers(initialEligible as PlayerRow[], 'seeded')
      : [];
  });
  const [customGroups, setCustomGroups] = useState<GroupDraft[]>(() => {
    const initialEligible = (initialPlayers || []).filter((p) => !p.deleted_at && (!isDoubles || !p.is_unpaired));
    if (initialEligible.length === 0) return [];
    const parsed = parseTournamentPhases(rawPhases);
    const first = parsed[0];
    const isGroups =
      first?.format === 'groups' ||
      first?.format === 'round_robin' ||
      bracketType === 'groups' ||
      bracketType === 'round_robin';
    if (!isGroups) return [];
    const ordered = generateOrderedPlayers(initialEligible as PlayerRow[], 'seeded');
    const grpCount =
      first?.format === 'round_robin' || bracketType === 'round_robin'
        ? 1
        : first?.groupCount || recommendGroupCount(initialEligible.length);
    return buildGroupDraft(grpCount, ordered);
  });

  const orderedPlayersRef = useRef<PlayerRow[]>([]);
  const customGroupsRef = useRef<GroupDraft[]>([]);
  const prevDraftModeRef = useRef<DraftGenerationMode>(draftMode);

  useEffect(() => {
    orderedPlayersRef.current = orderedPlayers;
  }, [orderedPlayers]);

  useEffect(() => {
    customGroupsRef.current = customGroups;
  }, [customGroups]);

  const isOpen = tournamentStatus === 'open';

  useEffect(() => {
    if (initialPlayers) setLocalPlayers(initialPlayers);
  }, [initialPlayers]);

  useEffect(() => {
    localPlayersRef.current = localPlayers;
  }, [localPlayers]);

  // Realtime subscription for incoming players when status is open
  useEffect(() => {
    if (!isOpen) return;
    return subscribeToPlayers<RosterPlayer>(
      tournamentId,
      (id) => localPlayersRef.current.some((p) => p.id === id),
      (event) => {
        setLocalPlayers((prev) => applyChange(prev, event, () => 0));
      }
    );
  }, [tournamentId, isOpen]);

  const confirmedPlayers = useMemo(
    () => eligiblePlayers.filter((p) => resolveCheckInStatus(p) === 'confirmed'),
    [eligiblePlayers]
  );

  const unconfirmedPlayers = useMemo(
    () => eligiblePlayers.filter((p) => resolveCheckInStatus(p) === 'registered'),
    [eligiblePlayers]
  );

  const confirmedCount = confirmedPlayers.length;
  const unconfirmedCount = unconfirmedPlayers.length;
  const canStart = confirmedCount >= 2;

  const parsedPhases = parseTournamentPhases(rawPhases);
  const firstPhase = parsedPhases[0];
  const isGroupStage =
    firstPhase?.format === 'groups' ||
    firstPhase?.format === 'round_robin' ||
    bracketType === 'groups' ||
    bracketType === 'round_robin';

  // Reactively order ALL eligible players as they join/change
  useEffect(() => {
    const isModeChanged = prevDraftModeRef.current !== draftMode;
    prevDraftModeRef.current = draftMode;

    if (eligiblePlayers.length > 0) {
      const currentIds = orderedPlayersRef.current.map((p) => p.id);
      const newIds = eligiblePlayers.map((p) => p.id);
      const isSameSet =
        !isModeChanged &&
        currentIds.length === newIds.length &&
        currentIds.every((id) => newIds.includes(id));

      if (isSameSet && orderedPlayersRef.current.length > 0) {
        // Just update player metadata (e.g. check-in status) without resetting manual swaps
        const map = new Map(eligiblePlayers.map((p) => [p.id, p]));
        setOrderedPlayers((prev) =>
          prev.map((p) => (map.get(p.id) as PlayerRow) || p)
        );
        if (isGroupStage && customGroupsRef.current.length > 0) {
          setCustomGroups((prev) =>
            prev.map((grp) => ({
              ...grp,
              players: grp.players.map((p) => (map.get(p.id) as PlayerRow) || p),
            }))
          );
        }
      } else {
        const generated = generateOrderedPlayers(eligiblePlayers as PlayerRow[], draftMode);
        setOrderedPlayers(generated);
        if (isGroupStage) {
          const groupCount =
            firstPhase?.format === 'round_robin' || bracketType === 'round_robin'
              ? 1
              : firstPhase?.groupCount || recommendGroupCount(eligiblePlayers.length);
          setCustomGroups(buildGroupDraft(groupCount, generated));
        } else {
          setCustomGroups([]);
        }
      }
    } else {
      setOrderedPlayers([]);
      setCustomGroups([]);
    }
  }, [eligiblePlayers, draftMode, isGroupStage, firstPhase?.format, firstPhase?.groupCount, bracketType]);

  // Auto-save seeding when orderedPlayers array changes
  useEffect(() => {
    if (!isOpen || orderedPlayers.length === 0) return;

    const currentIds = orderedPlayers.map((p) => p.id);
    const lastSavedIds = lastSavedIdsRef.current;

    const hasChanged =
      currentIds.length !== lastSavedIds.length ||
      currentIds.some((id, idx) => id !== lastSavedIds[idx]);

    if (!hasChanged) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    setIsSavingSeeding(true);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const result = await updateTournamentSeedingAction(tournamentId, currentIds);
        if (result.success) {
          lastSavedIdsRef.current = currentIds;
        }
      } catch (err) {
        console.error('Failed to auto-save tournament seeding:', err);
      } finally {
        setIsSavingSeeding(false);
      }
    }, 300);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [tournamentId, isOpen, orderedPlayers]);

  // Mirror custom groups and draftMode to localStorage for fast hydration
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    try {
      const key = `dartify_draft_${tournamentId}`;
      const payload = {
        draftMode,
        customGroupIds: customGroups.map((g) => g.players.map((p) => p.id)),
      };
      localStorage.setItem(key, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [tournamentId, isOpen, draftMode, customGroups]);

  // Clear draft cache once tournament leaves open state
  useEffect(() => {
    if (isOpen || typeof window === 'undefined') return;
    try {
      localStorage.removeItem(`dartify_draft_${tournamentId}`);
    } catch {
      // ignore
    }
  }, [tournamentId, isOpen]);

  // Hydrate custom groups from localStorage on mount if available
  const hasHydratedStorageRef = useRef(false);
  useEffect(() => {
    if (!isOpen || hasHydratedStorageRef.current || typeof window === 'undefined') return;
    hasHydratedStorageRef.current = true;
    try {
      const key = `dartify_draft_${tournamentId}`;
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.draftMode && data.draftMode !== draftMode) {
        setDraftMode(data.draftMode);
      }
      if (isGroupStage && Array.isArray(data.customGroupIds) && data.customGroupIds.length > 0) {
        const playerMap = new Map(localPlayersRef.current.map((p) => [p.id, p]));
        const allStoredIds: string[] = data.customGroupIds.flat();
        const hasAllPlayers =
          allStoredIds.length === localPlayersRef.current.length &&
          allStoredIds.every((id: string) => playerMap.has(id));
        if (hasAllPlayers) {
          const restoredGroups: GroupDraft[] = data.customGroupIds.map((ids: string[], idx: number) => ({
            groupIndex: idx,
            groupLetter: String.fromCharCode(65 + idx),
            players: ids.map((id) => playerMap.get(id) as PlayerRow),
          }));
          setCustomGroups(restoredGroups);
        }
      }
    } catch {
      // ignore
    }
  }, [isOpen, tournamentId, isGroupStage, draftMode]);

  const handleConfirmAll = async () => {
    setIsConfirmingAll(true);
    try {
      await confirmAllPlayersAction(tournamentId);
      setLocalPlayers((prev) =>
        prev.map((p) => ({
          ...p,
          check_in_status: 'confirmed',
          checked_in: true,
        }))
      );
    } finally {
      setIsConfirmingAll(false);
    }
  };

  const value: TournamentDraftContextValue = {
    tournamentId,
    tournamentStatus,
    isOpen,
    teamFormat,
    players: localPlayers,
    confirmedPlayers,
    unconfirmedPlayers,
    confirmedCount,
    unconfirmedCount,
    canStart,
    draftMode,
    setDraftMode,
    orderedPlayers,
    setOrderedPlayers,
    customGroups,
    setCustomGroups,
    isConfirmingAll,
    handleConfirmAll,
    isGroupStage,
    isSavingSeeding,
  };

  return (
    <TournamentDraftContext.Provider value={value}>
      {children}
    </TournamentDraftContext.Provider>
  );
}

export function useTournamentDraftSafe(): TournamentDraftContextValue | null {
  return useContext(TournamentDraftContext);
}

export function useTournamentDraft(): TournamentDraftContextValue {
  const ctx = useContext(TournamentDraftContext);
  if (!ctx) {
    throw new Error('useTournamentDraft must be used within a TournamentDraftProvider');
  }
  return ctx;
}
