import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { ActiveVenueOption, PairingActiveTournament, PairingTournamentBoard } from '@/domain/board/station';
import type { Db } from '../match-mappers';
import { loadBoardStationView, type BoardStationViewResult } from './match-views';

export interface StationByBoardNumberResult {
  boardNumber: number;
  venueName: string | null;
  organizerId: string | null;
  tournament: TournamentRow | null;
  boardView: BoardStationViewResult | null;
}

/**
 * Filters out tournaments that have all matches completed or finished (terminal statuses: completed, walkover, bye).
 * Tournaments with pending, calling, or in_progress matches are retained.
 */
export async function filterOutFinishedTournaments<T extends { id: string; status: string }>(
  db: Db,
  tournaments: T[]
): Promise<T[]> {
  const inProgressTournaments = tournaments.filter((t) => t.status === 'in_progress');
  if (inProgressTournaments.length === 0) return tournaments;

  const inProgressIds = inProgressTournaments.map((t) => t.id);
  const { data: matches } = await db
    .from('matches')
    .select('tournament_id, status')
    .in('tournament_id', inProgressIds);

  if (!matches || matches.length === 0) return tournaments;

  const terminalStatuses = ['completed', 'walkover', 'bye'];
  const matchesByTournament = new Map<string, string[]>();
  for (const m of matches) {
    const list = matchesByTournament.get(m.tournament_id) || [];
    list.push(m.status);
    matchesByTournament.set(m.tournament_id, list);
  }

  const finishedIds = new Set<string>();
  matchesByTournament.forEach((statuses: string[], tId: string) => {
    if (statuses.length > 0 && statuses.every((s: string) => terminalStatuses.includes(s))) {
      finishedIds.add(tId);
    }
  });

  return tournaments.filter((t) => !finishedIds.has(t.id));
}

/**
 * Loads a board station given a physical board number (1..N) and optional venue/tournament context.
 */
export async function loadStationByBoardNumber(
  db: Db,
  boardNumber: number,
  options?: {
    tournamentId?: string;
    venueId?: string;
    slug?: string;
  }
): Promise<StationByBoardNumberResult> {
  let tournament: TournamentRow | null = null;

  if (options?.tournamentId) {
    const { data } = await db
      .from('tournaments')
      .select('*')
      .eq('id', options.tournamentId)
      .is('deleted_at', null)
      .neq('status', 'trashed')
      .maybeSingle();
    tournament = data ?? null;
  } else if (options?.slug) {
    const { data } = await db
      .from('tournaments')
      .select('*')
      .eq('public_slug', options.slug)
      .is('deleted_at', null)
      .neq('status', 'trashed')
      .maybeSingle();
    tournament = data ?? null;
  } else if (options?.venueId) {
    const { data: rawVenueTournaments } = await db
      .from('tournaments')
      .select('*')
      .eq('organizer_id', options.venueId)
      .is('deleted_at', null)
      .neq('status', 'trashed')
      .neq('status', 'completed')
      .in('status', ['in_progress', 'open'])
      .order('created_at', { ascending: false });

    const venueTournaments = rawVenueTournaments
      ? await filterOutFinishedTournaments(db, rawVenueTournaments)
      : [];

    if (venueTournaments && venueTournaments.length > 0) {
      if (venueTournaments.length === 1) {
        tournament = venueTournaments[0];
      } else {
        // Find the specific tournament or division that configures this board number
        const tournIds = venueTournaments.map((t) => t.id);
        const { data: matchedBoard } = await db
          .from('boards')
          .select('tournament_id')
          .in('tournament_id', tournIds)
          .eq('board_number', boardNumber)
          .maybeSingle();

        if (matchedBoard) {
          tournament = venueTournaments.find((t) => t.id === matchedBoard.tournament_id) ?? venueTournaments[0];
        } else {
          tournament = venueTournaments[0];
        }
      }
    }
  } else {
    // Zero-guessing security policy:
    // Without explicit tournament, slug, or venue context, never guess a global tournament.
    tournament = null;
  }

  const organizerId = tournament?.organizer_id || options?.venueId || null;
  let venueName: string | null = null;

  if (organizerId) {
    const { data: profile } = await db.from('profiles').select('venue_name, full_name').eq('id', organizerId).maybeSingle();
    venueName = profile?.venue_name || profile?.full_name || null;
  }

  if (!tournament) {
    return {
      boardNumber,
      venueName,
      organizerId,
      tournament: null,
      boardView: null,
    };
  }

  // Look up specific board row for this tournament and board number
  const { data: board } = await db
    .from('boards')
    .select('*')
    .eq('tournament_id', tournament.id)
    .eq('board_number', boardNumber)
    .maybeSingle();

  if (!board) {
    return {
      boardNumber,
      venueName,
      organizerId,
      tournament,
      boardView: null,
    };
  }

  const boardView = await loadBoardStationView(db, board.id);

  return {
    boardNumber,
    venueName,
    organizerId,
    tournament,
    boardView,
  };
}

export interface RefereeAssignedMatch {
  match: MatchRow;
  tournament: TournamentRow;
  board: BoardRow | null;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
}

export interface OrganizerActiveTournamentInfo {
  tournament: TournamentRow;
  boards: BoardRow[];
  activeMatches: MatchRow[];
  playerMap: Record<string, PlayerRow>;
  venueName: string | null;
}

export interface ScorerHubContextResult {
  refereeMatches: RefereeAssignedMatch[];
  organizerTournament: OrganizerActiveTournamentInfo | null;
  isOrganizer: boolean;
}

/**
 * Loads context-aware scorer hub data without leaking all global tournaments or players.
 */
export async function loadScorerHubContext(db: Db, userId?: string): Promise<ScorerHubContextResult> {
  let refereeMatches: RefereeAssignedMatch[] = [];
  let organizerTournament: OrganizerActiveTournamentInfo | null = null;
  let isOrganizer = false;

  if (userId) {
    // 1. Check if user is organizer of an active tournament
    const { data: orgTourns } = await db
      .from('tournaments')
      .select('*')
      .eq('organizer_id', userId)
      .is('deleted_at', null)
      .neq('status', 'trashed')
      .neq('status', 'completed')
      .in('status', ['open', 'in_progress'])
      .order('created_at', { ascending: false })
      .limit(5);

    if (orgTourns && orgTourns.length > 0) {
      const activeTourns = await filterOutFinishedTournaments(db, orgTourns);
      const orgTourn = activeTourns[0];

      if (orgTourn) {
        const [{ data: boards }, { data: matches }, { data: players }, { data: profile }] = await Promise.all([
          db.from('boards').select('*').eq('tournament_id', orgTourn.id).order('board_number', { ascending: true }),
          db.from('matches').select('*').eq('tournament_id', orgTourn.id).in('status', ['calling', 'in_progress']),
          db.from('players').select('*').eq('tournament_id', orgTourn.id),
          db.from('profiles').select('venue_name, full_name').eq('id', userId).maybeSingle(),
        ]);

        isOrganizer = true;
        organizerTournament = {
          tournament: orgTourn,
          boards: boards ?? [],
          activeMatches: matches ?? [],
          playerMap: Object.fromEntries((players ?? []).map((p) => [p.id, p])),
          venueName: profile?.venue_name || profile?.full_name || null,
        };
      }
    }

    // 2. Check if user has active referee assignments
    const { data: userPlayers } = await db.from('players').select('id, tournament_id').eq('user_id', userId);
    const playerIds = (userPlayers ?? []).map((p) => p.id);

    if (playerIds.length > 0) {
      const { data: refMatches } = await db
        .from('matches')
        .select('*')
        .in('referee_id', playerIds)
        .in('status', ['calling', 'in_progress']);

      if (refMatches && refMatches.length > 0) {
        const tournamentIds = Array.from(new Set(refMatches.map((m) => m.tournament_id)));
        const matchPlayerIds = Array.from(
          new Set(refMatches.flatMap((m) => [m.player1_id, m.player2_id]).filter(Boolean) as string[])
        );
        const boardIds = Array.from(new Set(refMatches.map((m) => m.board_id).filter(Boolean) as string[]));

        const [{ data: tourns }, { data: matchPlayers }, { data: boards }] = await Promise.all([
          db.from('tournaments').select('*').in('id', tournamentIds),
          db.from('players').select('*').in('id', matchPlayerIds),
          boardIds.length > 0 ? db.from('boards').select('*').in('id', boardIds) : { data: [] },
        ]);

        const tournMap = new Map((tourns ?? []).map((t) => [t.id, t]));
        const playerMap = new Map((matchPlayers ?? []).map((p) => [p.id, p]));
        const boardMap = new Map((boards ?? []).map((b) => [b.id, b]));

        refereeMatches = refMatches
          .map((m) => {
            const t = tournMap.get(m.tournament_id);
            if (!t) return null;
            return {
              match: m,
              tournament: t,
              board: m.board_id ? boardMap.get(m.board_id) ?? null : null,
              player1: m.player1_id ? playerMap.get(m.player1_id) ?? null : null,
              player2: m.player2_id ? playerMap.get(m.player2_id) ?? null : null,
            };
          })
          .filter(Boolean) as RefereeAssignedMatch[];
      }
    }
  }

  return {
    refereeMatches,
    organizerTournament,
    isOrganizer,
  };
}

export type { ActiveVenueOption };

/**
 * Loads basic venue profile info (venue_name or full name) for a user ID.
 */
export async function loadVenueProfile(
  db: Db,
  userId: string
): Promise<{ id: string; name: string } | null> {
  const { data: profile } = await db
    .from('profiles')
    .select('id, venue_name, full_name')
    .eq('id', userId)
    .maybeSingle();

  if (!profile) return null;
  const name = profile.venue_name || profile.full_name;
  if (!name) return null;

  return {
    id: profile.id,
    name,
  };
}

/**
 * Lists venues with active public tournaments for station linking and board selection.
 * Excludes private tournaments from public venue discovery.
 */
export async function listActiveVenues(db: Db): Promise<ActiveVenueOption[]> {
  const { data: rawTournaments } = await db
    .from('tournaments')
    .select('id, name, public_slug, organizer_id, status, is_private')
    .is('deleted_at', null)
    .neq('status', 'trashed')
    .neq('status', 'completed')
    .in('status', ['in_progress', 'open'])
    .eq('is_private', false)
    .order('created_at', { ascending: false });

  if (!rawTournaments || rawTournaments.length === 0) {
    return [];
  }

  const tournaments = await filterOutFinishedTournaments(db, rawTournaments);
  if (tournaments.length === 0) {
    return [];
  }

  const organizerIds: string[] = Array.from(new Set(tournaments.map((t) => t.organizer_id).filter((id): id is string => Boolean(id))));
  if (organizerIds.length === 0) return [];

  const { data: profiles } = await db
    .from('profiles')
    .select('id, venue_name, full_name, address')
    .in('id', organizerIds);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const venueMap = new Map<string, ActiveVenueOption>();

  for (const t of tournaments) {
    if (t.organizer_id && !venueMap.has(t.organizer_id)) {
      const p = profileMap.get(t.organizer_id);
      const name = p?.venue_name || p?.full_name;
      if (name) {
        venueMap.set(t.organizer_id, {
          id: t.organizer_id,
          name,
          address: p?.address || null,
          activeTournamentName: t.name,
          activeTournamentSlug: t.public_slug,
        });
      }
    }
  }

  return Array.from(venueMap.values());
}

export interface NearbyWifiTournament {
  id: string;
  name: string;
  publicSlug: string;
  organizerId: string;
  venueName: string | null;
  status: string;
  boardsCount: number;
  availableBoards: number[];
  isPrivate: boolean;
  hasPassword: boolean;
}

/**
 * Discovers active tournaments running on the same local Wi-Fi / IP subnet.
 * Uses client public IP to match active organizer sessions, plus local hub loopback detection.
 */
export async function findNearbyWifiTournaments(
  db: Db,
  clientIp?: string | null
): Promise<NearbyWifiTournament[]> {
  if (!clientIp || clientIp === 'Unknown IP') {
    return [];
  }

  const cleanIp = clientIp.trim();

  // 1. Primary: Use SECURITY DEFINER RPC to bypass user_sessions RLS for unauthenticated / incognito clients
  try {
    const { data: rpcTournaments, error: rpcError } = await db.rpc('get_active_tournaments_by_ip', {
      p_client_ip: cleanIp,
    });

    if (!rpcError && rpcTournaments && rpcTournaments.length > 0) {
      const tournaments = await filterOutFinishedTournaments(db, rpcTournaments);
      return tournaments.map((t) => {
        const count = t.boards_count > 0 ? t.boards_count : 4;
        const availableBoards =
          t.assigned_boards && t.assigned_boards.length > 0
            ? t.assigned_boards
            : Array.from({ length: count }, (_, i) => i + 1);

        return {
          id: t.id,
          name: t.name,
          publicSlug: t.public_slug,
          organizerId: t.organizer_id || '',
          venueName: t.venue_name || null,
          status: t.status,
          boardsCount: count,
          availableBoards,
          isPrivate: Boolean(t.is_private),
          hasPassword: Boolean(t.has_password),
        };
      });
    }
  } catch {
    // Fall back to direct table queries below
  }

  // 2. Fallback: direct table queries (for unit test mocks or environments where RPC is not yet defined)
  const isLocalhost = cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp === 'localhost';

  let organizerIds: string[] = [];

  if (isLocalhost) {
    // Local Hub / developer loopback: find any currently active tournaments
    const { data: localActive } = await db
      .from('tournaments')
      .select('id, status, organizer_id')
      .is('deleted_at', null)
      .neq('status', 'trashed')
      .neq('status', 'completed')
      .in('status', ['in_progress', 'open'])
      .order('created_at', { ascending: false })
      .limit(10);

    const activeList = localActive ? await filterOutFinishedTournaments(db, localActive) : [];
    organizerIds = activeList.map((t) => t.organizer_id).filter((id): id is string => Boolean(id));
  } else {
    // Match active user sessions associated with this public egress IP
    const { data: sessions } = await db
      .from('user_sessions')
      .select('user_id')
      .eq('ip_address', cleanIp)
      .eq('is_active', true)
      .order('last_active_at', { ascending: false })
      .limit(10);

    organizerIds = Array.from(new Set((sessions ?? []).map((s) => s.user_id).filter(Boolean)));
  }

  if (organizerIds.length === 0) {
    return [];
  }

  const { data: rawTournaments } = await db
    .from('tournaments')
    .select('id, name, public_slug, organizer_id, status, boards_count, assigned_boards, is_private, password')
    .in('organizer_id', organizerIds)
    .is('deleted_at', null)
    .neq('status', 'trashed')
    .neq('status', 'completed')
    .in('status', ['in_progress', 'open'])
    .order('created_at', { ascending: false });

  if (!rawTournaments || rawTournaments.length === 0) {
    return [];
  }

  const tournaments = await filterOutFinishedTournaments(db, rawTournaments);
  if (tournaments.length === 0) {
    return [];
  }

  const { data: profiles } = await db
    .from('profiles')
    .select('id, venue_name, full_name')
    .in('id', organizerIds);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return tournaments.map((t) => {
    const prof = t.organizer_id ? profileMap.get(t.organizer_id) : undefined;
    const count = t.boards_count > 0 ? t.boards_count : 4;
    const availableBoards =
      t.assigned_boards && t.assigned_boards.length > 0
        ? t.assigned_boards
        : Array.from({ length: count }, (_, i) => i + 1);

    return {
      id: t.id,
      name: t.name,
      publicSlug: t.public_slug,
      organizerId: t.organizer_id || '',
      venueName: prof?.venue_name || prof?.full_name || null,
      status: t.status,
      boardsCount: count,
      availableBoards,
      isPrivate: Boolean(t.is_private),
      hasPassword: Boolean(t.password),
    };
  });
}

/**
 * Loads all active tournaments with their live boards and matches for an organizer
 * to allow 1-tap board selection during station pairing.
 */
export async function loadOrganizerTournamentsForPairing(
  db: Db,
  userId: string
): Promise<PairingActiveTournament[]> {
  const { data: rawTournaments } = await db
    .from('tournaments')
    .select('id, name, public_slug, status, boards_count, assigned_boards')
    .eq('organizer_id', userId)
    .is('deleted_at', null)
    .neq('status', 'trashed')
    .neq('status', 'completed')
    .in('status', ['open', 'in_progress'])
    .order('created_at', { ascending: false });

  if (!rawTournaments || rawTournaments.length === 0) {
    return [];
  }

  const tournaments = await filterOutFinishedTournaments(db, rawTournaments);
  if (tournaments.length === 0) {
    return [];
  }

  const tournamentIds = tournaments.map((t) => t.id);

  const [{ data: boards }, { data: matches }, { data: players }] = await Promise.all([
    db
      .from('boards')
      .select('id, tournament_id, board_number, status')
      .in('tournament_id', tournamentIds)
      .order('board_number', { ascending: true }),
    db
      .from('matches')
      .select('id, tournament_id, board_id, player1_id, player2_id, status')
      .in('tournament_id', tournamentIds)
      .in('status', ['calling', 'in_progress']),
    db
      .from('players')
      .select('id, tournament_id, nickname')
      .in('tournament_id', tournamentIds),
  ]);

  const playerMap = new Map((players ?? []).map((p) => [p.id, p.nickname]));

  return tournaments.map((t) => {
    // Collect boards from boards table, or generate from assigned_boards / boards_count if table rows not yet created
    let tBoards: PairingTournamentBoard[] = (boards ?? [])
      .filter((b) => b.tournament_id === t.id)
      .map((b) => ({
        id: b.id,
        board_number: b.board_number,
        status: b.status,
      }));

    if (tBoards.length === 0) {
      const count = t.boards_count > 0 ? t.boards_count : 4;
      const boardNumbers =
        t.assigned_boards && t.assigned_boards.length > 0
          ? t.assigned_boards
          : Array.from({ length: count }, (_, i) => i + 1);

      tBoards = boardNumbers.map((bNum: number) => ({
        id: `virtual-${t.id}-${bNum}`,
        board_number: bNum,
        status: 'available',
      }));
    }

    const tMatches = (matches ?? [])
      .filter((m) => m.tournament_id === t.id)
      .map((m) => ({
        board_id: m.board_id,
        player1_name: m.player1_id ? playerMap.get(m.player1_id) : undefined,
        player2_name: m.player2_id ? playerMap.get(m.player2_id) : undefined,
        status: m.status,
      }));

    return {
      id: t.id,
      name: t.name,
      public_slug: t.public_slug,
      status: t.status,
      boards_count: tBoards.length,
      boards: tBoards,
      activeMatches: tMatches,
    };
  });
}


