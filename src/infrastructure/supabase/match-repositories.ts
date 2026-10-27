import type { Clock, MatchCompletionService, MatchDeps, MatchRepository, ThrowRepository } from '@/application/match/ports';
import { completeMatchAndAdvance, reopenMatchResult } from '@/infrastructure/supabase/tournament-engine';
import {
  matchFromRow,
  matchPatchToRow,
  newThrowToInsert,
  throwFromRow,
  type Db,
} from './match-mappers';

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
      const { data } = await db.from('matches').update(matchPatchToRow(patch)).eq('id', matchId).select('*').single();
      return data ? matchFromRow(data) : null;
    },

    async activateBoard(boardId) {
      await db.from('boards').update({ status: 'active', updated_at: new Date().toISOString() }).eq('id', boardId);
    },
  };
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
      const { data, error } = await db.from('throws').insert(newThrowToInsert(newThrow)).select('*').single();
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
