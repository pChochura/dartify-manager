import type { JoinRepository } from '@/application/join/ports';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import { err, ok } from '@/lib/result';
import type { Database, Json } from '@/types/database';
import type { Db } from './match-mappers';

type PlayerUpdate = Database['public']['Tables']['players']['Update'];

const UNIQUE_VIOLATION = '23505';

export function createJoinRepository(db: Db): JoinRepository {
  return {
    async findBySlug(slug) {
      const { data } = await db
        .from('tournaments')
        .select('id, status, max_players, is_private, is_draft, password, require_password_for_registration, registration_fields, starts_at, check_in_deadline, allow_late_registration, team_format, doubles_registration_mode')
        .eq('public_slug', slug)
        .is('deleted_at', null)
        .single();
      return data
        ? {
            id: data.id,
            status: data.status,
            maxPlayers: data.max_players,
            isDraft: Boolean(data.is_draft),
            isPrivate: data.is_private,
            password: data.password,
            requirePasswordForRegistration: data.require_password_for_registration ?? false,
            registrationFields: parseRegistrationFieldsJson(data.registration_fields),
            startsAt: data.starts_at,
            checkInDeadline: data.check_in_deadline,
            allowLateRegistration: data.allow_late_registration,
            teamFormat: (data.team_format as 'singles' | 'doubles') ?? 'singles',
            doublesRegistrationMode:
              (data.doubles_registration_mode as 'pairs_only' | 'open_individuals') ?? 'pairs_only',
          }
        : null;
    },

    async countPlayers(tournamentId, filterMode = 'all') {
      if (filterMode === 'player_slots') {
        const { data } = await db
          .from('players')
          .select('is_unpaired')
          .eq('tournament_id', tournamentId)
          .is('deleted_at', null);

        if (!data) return 0;
        return data.reduce((sum, p) => sum + (p.is_unpaired ? 1 : 2), 0);
      }

      let query = db
        .from('players')
        .select('id', { count: 'exact', head: true })
        .eq('tournament_id', tournamentId)
        .is('deleted_at', null);

      if (filterMode === 'complete_only') {
        query = query.or('is_unpaired.eq.false,is_unpaired.is.null');
      }

      const { count } = await query;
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

    async addPlayer(tournamentId, nickname, seedNumber, registrationData, userId, extra) {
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
          team_name: extra?.teamName ?? null,
          team_player1_name: extra?.teamPlayer1Name ?? null,
          team_player2_name: extra?.teamPlayer2Name ?? null,
          team_player1_user_id: extra?.teamPlayer1UserId ?? null,
          team_player2_user_id: extra?.teamPlayer2UserId ?? null,
          is_unpaired: Boolean(extra?.isUnpaired),
        })
        .select('id, nickname, seed_number, tournament_id, user_id, check_in_status, fee_paid, registration_data, team_name, team_player1_name, team_player2_name, is_unpaired')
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
        team_name: data.team_name,
        team_player1_name: data.team_player1_name,
        team_player2_name: data.team_player2_name,
        is_unpaired: data.is_unpaired,
      });
    },

    async syncProfileIdentity(userId, identity) {
      await db
        .from('profiles')
        .update({ full_name: identity.fullName, nickname: identity.nickname ?? identity.fullName })
        .eq('id', userId);
    },

    async updatePlayer(tournamentId, playerId, nickname, registrationData, extra) {
      const updates: PlayerUpdate = { nickname };
      if (registrationData !== undefined) updates.registration_data = registrationData as Json;
      if (extra?.teamName !== undefined) updates.team_name = extra.teamName;
      if (extra?.teamPlayer1Name !== undefined) updates.team_player1_name = extra.teamPlayer1Name;
      if (extra?.teamPlayer2Name !== undefined) updates.team_player2_name = extra.teamPlayer2Name;

      const { data, error } = await db
        .from('players')
        .update(updates)
        .eq('id', playerId)
        .eq('tournament_id', tournamentId)
        .is('deleted_at', null)
        .select('id, nickname, seed_number, tournament_id, user_id, check_in_status, fee_paid, registration_data, team_name, team_player1_name, team_player2_name, is_unpaired')
        .maybeSingle();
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
        team_name: data.team_name,
        team_player1_name: data.team_player1_name,
        team_player2_name: data.team_player2_name,
        is_unpaired: data.is_unpaired,
      });
    },

    async removePlayer(tournamentId, playerId) {
      // Soft delete player so they can be restored via Undo or Removed Players drawer
      const { data, error } = await db
        .from('players')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', playerId)
        .eq('tournament_id', tournamentId)
        .select('id');
      if (error) return err('unexpected', error.message);
      if (!data || data.length === 0) {
        // Fallback to hard delete if soft delete had no matching row or was prevented
        const { error: delErr } = await db
          .from('players')
          .delete()
          .eq('id', playerId)
          .eq('tournament_id', tournamentId);
        if (delErr) return err('unexpected', delErr.message);
      }
      return ok(true as const);
    },

    async checkTournamentsActiveStatus(queries) {
      if (!queries || queries.length === 0) return [];

      const rawIds = queries.map((q) => q.tournamentId).filter(Boolean);
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const uuidIds = rawIds.filter((id) => uuidPattern.test(id));
      const slugIds = rawIds.filter((id) => !uuidPattern.test(id));

      const foundTournaments: Array<{
        id: string;
        name: string;
        public_slug: string;
        status: string;
        deleted_at: string | null;
      }> = [];

      if (uuidIds.length > 0) {
        const { data: byId } = await db
          .from('tournaments')
          .select('id, name, public_slug, status, deleted_at')
          .in('id', uuidIds);
        if (byId) foundTournaments.push(...byId);
      }

      if (slugIds.length > 0) {
        const { data: bySlug } = await db
          .from('tournaments')
          .select('id, name, public_slug, status, deleted_at')
          .in('public_slug', slugIds);
        if (bySlug) foundTournaments.push(...bySlug);
      }

      const tournMap = new Map<string, (typeof foundTournaments)[0]>();
      for (const t of foundTournaments) {
        tournMap.set(t.id, t);
        if (t.public_slug) tournMap.set(t.public_slug, t);
      }

      // Check player active presence if specified
      const playerQueries = queries.filter((q) => q.playerId && uuidPattern.test(q.playerId));
      let activePlayerSet = new Set<string>();
      if (playerQueries.length > 0) {
        const playerIds = Array.from(new Set(playerQueries.map((q) => q.playerId!)));
        const { data: players } = await db
          .from('players')
          .select('id, tournament_id, deleted_at')
          .in('id', playerIds)
          .is('deleted_at', null);

        activePlayerSet = new Set((players ?? []).map((p) => `${p.tournament_id}:${p.id}`));
      }

      return queries.map((q) => {
        const t = tournMap.get(q.tournamentId);
        if (!t || t.deleted_at !== null) {
          return {
            tournamentId: q.tournamentId,
            isActive: false,
            status: 'not_found' as const,
          };
        }

        if (t.status === 'completed' || t.status === 'trashed' || t.status === 'cancelled') {
          return {
            tournamentId: q.tournamentId,
            isActive: false,
            status: t.status as 'completed' | 'trashed' | 'cancelled',
            actualStatus: t.status,
            tournamentName: t.name,
            tournamentSlug: t.public_slug,
          };
        }

        if (q.playerId && !activePlayerSet.has(`${t.id}:${q.playerId}`)) {
          return {
            tournamentId: q.tournamentId,
            isActive: false,
            status: 'not_found' as const,
            actualStatus: t.status,
            tournamentName: t.name,
            tournamentSlug: t.public_slug,
          };
        }

        return {
          tournamentId: q.tournamentId,
          isActive: true,
          status: 'active' as const,
          actualStatus: t.status,
          tournamentName: t.name,
          tournamentSlug: t.public_slug,
        };
      });
    },
  };
}
