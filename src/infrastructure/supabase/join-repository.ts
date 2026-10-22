import type { JoinRepository } from '@/application/join/ports';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import { err, ok } from '@/lib/result';
import type { Db } from './match-mappers';

const UNIQUE_VIOLATION = '23505';

export function createJoinRepository(db: Db): JoinRepository {
  return {
    async findBySlug(slug) {
      const { data } = await db
        .from('tournaments')
        .select('id, status, max_players, is_private, password, require_password_for_registration, registration_fields, starts_at, check_in_deadline, allow_late_registration')
        .eq('public_slug', slug)
        .is('deleted_at', null)
        .single();
      return data
        ? {
            id: data.id,
            status: data.status,
            maxPlayers: data.max_players,
            isPrivate: data.is_private,
            password: data.password,
            requirePasswordForRegistration: data.require_password_for_registration ?? false,
            registrationFields: parseRegistrationFieldsJson(data.registration_fields),
            startsAt: data.starts_at,
            checkInDeadline: data.check_in_deadline,
            allowLateRegistration: data.allow_late_registration,
          }
        : null;
    },

    async countPlayers(tournamentId) {
      const { count } = await db
        .from('players')
        .select('id', { count: 'exact', head: true })
        .eq('tournament_id', tournamentId)
        .is('deleted_at', null);
      return count || 0;
    },

    async nicknameTaken(tournamentId, nickname, excludePlayerId) {
      let query = db
        .from('players')
        .select('id')
        .eq('tournament_id', tournamentId)
        .ilike('nickname', nickname)
        .is('deleted_at', null);

      if (excludePlayerId) {
        query = query.neq('id', excludePlayerId);
      }

      const { data } = await query.maybeSingle();
      return !!data;
    },

    async addPlayer(tournamentId, nickname, seedNumber, registrationData, userId) {
      const { data, error } = await db
        .from('players')
        .insert({
          tournament_id: tournamentId,
          nickname,
          user_id: userId ?? null,
          check_in_status: 'registered',
          checked_in: false,
          fee_paid: false,
          seed_number: seedNumber,
          registration_data: registrationData ?? {},
        })
        .select('id, nickname, seed_number, tournament_id, user_id, check_in_status, fee_paid, registration_data')
        .single();
      if (error || !data) {
        if (error?.code === UNIQUE_VIOLATION) {
          return err('invalid_input', `Nickname "${nickname}" is already registered in this tournament.`);
        }
        return err('unexpected', error?.message || 'Failed to join tournament.');
      }
      return ok({
        id: data.id,
        nickname: data.nickname,
        seed_number: data.seed_number,
        tournament_id: data.tournament_id,
        user_id: data.user_id,
        check_in_status: data.check_in_status,
        fee_paid: data.fee_paid,
        registration_data: data.registration_data as Record<string, string | number | boolean> | null,
      });
    },

    async updatePlayer(tournamentId, playerId, nickname, registrationData) {
      const { data, error } = await db
        .from('players')
        .update({
          nickname,
          ...(registrationData !== undefined ? { registration_data: registrationData } : {}),
        })
        .eq('id', playerId)
        .eq('tournament_id', tournamentId)
        .is('deleted_at', null)
        .select('id, nickname, seed_number, tournament_id, user_id, check_in_status, fee_paid, registration_data')
        .single();
      if (error || !data) {
        if (error?.code === UNIQUE_VIOLATION) {
          return err('invalid_input', `Nickname "${nickname}" is already registered in this tournament.`);
        }
        return err('unexpected', error?.message || 'Failed to update player registration.');
      }
      return ok({
        id: data.id,
        nickname: data.nickname,
        seed_number: data.seed_number,
        tournament_id: data.tournament_id,
        user_id: data.user_id,
        check_in_status: data.check_in_status,
        fee_paid: data.fee_paid,
        registration_data: data.registration_data as Record<string, string | number | boolean> | null,
      });
    },

    async removePlayer(tournamentId, playerId) {
      // Soft delete player so they can be restored via Undo or Removed Players drawer
      const { error } = await db
        .from('players')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', playerId)
        .eq('tournament_id', tournamentId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },
  };
}
