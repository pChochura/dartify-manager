import type { Clock, MatchCompletionService, MatchDeps, MatchRepository, ThrowRepository } from '@/application/match/ports';
import { completeMatchAndAdvance, reopenMatchResult } from '@/infrastructure/supabase/tournament-engine';
import {
  matchFromRow,
  matchPatchToRow,
  newThrowToInsert,
  throwFromRow,
  throwToRow,
  type Db,
} from './match-mappers';
import { insertSingleThrowSafely, upsertThrowsSafely } from './throws-writes';
import type { ThrowRow } from '@/types/rows';

export function createMatchRepository(db: Db): MatchRepository {
  return {
    async findWithTournamentDefaults(matchId) {
      const { data: match } = await db.from('matches').select('*').eq('id', matchId).single();
      if (!match) return null;

      const { data: tournament } = await db
        .from('tournaments')
        .select('game_mode, legs_to_win, max_turns_per_leg, who_starts_resolver, team_format, doubles_rotation_mode')
        .eq('id', match.tournament_id)
        .single();
      if (!tournament) return null;

      return {
        match: matchFromRow(match),
        tournamentGameMode: tournament.game_mode,
        tournamentLegsToWin: tournament.legs_to_win,
        tournamentMaxTurnsPerLeg: tournament.max_turns_per_leg,
        tournamentWhoStartsResolver: tournament.who_starts_resolver,
        tournamentTeamFormat: (tournament.team_format as 'singles' | 'doubles') ?? 'singles',
        tournamentDoublesRotationMode:
          (tournament.doubles_rotation_mode as 'leg_reset' | 'continuous') ?? 'leg_reset',
      };
    },

    async findById(matchId) {
      const { data } = await db.from('matches').select('*').eq('id', matchId).single();
      return data ? matchFromRow(data) : null;
    },

    async update(matchId, patch) {
      const { data, error } = await db.from('matches').update(matchPatchToRow(patch)).eq('id', matchId).select('*').single();
      if (error) {
        console.error('Failed to update match in Supabase:', error);
        throw new Error(`Match update failed: ${error.message}`);
      }
      return data ? matchFromRow(data) : null;
    },

    async activateBoard(boardId, currentMatchId) {
      const payload: { status: string; updated_at: string; current_match_id?: string } = {
        status: 'active',
        updated_at: new Date().toISOString(),
      };
      if (currentMatchId) {
        payload.current_match_id = currentMatchId;
      }
      const { error } = await db.from('boards').update(payload).eq('id', boardId);
      if (error) {
        console.error('Failed to activate board in Supabase:', error);
        throw new Error(`Board activation failed: ${error.message}`);
      }
    },
  };
}

/** Whether writing `next` would change the stored row. Omitted optional columns are left as stored. */
function isThrowRowChanged(stored: ThrowRow, next: ThrowRow): boolean {
  return (Object.keys(next) as Array<keyof ThrowRow>).some((column) => {
    if (next[column] === undefined) return false;
    // Postgres formats timestamps differently from the station's ISO strings
    if (column === 'created_at') return Date.parse(stored.created_at ?? '') !== Date.parse(next.created_at ?? '');
    return stored[column] !== next[column];
  });
}

export function createThrowRepository(db: Db): ThrowRepository {
  return {
    async countInLeg(matchId, legNumber) {
      const { count } = await db
        .from('throws')
        .select('id', { count: 'exact', head: true })
        .eq('match_id', matchId)
        .eq('leg_number', legNumber);
      return count || 0;
    },

    async findLast(matchId) {
      const { data } = await db
        .from('throws')
        .select('*')
        .eq('match_id', matchId)
        .order('leg_number', { ascending: false })
        .order('round_number', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      return data ? throwFromRow(data) : null;
    },

    async findLastScoreAfterInLeg(matchId, legNumber, playerId) {
      const { data } = await db
        .from('throws')
        .select('score_after')
        .eq('match_id', matchId)
        .eq('leg_number', legNumber)
        .eq('player_id', playerId)
        .order('round_number', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      return data ? data.score_after : null;
    },

    async listByMatch(matchId) {
      const { data } = await db
        .from('throws')
        .select('*')
        .eq('match_id', matchId)
        .order('created_at', { ascending: true });
      return (data || []).map(throwFromRow);
    },

    async insert(newThrow) {
      const { data, error } = await insertSingleThrowSafely(db, newThrowToInsert(newThrow));
      if (error) console.error('Error recording throw:', error);
      return data ? throwFromRow(data) : null;
    },

    async update(throwId, patch) {
      const { data, error } = await db
        .from('throws')
        .update({
          score_before: patch.scoreBefore,
          points_scored: patch.pointsScored,
          score_after: patch.scoreAfter,
        })
        .eq('id', throwId)
        .select('id');
      if (error) throw new Error(error.message);
      // RLS rejects updates silently by returning no rows
      if (!data || data.length === 0) throw new Error('Could not update the throw.');
    },

    async delete(throwId) {
      await db.from('throws').delete().eq('id', throwId);
    },

    async bulkSync(matchId, throws) {
      if (throws.length === 0) {
        await db.from('throws').delete().eq('match_id', matchId);
        return;
      }

      const rows = throws.map(throwToRow);
      const { data: storedRows, error: readError } = await db.from('throws').select('*').eq('match_id', matchId);
      if (readError) {
        console.error('Error in bulkSync throws read:', readError);
        throw new Error(readError.message);
      }

      // Stations send the full history on every visit: write only what differs, since each written
      // row costs WAL and a realtime event for every subscriber.
      const storedById = new Map((storedRows ?? []).map((row) => [row.id, row as ThrowRow]));
      const changedRows = rows.filter((row) => {
        const storedRow = storedById.get(row.id);
        return !storedRow || isThrowRowChanged(storedRow, row);
      });
      const { error: upsertError } = await upsertThrowsSafely(db, changedRows);
      if (upsertError) {
        console.error('Error in bulkSync throws upsert:', upsertError);
        throw new Error(upsertError.message);
      }

      const keepIds = throws.map((t) => t.id);
      if (keepIds.length > 0) {
        // Prune any throws belonging to this match that were deleted/undone on the station
        const { error: deleteError } = await db
          .from('throws')
          .delete()
          .eq('match_id', matchId)
          .not('id', 'in', `(${keepIds.join(',')})`);
        if (deleteError) {
          console.error('Error in bulkSync throws prune:', deleteError);
          throw new Error(deleteError.message);
        }
      }
    },
  };
}

export function createMatchCompletionService(db: Db): MatchCompletionService {
  return {
    async complete({ tournamentId, matchId, winnerId, player1LegsWon, player2LegsWon }) {
      const result = await completeMatchAndAdvance(db, tournamentId, matchId, winnerId, {
        status: 'completed',
        player1LegsWon,
        player2LegsWon,
      });
      return { error: result.error };
    },
    async reopen(tournamentId, matchId) {
      const result = await reopenMatchResult(db, tournamentId, matchId);
      return { error: result.error };
    },
  };
}

export const systemClock: Clock = { now: () => new Date().toISOString() };

export function createMatchDeps(db: Db): MatchDeps {
  return {
    matches: createMatchRepository(db),
    throws: createThrowRepository(db),
    completion: createMatchCompletionService(db),
    clock: systemClock,
  };
}
