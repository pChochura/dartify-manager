import type { AdRow, BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import { TERMINAL_MATCH_STATUSES } from '@/domain/tournament/bye-advancement';
import type { Db } from '../match-mappers';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface TournamentLiveData {
  players: PlayerRow[];
  boards: BoardRow[];
  matches: MatchRow[];
}

/** Resolves a tournament by id, falling back to its public slug when the value is not a UUID. */
export async function findTournamentByIdOrSlug(db: Db, idOrSlug: string): Promise<TournamentRow | null> {
  const column = UUID_PATTERN.test(idOrSlug) ? 'id' : 'public_slug';
  const { data } = await db
    .from('tournaments')
    .select('*')
    .eq(column, idOrSlug)
    .is('deleted_at', null)
    .maybeSingle();
  return data ?? null;
}

/** Organizer-scoped lookup: only returns the tournament when it exists (RLS applies on top). */
export async function findTournamentById(db: Db, id: string): Promise<TournamentRow | null> {
  const { data } = await db.from('tournaments').select('*').eq('id', id).single();
  return data ?? null;
}

async function loadBoardsProvisioningIfMissing(db: Db, tournament: TournamentRow): Promise<BoardRow[]> {
  const { data: boards } = await db
    .from('boards')
    .select('*')
    .eq('tournament_id', tournament.id)
    .order('board_number', { ascending: true });

  if (boards && boards.length > 0) return boards;
  if (tournament.boards_count <= 0) return [];

  const initialBoards = Array.from({ length: tournament.boards_count }, (_, i) => ({
    tournament_id: tournament.id,
    board_number: i + 1,
    status: 'idle',
  }));
  const { data: inserted } = await db
    .from('boards')
    .insert(initialBoards)
    .select('*')
    .order('board_number', { ascending: true });
  return inserted ?? [];
}

/**
 * Players, boards and matches for a tournament screen. Provisions missing boards on demand.
 */
export async function loadTournamentLiveData(db: Db, tournament: TournamentRow): Promise<TournamentLiveData> {
  const { data: players } = await db
    .from('players')
    .select('*')
    .eq('tournament_id', tournament.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });

  const boards = await loadBoardsProvisioningIfMissing(db, tournament);

  const { data: matches } = await db
    .from('matches')
    .select('*')
    .eq('tournament_id', tournament.id)
    .order('round', { ascending: true })
    .order('match_order', { ascending: true });

  const matchesList = matches ?? [];
  const hasUnfinishedMatches = matchesList.some(
    (m) => !TERMINAL_MATCH_STATUSES.has(m.status)
  );
  if (tournament.status === 'completed' && hasUnfinishedMatches) {
    tournament.status = 'in_progress';
    await db
      .from('tournaments')
      .update({ status: 'in_progress', updated_at: new Date().toISOString() })
      .eq('id', tournament.id);
  }

  return { players: players ?? [], boards, matches: matchesList };
}

/** Loads players that were soft-deleted/removed from the tournament (for undo/restoration). */
export async function loadArchivedPlayers(db: Db, tournamentId: string): Promise<PlayerRow[]> {
  const { data: players } = await db
    .from('players')
    .select('*')
    .eq('tournament_id', tournamentId)
    .not('deleted_at', 'is', null)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  return players ?? [];
}

/** Active sponsor ads for a tournament, including global ones. */
export async function loadActiveAds(db: Db, tournamentId: string): Promise<AdRow[]> {
  const { data } = await db
    .from('ads')
    .select('*')
    .or(`tournament_id.eq.${tournamentId},tournament_id.is.null`)
    .eq('is_active', true)
    .order('created_at', { ascending: false });
  return data ?? [];
}

export interface AllocatedBoardRecord {
  boardNumber: number;
  tournamentId: string;
  tournamentName: string;
  tournamentStatus?: string;
}

/** Loads boards allocated to other active tournaments of this organizer. */
export async function loadAllocatedBoardsForOrganizer(
  db: Db,
  organizerId: string,
  excludeTournamentId?: string
): Promise<AllocatedBoardRecord[]> {
  const excludedFamilyIds = new Set<string>();

  if (excludeTournamentId) {
    excludedFamilyIds.add(excludeTournamentId);
    // Find parent_tournament_id to exclude all sister divisions and parent
    const { data: currentTourn } = await db
      .from('tournaments')
      .select('id, parent_tournament_id')
      .eq('id', excludeTournamentId)
      .maybeSingle();

    if (currentTourn) {
      const rootId = currentTourn.parent_tournament_id || currentTourn.id;
      excludedFamilyIds.add(rootId);

      // Find any child divisions sharing this root
      const { data: siblings } = await db
        .from('tournaments')
        .select('id')
        .eq('parent_tournament_id', rootId);

      if (siblings) {
        siblings.forEach((s) => excludedFamilyIds.add(s.id));
      }
    }
  }

  const { data: activeTournaments } = await db
    .from('tournaments')
    .select('id, name, status, boards(board_number)')
    .eq('organizer_id', organizerId)
    .is('deleted_at', null)
    .in('status', ['open', 'in_progress']);

  const allocated: AllocatedBoardRecord[] = [];

  if (activeTournaments) {
    for (const t of activeTournaments) {
      if (excludedFamilyIds.has(t.id)) continue;
      const boards = (t.boards as Array<{ board_number: number }>) || [];
      for (const b of boards) {
        if (typeof b.board_number === 'number') {
          allocated.push({
            boardNumber: b.board_number,
            tournamentId: t.id,
            tournamentName: t.name,
            tournamentStatus: t.status,
          });
        }
      }
    }
  }

  return allocated;
}

/** Loads all boards configured for a tournament. */
export async function loadTournamentBoards(db: Db, tournamentId: string): Promise<BoardRow[]> {
  const { data } = await db
    .from('boards')
    .select('*')
    .eq('tournament_id', tournamentId)
    .order('board_number', { ascending: true });
  return data ?? [];
}

export interface TournamentDivisionSummary {
  id: string;
  name: string;
  division_name: string | null;
  public_slug: string;
  is_consolation: boolean;
  status: string;
  assigned_boards: number[] | null;
  max_players: number;
  parent_tournament_id: string | null;
  requires_fee?: boolean;
  entry_fee_amount?: string | null;
}

export interface TournamentMatchesStatusSummary {
  hasPlayedMatches: boolean;
  hasUnfinishedMatches: boolean;
  currentPhaseIndex: number;
}

/** Summarizes played matches and active phase for safe tournament editing. */
export async function loadTournamentMatchesStatusSummary(
  db: Db,
  tournament: TournamentRow | string
): Promise<TournamentMatchesStatusSummary> {
  const tournamentId = typeof tournament === 'string' ? tournament : tournament.id;
  const { data: matches } = await db
    .from('matches')
    .select('id, phase_index, status')
    .eq('tournament_id', tournamentId);

  if (!matches || matches.length === 0) {
    return { hasPlayedMatches: false, hasUnfinishedMatches: false, currentPhaseIndex: 0 };
  }

  const hasPlayedMatches = matches.some(
    (m) => m.status === 'completed' || m.status === 'in_progress' || m.status === 'walkover'
  );
  const hasUnfinishedMatches = matches.some(
    (m) => !TERMINAL_MATCH_STATUSES.has(m.status)
  );
  const currentPhaseIndex = Math.max(...matches.map((m) => m.phase_index ?? 0));

  if (typeof tournament !== 'string' && tournament.status === 'completed' && hasUnfinishedMatches) {
    tournament.status = 'in_progress';
    await db
      .from('tournaments')
      .update({ status: 'in_progress', updated_at: new Date().toISOString() })
      .eq('id', tournament.id);
  }

  return { hasPlayedMatches, hasUnfinishedMatches, currentPhaseIndex };
}

/** Resolves all divisions in the umbrella (root tournament and its children). */
export async function findTournamentDivisions(
  db: Db,
  tournament: Pick<TournamentRow, 'id' | 'parent_tournament_id'>
): Promise<TournamentDivisionSummary[]> {
  const rootTournamentId = tournament.parent_tournament_id || tournament.id;
  const { data } = await db
    .from('tournaments')
    .select('id, name, division_name, public_slug, is_consolation, status, assigned_boards, max_players, parent_tournament_id, requires_fee, entry_fee_amount')
    .or(`id.eq.${rootTournamentId},parent_tournament_id.eq.${rootTournamentId}`)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });

  return data ?? [];
}

export interface OrganizerVenueProfile {
  venue_name: string | null;
  full_name: string | null;
  address: string | null;
}

export async function loadOrganizerVenueProfile(
  db: Db,
  organizerId: string | null
): Promise<OrganizerVenueProfile | null> {
  if (!organizerId) return null;
  const { data } = await db
    .from('profiles')
    .select('venue_name, full_name, address')
    .eq('id', organizerId)
    .maybeSingle();
  return (data as OrganizerVenueProfile) ?? null;
}


export interface ClubRef {
  id: string;
  name: string;
  slug: string;
}

export async function loadClubRefs(db: Db, clubIds: (string | null | undefined)[]): Promise<Map<string, ClubRef>> {
  const ids = Array.from(new Set(clubIds.filter((id): id is string => Boolean(id))));
  if (ids.length === 0) return new Map();
  const { data } = await db.from('clubs').select('id, name, slug').in('id', ids);
  return new Map((data ?? []).map((club) => [club.id, club as ClubRef]));
}
