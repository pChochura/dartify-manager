import type { JoinRepository } from '@/application/join/ports';
import { err, ok } from '@/lib/result';
import type { Db } from './match-mappers';

const UNIQUE_VIOLATION = '23505';

export function createJoinRepository(db: Db): JoinRepository {
  return {
    async findBySlug(slug) {
      const { data } = await db
        .from('tournaments')
        .select('id, status, max_players, is_private, password')
        .eq('public_slug', slug)
        .single();
      return data
        ? {
            id: data.id,
            status: data.status,
            maxPlayers: data.max_players,
            isPrivate: data.is_private,
            password: data.password,
          }
        : null;
    },

    async countPlayers(tournamentId) {
      const { count } = await db.from('players').select('id', { count: 'exact', head: true }).eq('tournament_id', tournamentId);
      return count || 0;
    },

    async nicknameTaken(tournamentId, nickname) {
      const { data } = await db
        .from('players')
        .select('id')
        .eq('tournament_id', tournamentId)
        .ilike('nickname', nickname)
        .maybeSingle();
      return !!data;
    },

    async addPlayer(tournamentId, nickname, seedNumber) {
      const { data, error } = await db
        .from('players')
        .insert({ tournament_id: tournamentId, nickname, checked_in: true, seed_number: seedNumber })
        .select('id, nickname, seed_number, tournament_id')
        .single();
      if (error || !data) {
        if (error?.code === UNIQUE_VIOLATION) {
          return err('invalid_input', `Nickname "${nickname}" is already registered in this tournament.`);
        }
        return err('unexpected', error?.message || 'Failed to join tournament.');
      }
      return ok(data);
    },

    async removePlayer(tournamentId, playerId) {
      const { error } = await db.from('players').delete().eq('id', playerId).eq('tournament_id', tournamentId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },
  };
}
