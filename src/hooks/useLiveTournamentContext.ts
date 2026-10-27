'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { applyChange } from '@/domain/tournament/live-state';
import { fetchTournamentLiveDataClient, subscribeToTournament } from '@/lib/supabase/realtime';
import type { MatchRow, PlayerRow } from '@/types/rows';

/**
 * Keeps the tournament's matches and players (used for group standings and group
 * labels on station screens) live, instead of relying on a one-time server snapshot.
 * Resyncs after reconnects, tab wake-ups and network recovery.
 */
export function useLiveTournamentContext(
  tournamentId: string,
  initialMatches: MatchRow[] | undefined,
  initialPlayers: PlayerRow[] | undefined
) {
  const [matches, setMatches] = useState<MatchRow[] | undefined>(initialMatches);
  const [players, setPlayers] = useState<PlayerRow[] | undefined>(initialPlayers);
  const hasConnectedRef = useRef(false);

  useEffect(() => setMatches(initialMatches), [initialMatches]);
  useEffect(() => setPlayers(initialPlayers), [initialPlayers]);

  const resync = useCallback(async () => {
    const data = await fetchTournamentLiveDataClient(tournamentId);
    if (data.matches) setMatches(data.matches);
    if (data.players) setPlayers(data.players);
  }, [tournamentId]);

  useEffect(() => {
    const unsubscribe = subscribeToTournament(tournamentId, {
      onMatches: (event) => setMatches((prev) => applyChange(prev ?? [], event)),
      onPlayers: (event) => setPlayers((prev) => applyChange(prev ?? [], event)),
      onBoards: () => {},
      onTournament: () => {},
      onAds: () => {},
      onConnectionChange: (connected) => {
        if (connected && hasConnectedRef.current) void resync();
        if (connected) hasConnectedRef.current = true;
      },
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') void resync();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [tournamentId, resync]);

  /** Fills in a missing group number from the live tournament match list. */
  const withGroup = useCallback(
    <T extends MatchRow | null>(match: T): T => {
      if (!match || match.group_number != null) return match;
      const known = matches?.find((m) => m.id === match.id);
      return known?.group_number != null ? ({ ...match, group_number: known.group_number } as T) : match;
    },
    [matches]
  );

  return { matches, players, withGroup, resync };
}
