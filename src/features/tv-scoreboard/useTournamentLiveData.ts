'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Database } from '@/types/database';
import { applyAdChange, applyChange, isMatchNewlySettled } from '@/domain/tournament/live-state';
import { subscribeToTournament } from '@/lib/supabase/realtime';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];
type PlayerRow = Database['public']['Tables']['players']['Row'];
type BoardRow = Database['public']['Tables']['boards']['Row'];
type MatchRow = Database['public']['Tables']['matches']['Row'];
type AdRow = Database['public']['Tables']['ads']['Row'];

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
  const [settledMatch, setSettledMatch] = useState<SettledMatch | null>(null);

  // Handlers read the latest rows through refs so the subscription is not recreated on every change.
  const playersRef = useRef(players);
  const matchesRef = useRef(matches);
  playersRef.current = players;
  matchesRef.current = matches;

  const tournamentId = initial.tournament.id;
  const hadInitialMatches = initial.matches.length > 0;

  useEffect(() => {
    if (!navigator.onLine) setIsOffline(true);

    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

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
    };
  }, [tournamentId, hadInitialMatches]);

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

  const celebrationTimer = useRef<ReturnType<typeof setTimeout>>();
  const announceSettled = useCallback((match: MatchRow) => {
    const winner = playersRef.current.find((p) => p.id === match.winner_id);
    setSettledMatch({ winnerNickname: winner?.nickname ?? null, matchOrder: match.match_order });
    clearTimeout(celebrationTimer.current);
    celebrationTimer.current = setTimeout(() => setSettledMatch(null), CELEBRATION_MS);
  }, []);

  useEffect(() => () => clearTimeout(celebrationTimer.current), []);

  useEffect(() => {
    return subscribeToTournament(tournamentId, {
      onMatches: (event) => {
        if (event.type === 'UPDATE') {
          const previous = matchesRef.current.find((m) => m.id === event.row.id);
          if (isMatchNewlySettled(previous?.status, event.row.status)) announceSettled(event.row);
        }
        setMatches((prev) => applyChange(prev, event));
      },
      onBoards: (event) => setBoards((prev) => applyChange(prev, event, (a, b) => a.board_number - b.board_number)),
      onPlayers: (event) => setPlayers((prev) => applyChange(prev, event)),
      onTournament: setTournament,
      onAds: (event) => setAds((prev) => applyAdChange(prev, event, tournamentId)),
      onConnectionChange: (connected) => setIsOffline(!connected),
    });
  }, [tournamentId, announceSettled]);

  return { tournament, players, boards, matches, ads, isOffline, settledMatch };
}
