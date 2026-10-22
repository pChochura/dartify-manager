import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { ActiveVenueOption } from '@/domain/board/station';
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
    const { data } = await db.from('tournaments').select('*').eq('id', options.tournamentId).maybeSingle();
    tournament = data ?? null;
  } else if (options?.slug) {
    const { data } = await db.from('tournaments').select('*').eq('public_slug', options.slug).maybeSingle();
    tournament = data ?? null;
  } else if (options?.venueId) {
    const { data: venueTournaments } = await db
      .from('tournaments')
      .select('*')
      .eq('organizer_id', options.venueId)
      .in('status', ['in_progress', 'open'])
      .order('created_at', { ascending: false });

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
    const { data: orgTourn } = await db
      .from('tournaments')
      .select('*')
      .eq('organizer_id', userId)
      .eq('status', 'in_progress')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (orgTourn) {
      isOrganizer = true;
      const [{ data: boards }, { data: matches }, { data: players }, { data: profile }] = await Promise.all([
        db.from('boards').select('*').eq('tournament_id', orgTourn.id).order('board_number', { ascending: true }),
        db.from('matches').select('*').eq('tournament_id', orgTourn.id).in('status', ['calling', 'in_progress']),
        db.from('players').select('*').eq('tournament_id', orgTourn.id),
        db.from('profiles').select('venue_name, full_name').eq('id', userId).maybeSingle(),
      ]);

      organizerTournament = {
        tournament: orgTourn,
        boards: boards ?? [],
        activeMatches: matches ?? [],
        playerMap: Object.fromEntries((players ?? []).map((p) => [p.id, p])),
        venueName: profile?.venue_name || profile?.full_name || null,
      };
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
  const { data: tournaments } = await db
    .from('tournaments')
    .select('id, name, public_slug, organizer_id, status, is_private')
    .in('status', ['in_progress', 'open'])
    .eq('is_private', false)
    .order('created_at', { ascending: false });

  if (!tournaments || tournaments.length === 0) {
    return [];
  }

  const organizerIds = Array.from(new Set(tournaments.map((t) => t.organizer_id).filter(Boolean)));
  if (organizerIds.length === 0) return [];

  const { data: profiles } = await db
    .from('profiles')
    .select('id, venue_name, full_name, address')
    .in('id', organizerIds);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const venueMap = new Map<string, ActiveVenueOption>();

  for (const t of tournaments) {
    if (!venueMap.has(t.organizer_id)) {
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

