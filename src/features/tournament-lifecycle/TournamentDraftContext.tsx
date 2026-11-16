'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerRow } from '@/types/rows';
import type { RosterPlayer } from '@/features/roster-manager/model';
import type { Json } from '@/types/database';
import {
  generateOrderedPlayers,
  generateFreshOrderedPlayers,
  stableAppendOrderedPlayers,
  parseDraftGenerationMode,
  buildGroupDraft,
  type DraftGenerationMode,
  type GroupDraft,
} from '@/domain/tournament/seeding';
import { parseTournamentPhases, recommendGroupCount } from '@/domain/tournament/phases';
import { resolveCheckInStatus } from '@/domain/tournament/roster';
import { applyChange } from '@/domain/tournament/live-state';
import { subscribeToPlayers, fetchTournamentPlayersClient } from '@/lib/supabase/realtime';
import { usePageRestorationSync } from '@/hooks/usePageRestorationSync';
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
  initialDraftMode,
  children,
}: {
  tournamentId: string;
  tournamentStatus: string;
  bracketType?: string;
  phases?: Json | null;
  initialPlayers?: RosterPlayer[];
  teamFormat?: 'singles' | 'doubles';
  initialDraftMode?: DraftGenerationMode;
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

  const [draftMode, setDraftMode] = useState<DraftGenerationMode>(initialDraftMode || 'random');
  const [orderedPlayers, setOrderedPlayers] = useState<PlayerRow[]>(() => {
    const initialEligible = (initialPlayers || []).filter((p) => !p.deleted_at && (!isDoubles || !p.is_unpaired));
    return initialEligible.length > 0
      ? generateOrderedPlayers(initialEligible as PlayerRow[], initialDraftMode || 'random')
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
    const ordered = generateOrderedPlayers(initialEligible as PlayerRow[], initialDraftMode || 'random');
    const grpCount =
      first?.format === 'round_robin' || bracketType === 'round_robin'
        ? 1
        : first?.groupCount || recommendGroupCount(initialEligible.length);
    return buildGroupDraft(grpCount, ordered);
  });

  const lastSavedIdsRef = useRef<string[]>(orderedPlayers.map((p) => p.id));
  const orderedPlayersRef = useRef<PlayerRow[]>(orderedPlayers);
  const customGroupsRef = useRef<GroupDraft[]>(customGroups);
  const prevDraftModeRef = useRef<DraftGenerationMode>(draftMode);

  useEffect(() => {
    orderedPlayersRef.current = orderedPlayers;
  }, [orderedPlayers]);

  useEffect(() => {
    customGroupsRef.current = customGroups;
  }, [customGroups]);

  const isOpen = tournamentStatus === 'open';

  const reconcileDraftPlayers = useCallback(async () => {
    try {
      const fresh = await fetchTournamentPlayersClient<RosterPlayer>(tournamentId);
      if (fresh) {
        setLocalPlayers(fresh);
      }
    } catch {
      // ignore
    }
  }, [tournamentId]);

  usePageRestorationSync({
    onRestore: reconcileDraftPlayers,
  });

  useEffect(() => {
    if (initialPlayers && initialPlayers.length > 0) setLocalPlayers(initialPlayers);
  }, [initialPlayers]);

  useEffect(() => {
    localPlayersRef.current = localPlayers;
  }, [localPlayers]);

  // Auto-populate orderedPlayers and customGroups if they were initialized empty but eligible players are now present
  useEffect(() => {
    if (eligiblePlayers.length > 0 && orderedPlayersRef.current.length === 0) {
      const generated = generateOrderedPlayers(eligiblePlayers as PlayerRow[], draftMode);
      setOrderedPlayers(generated);

      const parsed = parseTournamentPhases(rawPhases);
      const first = parsed[0];
      const isGroups =
        first?.format === 'groups' ||
        first?.format === 'round_robin' ||
        bracketType === 'groups' ||
        bracketType === 'round_robin';
      if (isGroups) {
        const grpCount =
          first?.format === 'round_robin' || bracketType === 'round_robin'
            ? 1
            : first?.groupCount || recommendGroupCount(eligiblePlayers.length);
        setCustomGroups(buildGroupDraft(grpCount, generated));
      }
    }
  }, [eligiblePlayers, draftMode, rawPhases, bracketType]);

  // Realtime subscription for incoming players when status is open
  useEffect(() => {
    if (!isOpen) return;
    return subscribeToPlayers<RosterPlayer>(
      tournamentId,
      (id) => localPlayersRef.current.some((p) => p.id === id),
      (event) => {
        setLocalPlayers((prev) => applyChange(prev, event, () => 0));
      },
      () => {
        void reconcileDraftPlayers();
      }
    );
  }, [tournamentId, isOpen, reconcileDraftPlayers]);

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

  const saveSeedingToDatabase = useCallback(
    async (ids: string[]) => {
      if (!isOpen || ids.length === 0) return;
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      setIsSavingSeeding(true);
      try {
        const result = await updateTournamentSeedingAction(tournamentId, ids);
        if (result.success) {
          lastSavedIdsRef.current = ids;
        }
      } catch (err) {
        console.error('Failed to save tournament seeding:', err);
      } finally {
        setIsSavingSeeding(false);
      }
    },
    [tournamentId, isOpen]
  );

  const handleSetDraftMode = useCallback(
    (mode: DraftGenerationMode) => {
      setDraftMode(mode);
      prevDraftModeRef.current = mode;

      if (typeof window !== 'undefined') {
        try {
          document.cookie = `dartify_draft_mode_${tournamentId}=${mode}; path=/; max-age=31536000; SameSite=Lax`;
        } catch {
          // ignore
        }
      }

      if (eligiblePlayers.length > 0) {
        const currentIds = orderedPlayersRef.current.map((p) => p.id);
        const generated = generateFreshOrderedPlayers(
          eligiblePlayers as PlayerRow[],
          mode,
          currentIds
        );

        setOrderedPlayers(generated);
        orderedPlayersRef.current = generated;

        let groups: GroupDraft[] = [];
        if (isGroupStage) {
          const groupCount =
            firstPhase?.format === 'round_robin' || bracketType === 'round_robin'
              ? 1
              : firstPhase?.groupCount || recommendGroupCount(eligiblePlayers.length);
          groups = buildGroupDraft(groupCount, generated);
          setCustomGroups(groups);
          customGroupsRef.current = groups;
        } else {
          setCustomGroups([]);
          customGroupsRef.current = [];
        }

        const newIds = generated.map((p) => p.id);
        saveSeedingToDatabase(newIds);

        if (typeof window !== 'undefined') {
          try {
            const key = `dartify_draft_${tournamentId}`;
            const payload = {
              draftMode: mode,
              customGroupIds: groups.map((g) => g.players.map((p) => p.id)),
              orderedPlayerIds: newIds,
            };
            localStorage.setItem(key, JSON.stringify(payload));
          } catch {
            // ignore
          }
        }
      }
    },
    [tournamentId, eligiblePlayers, isGroupStage, firstPhase?.format, firstPhase?.groupCount, bracketType, saveSeedingToDatabase]
  );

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
      } else if (!isModeChanged && orderedPlayersRef.current.length > 0) {
        // Stable incremental update: preserve already seated players in their exact positions and groups
        const generated = stableAppendOrderedPlayers(
          orderedPlayersRef.current,
          eligiblePlayers as PlayerRow[],
          draftMode
        );
        setOrderedPlayers(generated);
        orderedPlayersRef.current = generated;
        if (isGroupStage) {
          const groupCount =
            firstPhase?.format === 'round_robin' || bracketType === 'round_robin'
              ? 1
              : firstPhase?.groupCount || recommendGroupCount(eligiblePlayers.length);
          const groups = buildGroupDraft(groupCount, generated);
          setCustomGroups(groups);
          customGroupsRef.current = groups;
        } else {
          setCustomGroups([]);
          customGroupsRef.current = [];
        }
      } else {
        const generated = generateOrderedPlayers(eligiblePlayers as PlayerRow[], draftMode);
        setOrderedPlayers(generated);
        orderedPlayersRef.current = generated;
        if (isGroupStage) {
          const groupCount =
            firstPhase?.format === 'round_robin' || bracketType === 'round_robin'
              ? 1
              : firstPhase?.groupCount || recommendGroupCount(eligiblePlayers.length);
          const groups = buildGroupDraft(groupCount, generated);
          setCustomGroups(groups);
          customGroupsRef.current = groups;
        } else {
          setCustomGroups([]);
          customGroupsRef.current = [];
        }
      }
    } else {
      setOrderedPlayers([]);
      orderedPlayersRef.current = [];
      setCustomGroups([]);
      customGroupsRef.current = [];
    }
  }, [eligiblePlayers, draftMode, isGroupStage, firstPhase?.format, firstPhase?.groupCount, bracketType]);

  // Auto-save seeding when orderedPlayers array changes via manual drag/swap
  useEffect(() => {
    if (!isOpen || orderedPlayers.length === 0) return;

    // Filter out temporary optimistic IDs before persisting seeding to database
    const validIds = orderedPlayers.map((p) => p.id).filter((id) => !id.startsWith('temp-'));
    if (validIds.length === 0) return;

    const lastSavedIds = lastSavedIdsRef.current;

    const hasChanged =
      validIds.length !== lastSavedIds.length ||
      validIds.some((id, idx) => id !== lastSavedIds[idx]);

    if (!hasChanged) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    setIsSavingSeeding(true);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const result = await updateTournamentSeedingAction(tournamentId, validIds);
        if (result.success) {
          lastSavedIdsRef.current = validIds;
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

  // Mirror custom groups, ordered players, and draftMode to localStorage for fast hydration
  useEffect(() => {
    if (!isOpen || !hasHydratedStorageRef.current || typeof window === 'undefined') return;
    try {
      const key = `dartify_draft_${tournamentId}`;
      const payload = {
        draftMode,
        customGroupIds: customGroups.map((g) => g.players.map((p) => p.id)),
        orderedPlayerIds: orderedPlayers.map((p) => p.id),
      };
      localStorage.setItem(key, JSON.stringify(payload));
      document.cookie = `dartify_draft_mode_${tournamentId}=${draftMode}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // ignore
    }
  }, [tournamentId, isOpen, draftMode, customGroups, orderedPlayers]);

  // Clear draft cache once tournament leaves open state
  useEffect(() => {
    if (isOpen || typeof window === 'undefined') return;
    try {
      localStorage.removeItem(`dartify_draft_${tournamentId}`);
      document.cookie = `dartify_draft_mode_${tournamentId}=; path=/; max-age=0; SameSite=Lax`;
    } catch {
      // ignore
    }
  }, [tournamentId, isOpen]);

  // Hydrate custom groups, ordered players, and draftMode from localStorage on mount if available
  const hasHydratedStorageRef = useRef(false);
  useEffect(() => {
    if (!isOpen || hasHydratedStorageRef.current || typeof window === 'undefined') return;
    hasHydratedStorageRef.current = true;
    try {
      const key = `dartify_draft_${tournamentId}`;
      const raw = localStorage.getItem(key);
      if (!raw) {
        const payload = {
          draftMode,
          customGroupIds: customGroups.map((g) => g.players.map((p) => p.id)),
          orderedPlayerIds: orderedPlayers.map((p) => p.id),
        };
        localStorage.setItem(key, JSON.stringify(payload));
        return;
      }
      const data = JSON.parse(raw);
      const parsedMode = parseDraftGenerationMode(data.draftMode);
      if (parsedMode && parsedMode !== draftMode) {
        prevDraftModeRef.current = parsedMode;
        setDraftMode(parsedMode);
      }

      const playerMap = new Map(localPlayersRef.current.map((p) => [p.id, p]));
      const currentEligibleIds = localPlayersRef.current
        .filter((p) => !p.deleted_at && (!isDoubles || !p.is_unpaired))
        .map((p) => p.id);

      if (Array.isArray(data.orderedPlayerIds) && data.orderedPlayerIds.length > 0) {
        const storedIds: string[] = data.orderedPlayerIds;
        const hasAllPlayers =
          storedIds.length === currentEligibleIds.length &&
          storedIds.every((id: string) => playerMap.has(id));
        if (hasAllPlayers) {
          const restored = storedIds.map((id) => playerMap.get(id) as PlayerRow);
          setOrderedPlayers(restored);
          orderedPlayersRef.current = restored;
        }
      }

      if (isGroupStage && Array.isArray(data.customGroupIds) && data.customGroupIds.length > 0) {
        const allStoredIds: string[] = data.customGroupIds.flat();
        const hasAllPlayers =
          allStoredIds.length === currentEligibleIds.length &&
          allStoredIds.every((id: string) => playerMap.has(id));
        if (hasAllPlayers) {
          const restoredGroups: GroupDraft[] = data.customGroupIds.map((ids: string[], idx: number) => ({
            groupIndex: idx,
            groupLetter: String.fromCharCode(65 + idx),
            players: ids.map((id) => playerMap.get(id) as PlayerRow),
          }));
          setCustomGroups(restoredGroups);
          customGroupsRef.current = restoredGroups;
        }
      }
    } catch {
      // ignore
    }
  }, [isOpen, tournamentId, isGroupStage, draftMode, isDoubles, customGroups, orderedPlayers]);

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
    setDraftMode: handleSetDraftMode,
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
