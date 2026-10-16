import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import type { Db } from '../match-mappers';
import { loadBoardStationView, type BoardStationViewResult } from './match-views';
import type { PublicHubTournament } from './listing-views';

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
    const { data } = await db
      .from('tournaments')
      .select('*')
      .eq('organizer_id', options.venueId)
      .in('status', ['in_progress', 'open'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    tournament = data ?? null;
  } else {
    // Look up most recent in-progress tournament as active fallback
    const { data } = await db
      .from('tournaments')
      .select('*')
      .eq('status', 'in_progress')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    tournament = data ?? null;
  }

  const organizerId = tournament?.organizer_id || options?.venueId || null;
  let venueName: string | null = null;

  if (organizerId) {
    const { data: profile } = await db.from('profiles').select('club, full_name').eq('id', organizerId).maybeSingle();
    venueName = profile?.club || profile?.full_name || null;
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
  recentActiveTournaments: PublicHubTournament[];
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
        db.from('profiles').select('club, full_name').eq('id', userId).maybeSingle(),
      ]);

      organizerTournament = {
        tournament: orgTourn,
        boards: boards ?? [],
        activeMatches: matches ?? [],
        playerMap: Object.fromEntries((players ?? []).map((p) => [p.id, p])),
        venueName: profile?.club || profile?.full_name || null,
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

  // 3. Load up to 6 recent public in-progress / open tournaments with their venue name and player count
  const { data: publicTournaments } = await db
    .from('tournaments')
    .select('*, players(count)')
    .eq('is_private', false)
    .in('status', ['in_progress', 'open'])
    .order('created_at', { ascending: false })
    .limit(6);

  const orgIds = Array.from(new Set((publicTournaments ?? []).map((t) => t.organizer_id)));
  const { data: orgProfiles } = orgIds.length > 0
    ? await db.from('profiles').select('id, club, full_name').in('id', orgIds)
    : { data: [] };
  const orgMap = new Map((orgProfiles ?? []).map((p) => [p.id, p]));

  const recentActiveTournaments = (publicTournaments ?? []).map((t) => ({
    ...t,
    venue_name: orgMap.get(t.organizer_id)?.club || orgMap.get(t.organizer_id)?.full_name || null,
  })) as PublicHubTournament[];

  return {
    refereeMatches,
    organizerTournament,
    recentActiveTournaments,
    isOrganizer,
  };
}
