'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyAdChange,
  applyChange,
  applyMatchChange,
  isMatchNewlySettled,
  isMatchUpdateAuthoritative,
  reconcileMatchList,
} from '@/domain/tournament/live-state';
import { fetchTournamentLiveDataClient, subscribeToTournament } from '@/lib/supabase/realtime';
import { useRealtimeFallbackPoll } from '@/hooks/useRealtimeFallbackPoll';
import { useOrganizerLanHub } from '@/lib/lan/useOrganizerLanHub';
import { patchMatchWithSnapshot } from '@/domain/lan/match-patch';
import { getStationSessionId } from '@/lib/browser/station-storage';
import type { AdRow, BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';

export interface TournamentSnapshot {
  tournament: TournamentRow;
  players: PlayerRow[];
  boards: BoardRow[];
  matches: MatchRow[];
  ads: AdRow[];
}

export interface SettledMatch {
  winnerNickname: string | null;
  matchOrder: number;
  players: Array<{ name: string; legs: number; average: number | null; isWinner: boolean }>;
}

const CELEBRATION_MS = 6000;
const snapshotKey = (tournamentId: string) => `dartify_tv_snapshot_${tournamentId}`;

/**
 * Keeps the scoreboard's rows in sync with realtime changes, and falls back to a
 * sessionStorage snapshot when the page is reloaded while offline.
 */
export function useTournamentLiveData(initial: TournamentSnapshot) {
  const [tournament, setTournament] = useState(initial.tournament);
  const [players, setPlayers] = useState(initial.players);
  const [boards, setBoards] = useState(initial.boards);
  const [matches, setMatches] = useState(initial.matches);
  const [ads, setAds] = useState(initial.ads);
  const [isOffline, setIsOffline] = useState(false);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [settledMatch, setSettledMatch] = useState<SettledMatch | null>(null);
  const [isChromecastEnabled, setIsChromecastEnabled] = useState(false);

  // Handlers read the latest rows through refs so the subscription is not recreated on every change.
  const playersRef = useRef(players);
  const matchesRef = useRef(matches);
  playersRef.current = players;
  matchesRef.current = matches;

  const tournamentId = initial.tournament.id;
  const hadInitialMatches = initial.matches.length > 0;

  const celebrationTimer = useRef<ReturnType<typeof setTimeout>>();
  const announceSettled = useCallback((match: MatchRow) => {
    const winner = playersRef.current.find((p) => p.id === match.winner_id);
    const side = (playerId: string | null, legs: number | null, average: number | string | null | undefined) => {
      const player = playersRef.current.find((p) => p.id === playerId);
      return {
        name: player?.team_name || player?.nickname || '—',
        legs: legs ?? 0,
        average: average != null && Number(average) > 0 ? Number(average) : null,
        isWinner: playerId != null && playerId === match.winner_id,
      };
    };
    setSettledMatch({
      winnerNickname: winner?.nickname ?? null,
      matchOrder: match.match_order ?? 1,
      players: [
        side(match.player1_id, match.player1_legs_won, match.player1_average),
        side(match.player2_id, match.player2_legs_won, match.player2_average),
      ],
    });
    clearTimeout(celebrationTimer.current);
    celebrationTimer.current = setTimeout(() => setSettledMatch(null), CELEBRATION_MS);
  }, []);

  useEffect(() => () => clearTimeout(celebrationTimer.current), []);

  const reconcileFreshData = useCallback(async () => {
    try {
      const {
        tournament: freshTournament,
        matches: freshMatches,
        boards: freshBoards,
        players: freshPlayers,
        ads: freshAds,
        isChromecastEnabled: freshChromecastEnabled,
      } = await fetchTournamentLiveDataClient(tournamentId);

      if (freshTournament) setTournament(freshTournament);
      if (freshChromecastEnabled !== undefined) setIsChromecastEnabled(freshChromecastEnabled);
      if (freshMatches) {
        for (const fresh of freshMatches) {
          const previous = matchesRef.current.find((m) => m.id === fresh.id);
          if (
            previous &&
            isMatchUpdateAuthoritative(previous, fresh) &&
            isMatchNewlySettled(previous.status, fresh.status)
          ) {
            announceSettled(fresh);
          }
        }
        setMatches((prev) => reconcileMatchList(prev, freshMatches));
      }
      if (freshBoards) setBoards(freshBoards);
      if (freshPlayers) setPlayers(freshPlayers);
      if (freshAds) setAds(freshAds);
    } catch {
      // Ignore background network blip
    }
  }, [tournamentId, announceSettled]);

  useEffect(() => {
    if (!navigator.onLine) setIsOffline(true);

    const goOnline = () => {
      setIsOffline(false);
      reconcileFreshData();
    };
    const goOffline = () => setIsOffline(true);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        reconcileFreshData();
      }
    };

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    // Initial reconciliation immediately upon mount to catch any state changes during hydration
    reconcileFreshData();

    if (!hadInitialMatches) {
      try {
        const cached = sessionStorage.getItem(snapshotKey(tournamentId));
        if (cached) {
          const parsed = JSON.parse(cached) as Partial<TournamentSnapshot>;
          if (parsed.tournament) setTournament(parsed.tournament);
          if (parsed.players?.length) setPlayers(parsed.players);
          if (parsed.boards?.length) setBoards(parsed.boards);
          if (parsed.matches?.length) setMatches(parsed.matches);
          if (parsed.ads?.length) setAds(parsed.ads);
        }
      } catch {
        // A corrupted or unavailable snapshot is simply ignored.
      }
    }

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [tournamentId, hadInitialMatches, reconcileFreshData]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        snapshotKey(tournament.id),
        JSON.stringify({ tournament, players, boards, matches, ads, savedAt: Date.now() })
      );
    } catch {
      // Storage may be full or unavailable.
    }
  }, [tournament, players, boards, matches, ads]);

  // Guards against dropped WebSocket frames on venue Wi-Fi
  useRealtimeFallbackPoll(reconcileFreshData, isRealtimeConnected);

  useEffect(() => {
    return subscribeToTournament(tournamentId, {
      onMatches: (event) => {
        if (event.type === 'UPDATE') {
          const previous = matchesRef.current.find((m) => m.id === event.row.id);
          if (
            isMatchUpdateAuthoritative(previous, event.row) &&
            isMatchNewlySettled(previous?.status, event.row.status)
          ) {
            announceSettled(event.row);
          }
        }
        setMatches((prev) =>
          applyMatchChange(
            prev,
            event,
            (a, b) => (a.round === b.round ? a.match_order - b.match_order : a.round - b.round)
          )
        );
      },
      onBoards: (event) => setBoards((prev) => applyChange(prev, event, (a, b) => a.board_number - b.board_number)),
      onPlayers: (event) => setPlayers((prev) => applyChange(prev, event)),
      onTournament: setTournament,
      onAds: (event) => setAds((prev) => applyAdChange(prev, event, tournamentId)),
      onConnectionChange: (connected) => {
        setIsOffline(!connected);
        // Reconnecting restarts the fallback poll, which reconciles immediately
        setIsRealtimeConnected(connected);
      },
    });
  }, [tournamentId, announceSettled]);

  const hostSessionId = useMemo(() => `tv_${getStationSessionId()}`, []);

  // WebRTC Local-first direct Wi-Fi mesh hub for TV scoreboard (< 5ms latency directly from scorers)
  const lanHub = useOrganizerLanHub({
    tournamentId,
    hostSessionId,
    enabled: Boolean(tournamentId),
    onSnapshotReceived: (snapshot) => {
      setMatches((prev) => {
        const existing = prev.find((m) => m.id === snapshot.matchId);
        if (!existing) return prev;
        const updated = patchMatchWithSnapshot(existing, snapshot);
        if (isMatchNewlySettled(existing.status, updated.status)) {
          announceSettled(updated);
        }
        return prev.map((m) => (m.id === snapshot.matchId ? updated : m));
      });
    },
  });

  return {
    tournament,
    players,
    boards,
    matches,
    ads,
    isOffline,
    settledMatch,
    isChromecastEnabled,
    lanConnectedCount: lanHub.connectedCount,
  };
}
