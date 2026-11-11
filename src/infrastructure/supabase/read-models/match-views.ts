import type { BoardRow, MatchRow, PlayerRow, ThrowRow, TournamentRow } from '@/types/rows';
import type { Db } from '../match-mappers';
import { NakkaHttpClient } from '@/infrastructure/integrations/nakka/client';
import { mapNakkaMatchDetailToTurns } from '@/domain/integrations/nakka/mapper';
import { deriveScoreFromThrows } from '@/domain/integrations/nakka/score-derivation';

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

/** Loads all recorded throws for a match in chronological order, automatically hydrating from Nakka if needed. */
export async function loadMatchThrows(db: Db, matchId: string): Promise<ThrowRow[]> {
  return await hydrateNakkaThrowsIfMissing(db, matchId);
}

/**
 * Automatically hydrates Nakka turn-by-turn throws if a match is linked to Nakka (via active_station_name: nakka:{tmid})
 * and does not yet have throws stored in Dartify database.
 */
export async function hydrateNakkaThrowsIfMissing(
  db: Db,
  matchId: string,
  providedMatch?: MatchRow | null
): Promise<ThrowRow[]> {
  let throws = await loadThrows(db, matchId);
  if (throws.length > 0) return throws;

  let match = providedMatch;
  if (!match) {
    const { data } = await db.from('matches').select('*').eq('id', matchId).maybeSingle();
    match = data ?? null;
  }
  if (!match || !match.player1_id || !match.player2_id) return throws;

  // 1. Direct match with Nakka tmid
  let tmid = match.active_station_name?.startsWith('nakka:')
    ? match.active_station_name.replace(/^nakka:/, '')
    : null;

  // 2. Self-healing fallback: if active_station_name is missing, try to find tmid from tournament's sister nakka matches
  if (!tmid && match.tournament_id) {
    try {
      const { data: sisterMatches } = await db
        .from('matches')
        .select('active_station_name')
        .eq('tournament_id', match.tournament_id)
        .like('active_station_name', 'nakka:%')
        .limit(1);

      const sisterToken = sisterMatches?.[0]?.active_station_name;
      const tdidMatch = sisterToken?.match(/^nakka:(t_[a-zA-Z0-9]+_[0-9]+)/);
      if (tdidMatch) {
        const tdid = tdidMatch[1];
        const client = new NakkaHttpClient();
        const listRes = await client.fetchTournamentMatchList(tdid);
        if (listRes.ok) {
          const { data: matchPlayers } = await db
            .from('players')
            .select('id, nickname')
            .in('id', [match.player1_id, match.player2_id]);

          const p1 = matchPlayers?.find((p) => p.id === match!.player1_id);
          const p2 = matchPlayers?.find((p) => p.id === match!.player2_id);

          const found = listRes.value.find((hist) => {
            const byName =
              (p1 && p2 && hist.p1name === p1.nickname && hist.p2name === p2.nickname) ||
              (p1 && p2 && hist.p1name === p2.nickname && hist.p2name === p1.nickname);
            const byGroup =
              match!.group_number !== null &&
              hist.tmid.includes(`_rr_${match!.group_number - 1}_`);
            return byName || byGroup;
          });

          if (found?.tmid) {
            tmid = found.tmid;
            await db
              .from('matches')
              .update({ active_station_name: `nakka:${tmid}` })
              .eq('id', match.id);
          }
        }
      }
    } catch (err) {
      console.error('Self-healing Nakka match lookup failed:', err);
    }
  }

  if (!tmid) return throws;

  try {
    const client = new NakkaHttpClient();
    const detailRes = await client.fetchMatchDetail(tmid);
    if (detailRes.ok) {
      const mappedRes = mapNakkaMatchDetailToTurns(detailRes.value, {
        matchId: match.id,
        player1Id: match.player1_id,
        player2Id: match.player2_id,
      });
      if (mappedRes.ok && mappedRes.value.turns.length > 0) {
        const { turns } = mappedRes.value;
        const baseTime = Date.now();
        const rowsToInsert = turns.map((t, idx) => ({
          id: crypto.randomUUID(),
          match_id: match.id,
          leg_number: t.legNumber,
          round_number: t.roundNumber,
          player_id: t.playerId,
          points_scored: t.pointsScored,
          score_before: t.scoreBefore,
          score_after: t.scoreAfter,
          is_bust: t.isBust,
          thrower_slot: t.throwerSlot,
          created_at: new Date(baseTime + idx * 100).toISOString(),
        }));
        await db.from('throws').insert(rowsToInsert);
        throws = await loadThrows(db, matchId);

        // Reconcile match row legs and status using derived score
        const derived = deriveScoreFromThrows(turns, {
          player1Id: match.player1_id,
          player2Id: match.player2_id,
          legsToWin: match.legs_to_win || 3,
          knownP1Legs: match.player1_legs_won ?? 0,
          knownP2Legs: match.player2_legs_won ?? 0,
        });

        if (derived.player1Legs > (match.player1_legs_won ?? 0) || derived.player2Legs > (match.player2_legs_won ?? 0) || derived.isComplete) {
          await db
            .from('matches')
            .update({
              player1_legs_won: derived.player1Legs,
              player2_legs_won: derived.player2Legs,
              status: derived.status,
              winner_id: derived.winnerId ?? match.winner_id,
              current_leg: derived.currentLeg,
              updated_at: new Date().toISOString(),
            })
            .eq('id', match.id);
        }
      }
    }
  } catch (e) {
    console.error('Failed to auto-hydrate Nakka match throws:', e);
  }

  return throws;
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

  const throws = await hydrateNakkaThrowsIfMissing(db, matchId, match);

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
      throws,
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
