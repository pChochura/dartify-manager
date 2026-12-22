import { createClient } from '@/lib/supabase/client';
import type { ChangeEvent } from '@/domain/tournament/live-state';
import type { AdRow, BoardRow, MatchRow, PlayerRow, ThrowRow, TournamentRow, OrganizerApplicationRow, FeatureFlagRow } from '@/types/rows';
import { cleanStationPairingCode, type StationPairingPayload } from '@/domain/board/station';

let channelSequence = 0;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (id: string | null | undefined): boolean => Boolean(id && UUID_REGEX.test(id));

function createUniqueChannelName(prefix: string): string {
  channelSequence += 1;
  const rand = Math.random().toString(36).substring(2, 9);
  return `${prefix}_${Date.now()}_${channelSequence}_${rand}`;
}

/** Maps a channel status to a connected flag; returns null for transitional statuses. */
function toConnected(status: string): boolean | null {
  if (status === 'SUBSCRIBED') return true;
  if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR' || status === 'CLOSED') return false;
  return null;
}

export interface MatchRealtimeHandlers {
  onMatchUpdate: (match: MatchRow) => void;
  onThrowInserted: (newThrow: ThrowRow) => void;
  onThrowDeleted: (throwId: string) => void;
  onThrowUpdated?: (updatedThrow: ThrowRow) => void;
  /** Fired whenever the realtime connection becomes (un)available. */
  onConnectionChange?: (connected: boolean) => void;
}

/** Subscribes to live match and throw changes; returns an unsubscribe function. */
export function subscribeToMatch(matchId: string, handlers: MatchRealtimeHandlers): () => void {
  if (!isUuid(matchId)) return () => {};
  const supabase = createClient();
  let disposed = false;
  const channel = supabase
    .channel(createUniqueChannelName(`scorer_match_${matchId}`))
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` },
      (payload) => {
        if (payload.eventType === 'UPDATE') handlers.onMatchUpdate(payload.new as MatchRow);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'throws', filter: `match_id=eq.${matchId}` },
      (payload) => {
        if (payload.eventType === 'INSERT') handlers.onThrowInserted(payload.new as ThrowRow);
        else if (payload.eventType === 'UPDATE') handlers.onThrowUpdated?.(payload.new as ThrowRow);
        else if (payload.eventType === 'DELETE') handlers.onThrowDeleted((payload.old as { id: string }).id);
      }
    )
    .subscribe((status) => {
      // Removing the channel reports CLOSED, which must not be mistaken for a lost connection
      if (disposed) return;
      const connected = toConnected(status);
      if (connected !== null) handlers.onConnectionChange?.(connected);
    });

  return () => {
    disposed = true;
    supabase.removeChannel(channel);
  };
}

/** Fetches the latest match row and its throws (newest first) to reconcile after a realtime gap. */
export async function fetchMatchSnapshotClient(
  matchId: string
): Promise<{ match: MatchRow | null; throws: ThrowRow[] | null }> {
  const supabase = createClient();
  const [{ data: match }, { data: throws }] = await Promise.all([
    supabase.from('matches').select('*').eq('id', matchId).maybeSingle(),
    supabase.from('throws').select('*').eq('match_id', matchId).order('leg_number', { ascending: false })
      .order('round_number', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);
  return { match: (match as MatchRow | null) ?? null, throws: (throws as ThrowRow[] | null) ?? null };
}

export interface TournamentRealtimeHandlers {
  onMatches: (event: ChangeEvent<MatchRow>) => void;
  onBoards: (event: ChangeEvent<BoardRow>) => void;
  onPlayers: (event: ChangeEvent<PlayerRow>) => void;
  onTournament: (tournament: TournamentRow) => void;
  onAds: (event: ChangeEvent<AdRow>) => void;
  onConnectionChange: (connected: boolean) => void;
  onReconnected?: () => void;
}

function toChangeEvent<T extends { id: string }>(payload: {
  eventType: string;
  new: unknown;
  old: unknown;
}): ChangeEvent<T> | null {
  switch (payload.eventType) {
    case 'INSERT':
      return { type: 'INSERT', row: payload.new as T };
    case 'UPDATE':
      return { type: 'UPDATE', row: payload.new as T };
    case 'DELETE':
      return { type: 'DELETE', id: (payload.old as { id: string }).id };
    default:
      return null;
  }
}

/** Streams every table the TV scoreboard displays; automatically reconnects with backoff on drops. */
export function subscribeToTournament(tournamentId: string, handlers: TournamentRealtimeHandlers): () => void {
  if (!isUuid(tournamentId)) return () => {};
  const supabase = createClient();
  let channel: ReturnType<typeof supabase.channel> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let disposed = false;
  let wasDisconnected = false;

  const forwarder =
    <T extends { id: string }>(handle: (event: ChangeEvent<T>) => void) =>
    (payload: { eventType: string; new: unknown; old: unknown }) => {
      const event = toChangeEvent<T>(payload);
      if (event) handle(event);
    };

  const connect = () => {
    if (disposed) return;
    const current = supabase
      .channel(createUniqueChannelName(`tv_stream_${tournamentId}`))
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matches', filter: `tournament_id=eq.${tournamentId}` },
        forwarder<MatchRow>(handlers.onMatches)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'boards', filter: `tournament_id=eq.${tournamentId}` },
        forwarder<BoardRow>(handlers.onBoards)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players', filter: `tournament_id=eq.${tournamentId}` },
        forwarder<PlayerRow>(handlers.onPlayers)
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'tournaments', filter: `id=eq.${tournamentId}` },
        (payload) => handlers.onTournament(payload.new as TournamentRow)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ads' }, forwarder<AdRow>(handlers.onAds))
      .subscribe((status) => {
        if (disposed || channel !== current) return;
        if (status === 'SUBSCRIBED') {
          attempt = 0;
          handlers.onConnectionChange(true);
          if (wasDisconnected) {
            wasDisconnected = false;
            handlers.onReconnected?.();
          }
        } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR' || status === 'CLOSED') {
          handlers.onConnectionChange(false);
          wasDisconnected = true;
          try {
            supabase.removeChannel(current);
          } catch {
            // ignore
          }
          channel = null;
          if (retryTimer) return;
          const delay = Math.min(1000 * 2 ** attempt, 15000);
          attempt += 1;
          retryTimer = setTimeout(() => {
            retryTimer = null;
            connect();
          }, delay);
        }
      });
    channel = current;
  };

  connect();

  return () => {
    disposed = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (channel) {
      try {
        supabase.removeChannel(channel);
      } catch {
        // ignore
      }
    }
  };
}

/** Fetches fresh tournament live data snapshot from the client session for reconciliation. */
export async function fetchTournamentLiveDataClient(tournamentId: string): Promise<{
  tournament: TournamentRow | null;
  matches: MatchRow[] | null;
  boards: BoardRow[] | null;
  players: PlayerRow[] | null;
  ads?: AdRow[] | null;
  isChromecastEnabled?: boolean;
}> {
  if (!isUuid(tournamentId)) {
    return { tournament: null, matches: null, boards: null, players: null, ads: null, isChromecastEnabled: false };
  }
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch(`/api/tv/live?id=${encodeURIComponent(tournamentId)}`, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        if (json && (json.tournament || json.matches)) {
          return {
            tournament: json.tournament ?? null,
            matches: json.matches ?? null,
            boards: json.boards ?? null,
            players: json.players ?? null,
            ads: json.ads ?? null,
            isChromecastEnabled: json.isChromecastEnabled,
          };
        }
      }
    } catch {
      // Fallback to direct client on fetch failure
    }
  }

  const supabase = createClient();
  const [{ data: tournament }, { data: matches }, { data: boards }, { data: players }] = await Promise.all([
    supabase.from('tournaments').select('*').eq('id', tournamentId).maybeSingle(),
    supabase
      .from('matches')
      .select('*')
      .eq('tournament_id', tournamentId)
      .order('round', { ascending: true })
      .order('match_order', { ascending: true }),
    supabase
      .from('boards')
      .select('*')
      .eq('tournament_id', tournamentId)
      .order('board_number', { ascending: true }),
    supabase
      .from('players')
      .select('*')
      .eq('tournament_id', tournamentId)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
  ]);
  return { tournament, matches, boards, players };
}

/**
 * Fetches all match throws for a tournament (used for leaderboard stats:
 * 100+ visits, double %, high checkouts, and exact fastest-leg dart counts).
 * Batches match IDs and paginates in 1,000-row pages so complete legs are
 * never truncated or missing sub-100 visits.
 */
export async function fetchTournamentThrowsClient(
  matchIds: string[]
): Promise<ThrowRow[]> {
  if (!matchIds || matchIds.length === 0) return [];
  const supabase = createClient();
  const PAGE_SIZE = 1000;
  const MATCH_BATCH_SIZE = 25;
  const allThrows: ThrowRow[] = [];

  for (let i = 0; i < matchIds.length; i += MATCH_BATCH_SIZE) {
    const batchIds = matchIds.slice(i, i + MATCH_BATCH_SIZE);
    let from = 0;

    while (true) {
      const { data: page, error } = await supabase
        .from('throws')
        .select('*')
        .in('match_id', batchIds)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1);

      if (error || !page || page.length === 0) break;
      allThrows.push(...(page as ThrowRow[]));
      if (page.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }
  }

  return allThrows;
}

export interface LobbyRealtimeHandlers {
  onPlayerChange: (event: ChangeEvent<PlayerRow>) => void;
  onTournamentUpdate: (tournament: TournamentRow) => void;
  /** Fired after the channel recovers from a drop, so callers can reconcile events missed meanwhile. */
  onReconnected: () => void;
}

const RECONNECT_BASE_DELAY_MS = 1000;
const RECONNECT_MAX_DELAY_MS = 15000;

/**
 * Subscribes to player roster and tournament changes for the join lobby.
 * The channel is re-created with exponential backoff whenever it errors, times out or closes.
 */
export function subscribeToLobby(tournamentId: string, handlers: LobbyRealtimeHandlers): () => void {
  if (!isUuid(tournamentId)) return () => {};
  const supabase = createClient();
  let channel: ReturnType<typeof supabase.channel> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let disposed = false;
  let wasDisconnected = false;

  const connect = () => {
    if (disposed) return;
    const current = supabase
      .channel(createUniqueChannelName(`player_lobby_${tournamentId}`))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, (payload) => {
        const oldRow = payload.old as Partial<PlayerRow> | undefined;
        const newRow = payload.new as PlayerRow | undefined;
        if (payload.eventType === 'DELETE') {
          // DELETE payloads may lack the tournament id; removing an unknown id is a no-op
          if (oldRow?.id) handlers.onPlayerChange({ type: 'DELETE', id: oldRow.id });
        } else if (newRow?.tournament_id === tournamentId) {
          handlers.onPlayerChange({ type: payload.eventType, row: newRow });
        }
      })
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'tournaments', filter: `id=eq.${tournamentId}` },
        (payload) => handlers.onTournamentUpdate(payload.new as TournamentRow)
      )
      .subscribe((status) => {
        if (disposed || channel !== current) return;
        if (status === 'SUBSCRIBED') {
          attempt = 0;
          if (wasDisconnected) {
            wasDisconnected = false;
            handlers.onReconnected();
          }
        } else if (toConnected(status) === false) {
          wasDisconnected = true;
          supabase.removeChannel(current);
          channel = null;
          if (retryTimer) return;
          const delay = Math.min(RECONNECT_BASE_DELAY_MS * 2 ** attempt, RECONNECT_MAX_DELAY_MS);
          attempt += 1;
          retryTimer = setTimeout(() => {
            retryTimer = null;
            connect();
          }, delay);
        }
      });
    channel = current;
  };

  connect();

  return () => {
    disposed = true;
    if (retryTimer) clearTimeout(retryTimer);
    if (channel) supabase.removeChannel(channel);
  };
}

export interface StationRealtimeHandlers {
  onBoardUpdate: (board: BoardRow) => void;
  onMatchUpdate: (match: MatchRow) => void;
  /** Fired whenever the realtime connection becomes (un)available. */
  onConnectionChange?: (connected: boolean) => void;
}

export interface BoardStationSnapshot {
  board: BoardRow | null;
  match: MatchRow | null;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
}

/** Fetches client-side snapshot of a board station and its active match without router reloads. */
export async function fetchBoardStationSnapshotClient(boardId: string): Promise<BoardStationSnapshot> {
  if (!isUuid(boardId)) return { board: null, match: null, player1: null, player2: null };
  const supabase = createClient();
  const { data: board } = await supabase
    .from('boards')
    .select('*')
    .eq('id', boardId)
    .maybeSingle();

  if (!board) return { board: null, match: null, player1: null, player2: null };

  let match: MatchRow | null = null;
  let player1: PlayerRow | null = null;
  let player2: PlayerRow | null = null;

  if (board.current_match_id) {
    const { data: m } = await supabase
      .from('matches')
      .select('*')
      .eq('id', board.current_match_id)
      .maybeSingle();
    match = (m as MatchRow | null) ?? null;

    if (match) {
      const [p1Res, p2Res] = await Promise.all([
        match.player1_id ? supabase.from('players').select('*').eq('id', match.player1_id).maybeSingle() : Promise.resolve({ data: null }),
        match.player2_id ? supabase.from('players').select('*').eq('id', match.player2_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      player1 = (p1Res.data as PlayerRow | null) ?? null;
      player2 = (p2Res.data as PlayerRow | null) ?? null;
    }
  }

  return { board: board as BoardRow, match, player1, player2 };
}

/** Subscribes to a referee station's board and (optionally) its current match. */
export function subscribeToStation(
  boardId: string,
  matchId: string | null,
  handlers: StationRealtimeHandlers
): () => void {
  if (!isUuid(boardId)) return () => {};
  const supabase = createClient();
  let disposed = false;
  const joined = { board: false, match: !matchId };
  /** Connected only once every channel has joined; disconnected as soon as one drops. */
  const reportStatus = (channel: keyof typeof joined) => (status: string) => {
    if (disposed) return;
    const connected = toConnected(status);
    if (connected === null) return;
    joined[channel] = connected;
    if (!connected || (joined.board && joined.match)) handlers.onConnectionChange?.(connected);
  };

  const boardChannel = supabase
    .channel(createUniqueChannelName(`station_board_${boardId}`))
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'boards', filter: `id=eq.${boardId}` },
      (payload) => {
        if (payload.eventType === 'UPDATE') handlers.onBoardUpdate(payload.new as BoardRow);
      }
    )
    .subscribe(reportStatus('board'));

  const matchChannel = matchId
    ? supabase
        .channel(createUniqueChannelName(`station_match_${matchId}`))
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` },
          (payload) => {
            if (payload.eventType === 'UPDATE') handlers.onMatchUpdate(payload.new as MatchRow);
          }
        )
        .subscribe(reportStatus('match'))
    : null;

  return () => {
    disposed = true;
    supabase.removeChannel(boardChannel);
    if (matchChannel) supabase.removeChannel(matchChannel);
  };
}

/** Fetches the latest active players of a tournament to reconcile after a realtime gap or back navigation. */
export async function fetchTournamentPlayersClient<T = PlayerRow>(
  tournamentId: string
): Promise<T[] | null> {
  if (!isUuid(tournamentId)) return null;
  const supabase = createClient();
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('tournament_id', tournamentId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (error || !data) return null;
  return data as unknown as T[];
}

/** Subscribes to roster changes for one tournament; DELETE events are matched through `isKnownPlayer`. */
export function subscribeToPlayers<T extends { id: string; tournament_id?: string | null }>(
  tournamentId: string,
  isKnownPlayer: (playerId: string) => boolean,
  onChange: (event: ChangeEvent<T>) => void,
  onSubscribed?: () => void
): () => void {
  if (!isUuid(tournamentId)) return () => {};
  const supabase = createClient();
  const channel = supabase
    .channel(createUniqueChannelName(`organizer_lobby_players_${tournamentId}`))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, (payload) => {
      const newRow = payload.new as T | undefined;
      const oldRow = payload.old as { id?: string; tournament_id?: string } | undefined;
      const relevant =
        newRow?.tournament_id === tournamentId ||
        oldRow?.tournament_id === tournamentId ||
        Boolean(oldRow?.id && isKnownPlayer(oldRow.id));
      if (!relevant) return;

      if (payload.eventType === 'INSERT' && newRow) onChange({ type: 'INSERT', row: newRow });
      else if (payload.eventType === 'UPDATE' && newRow) onChange({ type: 'UPDATE', row: newRow });
      else if (payload.eventType === 'DELETE' && oldRow?.id) onChange({ type: 'DELETE', id: oldRow.id });
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        onSubscribed?.();
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

export interface BoardsAndMatchesHandlers {
  onBoards: (event: ChangeEvent<BoardRow>) => void;
  onMatches: (event: ChangeEvent<MatchRow>) => void;
  /** Fired when the channel (re)subscribes, so callers can reconcile events missed during a gap. */
  onSubscribed?: () => void;
}

/** Fetches the latest boards and matches of a tournament to reconcile after a realtime gap. */
export async function fetchBoardsAndMatchesClient(
  tournamentId: string
): Promise<{ boards: BoardRow[] | null; matches: MatchRow[] | null }> {
  if (!isUuid(tournamentId)) {
    return { boards: null, matches: null };
  }
  const supabase = createClient();
  const [{ data: boards }, { data: matches }] = await Promise.all([
    supabase.from('boards').select('*').eq('tournament_id', tournamentId).order('board_number', { ascending: true }),
    supabase
      .from('matches')
      .select('*')
      .eq('tournament_id', tournamentId)
      .order('round', { ascending: true })
      .order('match_order', { ascending: true }),
  ]);
  return { boards: (boards as BoardRow[] | null) ?? null, matches: (matches as MatchRow[] | null) ?? null };
}

/** Streams the organizer-facing board and match changes of one tournament. */
export function subscribeToBoardsAndMatches(tournamentId: string, handlers: BoardsAndMatchesHandlers): () => void {
  if (!isUuid(tournamentId)) return () => {};
  const supabase = createClient();
  const forward =
    <T extends { id: string }>(handle: (event: ChangeEvent<T>) => void) =>
    (payload: { eventType: string; new: unknown; old: unknown }) => {
      const event = toChangeEvent<T>(payload);
      if (event) handle(event);
    };

  const channel = supabase
    .channel(createUniqueChannelName(`organizer_boards_matches_${tournamentId}`))
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'boards', filter: `tournament_id=eq.${tournamentId}` },
      forward<BoardRow>(handlers.onBoards)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'matches', filter: `tournament_id=eq.${tournamentId}` },
      forward<MatchRow>(handlers.onMatches)
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') handlers.onSubscribed?.();
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribes to updates on the tournament row to react immediately to password changes.
 * Returns an unsubscribe callback.
 */
export function subscribeToTournamentPassword(
  tournamentId: string,
  onPasswordChange: (newPassword: string | null) => void
): () => void {
  if (!isUuid(tournamentId)) return () => {};
  const supabase = createClient();
  const channel = supabase
    .channel(createUniqueChannelName(`tourn_pwd_${tournamentId}`))
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'tournaments', filter: `id=eq.${tournamentId}` },
      (payload) => {
        const row = payload.new as TournamentRow;
        if (row && 'password' in row) {
          onPasswordChange(row.password ?? null);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribes to status updates or deletion of a tournament (and optionally player presence)
 * to immediately notify when a tournament has completed, trashed, or been removed.
 * Returns an unsubscribe callback.
 */
export function subscribeToTournamentStatus(
  tournamentId: string,
  onStatusChange: (status: string, isDeleted: boolean) => void,
  playerId?: string | null
): () => void {
  if (!isUuid(tournamentId)) return () => {};
  const supabase = createClient();
  let channel = supabase.channel(createUniqueChannelName(`tourn_status_${tournamentId}`));

  channel = channel
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'tournaments', filter: `id=eq.${tournamentId}` },
      (payload) => {
        const row = payload.new as TournamentRow;
        if (row) {
          const isDeleted = Boolean(row.deleted_at || row.status === 'trashed');
          onStatusChange(row.status, isDeleted);
        }
      }
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'public', table: 'tournaments', filter: `id=eq.${tournamentId}` },
      () => {
        onStatusChange('deleted', true);
      }
    );

  if (playerId && isUuid(playerId)) {
    channel = channel
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'players', filter: `id=eq.${playerId}` },
        (payload) => {
          const row = payload.new as PlayerRow;
          if (row && row.deleted_at) {
            onStatusChange('removed', true);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'players', filter: `id=eq.${playerId}` },
        () => {
          onStatusChange('removed', true);
        }
      );
  }

  channel.subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribes to broadcast events on a TV pairing session channel.
 * Returns an unsubscribe callback.
 */
export function subscribeToTVPairing(
  pairingCode: string,
  onConnect: (slug: string) => void
): () => void {
  const supabase = createClient();
  const cleanCode = pairingCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const channel = supabase
    .channel(`tv_pair_${cleanCode}`, {
      config: { broadcast: { self: false } },
    })
    .on('broadcast', { event: 'connect_tournament' }, (payload) => {
      const slug = (payload?.payload as { slug?: string })?.slug;
      if (slug) {
        onConnect(slug);
      }
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Broadcasts a tournament slug/id to a TV pairing channel.
 */
export async function broadcastTVPairing(
  pairingCode: string,
  slug: string
): Promise<boolean> {
  const supabase = createClient();
  const cleanCode = pairingCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const channel = supabase.channel(`tv_pair_${cleanCode}`, {
    config: { broadcast: { self: true } },
  });

  return new Promise<boolean>((resolve) => {
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        channel
          .send({
            type: 'broadcast',
            event: 'connect_tournament',
            payload: { slug },
          })
          .then((res) => {
            supabase.removeChannel(channel);
            resolve(res === 'ok');
          })
          .catch(() => {
            supabase.removeChannel(channel);
            resolve(false);
          });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        supabase.removeChannel(channel);
        resolve(false);
      }
    });
  });
}

/**
 * Subscribes a board station to ephemeral remote pairing signals from an organizer device.
 */
export function subscribeToStationPairing(
  pairingCode: string,
  onPaired: (payload: StationPairingPayload) => void
): () => void {
  const supabase = createClient();
  const cleanCode = cleanStationPairingCode(pairingCode).replace(/[^A-Z0-9]/g, '');
  const channel = supabase
    .channel(`station_pair_${cleanCode}`, {
      config: { broadcast: { self: false } },
    })
    .on('broadcast', { event: 'pair_station' }, (payload) => {
      const data = payload?.payload as StationPairingPayload | undefined;
      if (data && data.tournamentId && data.boardNumber) {
        onPaired(data);
      }
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Broadcasts board and tournament authorization payload to a station pairing channel.
 */
export async function broadcastStationPairing(
  pairingCode: string,
  payload: StationPairingPayload
): Promise<boolean> {
  const supabase = createClient();
  const cleanCode = cleanStationPairingCode(pairingCode).replace(/[^A-Z0-9]/g, '');
  const channel = supabase.channel(`station_pair_${cleanCode}`, {
    config: { broadcast: { self: true } },
  });

  return new Promise<boolean>((resolve) => {
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        channel
          .send({
            type: 'broadcast',
            event: 'pair_station',
            payload,
          })
          .then((res) => {
            supabase.removeChannel(channel);
            resolve(res === 'ok');
          })
          .catch(() => {
            supabase.removeChannel(channel);
            resolve(false);
          });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        supabase.removeChannel(channel);
        resolve(false);
      }
    });
  });
}

/**
 * Subscribes to Supabase client auth state changes.
 * Used by UI components to check and observe auth status without importing client directly.
 */
export function subscribeToClientAuth(callback: (isAuthenticated: boolean) => void): () => void {
  const supabase = createClient();
  supabase.auth.getSession().then(({ data }) => {
    callback(Boolean(data?.session));
  });

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(Boolean(session));
  });

  return () => {
    subscription.unsubscribe();
  };
}

/**
 * Subscribes to realtime updates for a user's organizer applications.
 */
export function subscribeToUserOrganizerApplication(
  userId: string,
  onUpdate: (app: OrganizerApplicationRow) => void
): () => void {
  const supabase = createClient();
  const channel = supabase
    .channel(createUniqueChannelName(`user_organizer_app_${userId}`))
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'organizer_applications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.new) {
          onUpdate(payload.new as OrganizerApplicationRow);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribes to all organizer application inserts and updates (for admin console).
 */
export function subscribeToAllOrganizerApplications(handlers: {
  onInsert?: (app: OrganizerApplicationRow) => void;
  onUpdate?: (app: OrganizerApplicationRow) => void;
}): () => void {
  const supabase = createClient();
  const channel = supabase
    .channel(createUniqueChannelName('admin_organizer_applications'))
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'organizer_applications',
      },
      (payload) => {
        if (payload.eventType === 'INSERT' && handlers.onInsert) {
          handlers.onInsert(payload.new as OrganizerApplicationRow);
        } else if (payload.eventType === 'UPDATE' && handlers.onUpdate) {
          handlers.onUpdate(payload.new as OrganizerApplicationRow);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Subscribes to realtime updates for system feature flags.
 */
export function subscribeToFeatureFlags(onUpdate: (flag: FeatureFlagRow) => void): () => void {
  const supabase = createClient();
  const channel = supabase
    .channel(createUniqueChannelName('system_feature_flags'))
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'feature_flags',
      },
      (payload) => {
        if (payload.new) {
          onUpdate(payload.new as FeatureFlagRow);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
