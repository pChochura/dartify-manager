import type { AdRow, BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import { assignIdleBoardsToQueuedMatches } from '../tournament-engine';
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
  const { data } = await db.from('tournaments').select('*').eq(column, idOrSlug).maybeSingle();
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
 * Players, boards and matches for a tournament screen. Dispatches queued matches to idle boards
 * first and provisions missing boards on demand.
 */
export async function loadTournamentLiveData(db: Db, tournament: TournamentRow): Promise<TournamentLiveData> {
  if (tournament.status === 'in_progress') {
    await assignIdleBoardsToQueuedMatches(db, tournament.id);
  }

  const { data: players } = await db
    .from('players')
    .select('*')
    .eq('tournament_id', tournament.id)
    .order('created_at', { ascending: true });

  const boards = await loadBoardsProvisioningIfMissing(db, tournament);

  const { data: matches } = await db
    .from('matches')
    .select('*')
    .eq('tournament_id', tournament.id)
    .order('round', { ascending: true })
    .order('match_order', { ascending: true });

  return { players: players ?? [], boards, matches: matches ?? [] };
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
