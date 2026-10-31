import type { BoardRow, MatchRow, PlayerRow, ThrowRow, TournamentRow } from '@/types/rows';
import type { Db } from '../match-mappers';

export interface MatchContext {
  match: MatchRow;
  tournament: TournamentRow;
  player1: PlayerRow | null;
  player2: PlayerRow | null;
  referee?: PlayerRow | null;
  throws: ThrowRow[];
  tournamentMatches?: MatchRow[];
  tournamentPlayers?: PlayerRow[];
  tournamentBoards?: BoardRow[];
}

async function loadPlayersForMatch(db: Db, match: MatchRow) {
  const playerIds = [match.player1_id, match.player2_id, match.referee_id].filter(Boolean) as string[];
  if (playerIds.length === 0) return { player1: null, player2: null, referee: null };
  const { data: players } = await db.from('players').select('*').in('id', playerIds);
  return {
    player1: players?.find((p) => p.id === match.player1_id) ?? null,
    player2: players?.find((p) => p.id === match.player2_id) ?? null,
    referee: players?.find((p) => p.id === match.referee_id) ?? null,
  };
}

async function loadThrows(db: Db, matchId: string): Promise<ThrowRow[]> {
  const { data } = await db
    .from('throws')
    .select('*')
    .eq('match_id', matchId)
    .order('created_at', { ascending: false });
  return data ?? [];
}

/** Loads all recorded throws for a match in chronological order. */
export async function loadMatchThrows(db: Db, matchId: string): Promise<ThrowRow[]> {
  const { data } = await db
    .from('throws')
    .select('*')
    .eq('match_id', matchId)
    .order('created_at', { ascending: true });
  return data ?? [];
}

export type ScorerViewResult =
  | { status: 'match_not_found' }
  | { status: 'tournament_not_found' }
  | { status: 'ok'; context: MatchContext; board: BoardRow | null };

/** Everything the scorer screen needs to render one match. */
export async function loadScorerView(db: Db, matchId: string): Promise<ScorerViewResult> {
  const { data: match } = await db.from('matches').select('*').eq('id', matchId).single();
  if (!match) return { status: 'match_not_found' };

  const { data: tournament } = await db.from('tournaments').select('*').eq('id', match.tournament_id).single();
  if (!tournament) return { status: 'tournament_not_found' };

  const { player1, player2, referee } = await loadPlayersForMatch(db, match);

  let board: BoardRow | null = null;
  if (match.board_id) {
    const { data } = await db.from('boards').select('*').eq('id', match.board_id).single();
    board = data ?? null;
  }

  const [matchesRes, playersRes, boardsRes] = await Promise.all([
    db.from('matches').select('*').eq('tournament_id', tournament.id).order('round', { ascending: true }).order('match_order', { ascending: true }),
    db.from('players').select('*').eq('tournament_id', tournament.id),
    db.from('boards').select('*').eq('tournament_id', tournament.id),
  ]);
  const tournamentMatches: MatchRow[] = matchesRes.data ?? [];
  const tournamentPlayers: PlayerRow[] = playersRes.data ?? [];
  const tournamentBoards: BoardRow[] = boardsRes.data ?? [];

  return {
    status: 'ok',
    board,
    context: {
      match,
      tournament,
      player1,
      player2,
      referee,
      throws: await loadThrows(db, matchId),
      tournamentMatches,
      tournamentPlayers,
      tournamentBoards,
    },
  };
}

export type BoardStationViewResult =
  | { status: 'board_not_found' }
  | { status: 'tournament_not_found' }
  | {
      status: 'ok';
      board: BoardRow;
      tournament: TournamentRow;
      match: MatchRow | null;
      player1: PlayerRow | null;
      player2: PlayerRow | null;
      referee?: PlayerRow | null;
      throws: ThrowRow[];
      tournamentMatches?: MatchRow[];
      tournamentPlayers?: PlayerRow[];
      tournamentBoards?: BoardRow[];
    };

/** Board, its tournament and the match currently assigned to it (falling back to an active one). */
export async function loadBoardStationView(db: Db, boardId: string): Promise<BoardStationViewResult> {
  const { data: board } = await db.from('boards').select('*').eq('id', boardId).single();
  if (!board) return { status: 'board_not_found' };

  const { data: tournament } = await db.from('tournaments').select('*').eq('id', board.tournament_id).single();
  if (!tournament) return { status: 'tournament_not_found' };

  const [matchesRes, playersRes, boardsRes] = await Promise.all([
    db.from('matches').select('*').eq('tournament_id', tournament.id).order('round', { ascending: true }).order('match_order', { ascending: true }),
    db.from('players').select('*').eq('tournament_id', tournament.id),
    db.from('boards').select('*').eq('tournament_id', tournament.id),
  ]);
  const tournamentMatches: MatchRow[] = matchesRes.data ?? [];
  const tournamentPlayers: PlayerRow[] = playersRes.data ?? [];
  const tournamentBoards: BoardRow[] = boardsRes.data ?? [];

  let match: MatchRow | null = null;
  if (board.current_match_id) {
    const { data } = await db.from('matches').select('*').eq('id', board.current_match_id).single();
    if (data && (data.status === 'in_progress' || data.status === 'calling' || data.status === 'completed')) {
      match = data;
    }
  }
  if (!match) {
    const { data } = await db
      .from('matches')
      .select('*')
      .eq('board_id', board.id)
      .in('status', ['calling', 'in_progress', 'completed'])
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      match = data;
    }
  }

  // Fallback to active/calling match in already-fetched tournamentMatches
  if (!match && tournamentMatches.length > 0) {
    match =
      tournamentMatches.find(
        (m) =>
          (m.id === board.current_match_id || m.board_id === board.id) &&
          (m.status === 'calling' || m.status === 'in_progress' || m.status === 'completed')
      ) ?? null;
  }

  // Fallback for multi-division tournaments sharing physical board numbers
  if (!match) {
    const rootId = tournament.parent_tournament_id || tournament.id;
    const { data: familyTournaments } = await db
      .from('tournaments')
      .select('id')
      .or(`id.eq.${rootId},parent_tournament_id.eq.${rootId}`);

    if (familyTournaments && familyTournaments.length > 0) {
      const familyIds = familyTournaments.map((t) => t.id);
      const { data: sisterBoards } = await db
        .from('boards')
        .select('id, current_match_id')
        .in('tournament_id', familyIds)
        .eq('board_number', board.board_number);

      if (sisterBoards && sisterBoards.length > 0) {
        const sisterMatchIds = sisterBoards
          .map((b) => b.current_match_id)
          .filter((id): id is string => Boolean(id));

        if (sisterMatchIds.length > 0) {
          const { data: sisterMatch } = await db
            .from('matches')
            .select('*')
            .in('id', sisterMatchIds)
            .in('status', ['calling', 'in_progress', 'completed'])
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (sisterMatch) match = sisterMatch;
        }

        if (!match) {
          const sisterBoardIds = sisterBoards.map((b) => b.id);
          const { data: sisterMatch } = await db
            .from('matches')
            .select('*')
            .in('board_id', sisterBoardIds)
            .in('status', ['calling', 'in_progress', 'completed'])
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (sisterMatch) match = sisterMatch;
        }
      }
    }
  }

  if (!match) {
    return {
      status: 'ok',
      board,
      tournament,
      match: null,
      player1: null,
      player2: null,
      referee: null,
      throws: [],
      tournamentMatches,
      tournamentPlayers,
      tournamentBoards,
    };
  }

  const { player1, player2, referee } = await loadPlayersForMatch(db, match);
  return {
    status: 'ok',
    board,
    tournament,
    match,
    player1,
    player2,
    referee,
    throws: await loadThrows(db, match.id),
    tournamentMatches,
    tournamentPlayers,
    tournamentBoards,
  };
}
