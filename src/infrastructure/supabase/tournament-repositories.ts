import type {
  BoardDistributor,
  BoardRepository,
  MatchAdminRepository,
  MatchSnapshot,
  PlayerRepository,
  TournamentDeps,
  TournamentRepository,
} from '@/application/tournament/ports';
import { err, ok } from '@/lib/result';
import {
  parseTournamentPhases,
  serializeTournamentPhases,
  createDefaultTournamentPhases,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import type { Db } from './match-mappers';
import type { Database, Json } from '@/types/database';
import { assignIdleBoardsToQueuedMatches } from './tournament-engine';

type PlayerUpdate = Database['public']['Tables']['players']['Update'];

const UNIQUE_VIOLATION = '23505';

const generatePin = () => String(Math.floor(1000 + Math.random() * 9000));

export function createTournamentRepository(db: Db): TournamentRepository {
  return {
    async slugExists(slug) {
      const { data } = await db.from('tournaments').select('id').eq('public_slug', slug).maybeSingle();
      return !!data;
    },

    async create(input) {
      const { data, error } = await db
        .from('tournaments')
        .insert({
          organizer_id: input.organizerId,
          name: input.name,
          public_slug: input.slug,
          game_mode: input.gameMode,
          bracket_type: input.phases[0].format,
          boards_count: input.boardsCount,
          max_players: input.maxPlayers,
          legs_to_win: input.legsToWin,
          phases: serializeTournamentPhases(input.phases),
          is_private: input.isPrivate,
          password: input.password,
          has_group_referees: input.hasGroupReferees,
          registration_fields: (input.registrationFields ?? []) as unknown as Json,
          status: 'open',
          auto_assign_boards: true,
          board_dispatch_mode: 'dynamic',
          parent_tournament_id: input.parentTournamentId ?? null,
          division_name: input.divisionName ?? null,
          is_consolation: input.isConsolation ?? false,
          consolation_source_id: input.consolationSourceId ?? null,
          assigned_boards: input.assignedBoards ?? null,
          starts_at: input.startsAt ?? null,
          check_in_deadline: input.checkInDeadline ?? null,
          allow_late_registration: input.allowLateRegistration ?? false,
          require_password_for_registration: input.requirePasswordForRegistration ?? false,
          requires_fee: input.requiresFee ?? true,
          entry_fee_amount: input.entryFeeAmount ?? null,
          max_turns_per_leg: input.maxTurnsPerLeg ?? null,
          who_starts_resolver: input.whoStartsResolver ?? false,
          ask_darts_at_double: input.askDartsAtDouble ?? false,
          team_format: input.teamFormat ?? 'singles',
          doubles_registration_mode: input.doublesRegistrationMode ?? 'pairs_only',
          doubles_rotation_mode: input.doublesRotationMode ?? 'leg_reset',
          cloned_from_id: input.clonedFromId ?? null,
          club_id: input.clubId ?? null,
          is_draft: input.isDraft ?? false,
          league_season_id: input.leagueSeasonId ?? null,
          round_number: input.roundNumber ?? null,
        })
        .select()
        .single();
      if (error || !data) {
        console.error('Error creating tournament:', error);
        return err('unexpected', error?.message || 'Failed to create tournament. Please try again.');
      }
      return ok({ id: data.id });
    },

    async findOwned(tournamentId, ownerId) {
      const { data } = await db
        .from('tournaments')
        .select('id, status, max_players, team_format')
        .eq('id', tournamentId)
        .eq('organizer_id', ownerId)
        .single();
      return data
        ? {
            id: data.id,
            status: data.status,
            maxPlayers: data.max_players,
            teamFormat: (data.team_format as 'singles' | 'doubles') ?? 'singles',
          }
        : null;
    },

    async findSettings(tournamentId, ownerId) {
      const { data } = await db
        .from('tournaments')
        .select('*')
        .eq('id', tournamentId)
        .eq('organizer_id', ownerId)
        .single();
      if (!data) return null;

      const { data: boardRows } = await db
        .from('boards')
        .select('board_number')
        .eq('tournament_id', tournamentId)
        .order('board_number', { ascending: true });

      const boardNumbers =
        boardRows && boardRows.length > 0
          ? boardRows.map((b) => b.board_number)
          : (data.assigned_boards ?? undefined);

      const parsedPhases = parseTournamentPhases(data.phases);
      const phases = parsedPhases.length > 0
        ? parsedPhases
        : createDefaultTournamentPhases(
            (data.bracket_type as TournamentPhaseFormat) || 'single_elimination',
            data.max_players || 16
          );
      return {
        name: data.name,
        gameMode: data.game_mode,
        boardsCount: boardNumbers?.length || data.boards_count,
        boardNumbers: boardNumbers || undefined,
        assignedBoards: data.assigned_boards ?? (boardNumbers || null),
        maxPlayers: data.max_players,
        legsToWin: data.legs_to_win,
        phases,
        isPrivate: data.is_private,
        password: data.password,
        hasGroupReferees: data.has_group_referees ?? true,
        registrationFields: parseRegistrationFieldsJson(data.registration_fields),
        startsAt: data.starts_at ?? null,
        checkInDeadline: data.check_in_deadline ?? null,
        allowLateRegistration: data.allow_late_registration ?? false,
        requirePasswordForRegistration: data.require_password_for_registration ?? false,
        requiresFee: data.requires_fee ?? true,
        entryFeeAmount: data.entry_fee_amount ?? null,
        maxTurnsPerLeg: data.max_turns_per_leg ?? null,
        whoStartsResolver: data.who_starts_resolver ?? false,
        askDartsAtDouble: data.ask_darts_at_double ?? false,
        teamFormat: (data.team_format as 'singles' | 'doubles') ?? 'singles',
        doublesRegistrationMode:
          (data.doubles_registration_mode as 'pairs_only' | 'open_individuals') ?? 'pairs_only',
        doublesRotationMode: (data.doubles_rotation_mode as 'leg_reset' | 'continuous') ?? 'leg_reset',
        clonedFromId: data.cloned_from_id ?? null,
        clubId: data.club_id ?? null,
        isDraft: Boolean(data.is_draft),
      };
    },

    async updateSettings(tournamentId, ownerId, settings) {
      const { error } = await db
        .from('tournaments')
        .update({
          name: settings.name,
          game_mode: settings.gameMode,
          bracket_type: settings.phases[0].format,
          boards_count: settings.boardsCount,
          max_players: settings.maxPlayers,
          legs_to_win: settings.legsToWin,
          phases: serializeTournamentPhases(settings.phases),
          is_private: settings.isPrivate,
          password: settings.password,
          has_group_referees: settings.hasGroupReferees,
          registration_fields: (settings.registrationFields ?? []) as unknown as Json,
          starts_at: settings.startsAt ?? null,
          check_in_deadline: settings.checkInDeadline ?? null,
          allow_late_registration: settings.allowLateRegistration ?? false,
          require_password_for_registration: settings.requirePasswordForRegistration ?? false,
          requires_fee: settings.requiresFee ?? true,
          entry_fee_amount: settings.entryFeeAmount ?? null,
          max_turns_per_leg: settings.maxTurnsPerLeg ?? null,
          who_starts_resolver: settings.whoStartsResolver ?? false,
          ask_darts_at_double: settings.askDartsAtDouble ?? false,
          team_format: settings.teamFormat ?? 'singles',
          doubles_registration_mode: settings.doublesRegistrationMode ?? 'pairs_only',
          doubles_rotation_mode: settings.doublesRotationMode ?? 'leg_reset',
          club_id: settings.clubId ?? null,
          is_draft: settings.isDraft ?? false,
          updated_at: new Date().toISOString(),
        })
        .eq('id', tournamentId)
        .eq('organizer_id', ownerId);
      if (error) {
        console.error('Error updating tournament:', error);
        return err('unexpected', error.message);
      }
      return ok(true as const);
    },

    async reopen(tournamentId, ownerId) {
      const { error } = await db
        .from('tournaments')
        .update({ status: 'open', updated_at: new Date().toISOString() })
        .eq('id', tournamentId)
        .eq('organizer_id', ownerId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async setStatus(tournamentId, ownerId, status) {
      const { error } = await db
        .from('tournaments')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', tournamentId)
        .eq('organizer_id', ownerId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async delete(tournamentId, ownerId) {
      // Soft-delete to support reversible trash / 30-day restore
      // Also soft-delete all child divisions of this tournament
      const now = new Date().toISOString();
      const { error } = await db
        .from('tournaments')
        .update({ deleted_at: now })
        .or(`id.eq.${tournamentId},parent_tournament_id.eq.${tournamentId}`)
        .eq('organizer_id', ownerId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async restore(tournamentId, ownerId) {
      // Restore tournament and all associated child divisions
      const { error } = await db
        .from('tournaments')
        .update({ deleted_at: null })
        .or(`id.eq.${tournamentId},parent_tournament_id.eq.${tournamentId}`)
        .eq('organizer_id', ownerId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async permanentDelete(tournamentId, ownerId) {
      // Cascades to players, boards, matches and ads.
      const { error } = await db.from('tournaments').delete().eq('id', tournamentId).eq('organizer_id', ownerId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async updateLiveSettings(tournamentId, ownerId, settings) {
      const updates: Database['public']['Tables']['tournaments']['Update'] = {
        updated_at: new Date().toISOString(),
      };
      if (settings.name) updates.name = settings.name;
      if (settings.legsToWin !== undefined) updates.legs_to_win = settings.legsToWin;
      if (settings.password !== undefined) updates.password = settings.password;
      if (settings.autoAssignBoards !== undefined) updates.auto_assign_boards = settings.autoAssignBoards;
      if (settings.boardDispatchMode !== undefined) updates.board_dispatch_mode = settings.boardDispatchMode;
      if (settings.maxTurnsPerLeg !== undefined) updates.max_turns_per_leg = settings.maxTurnsPerLeg;
      if (settings.whoStartsResolver !== undefined) updates.who_starts_resolver = settings.whoStartsResolver;
      if (settings.askDartsAtDouble !== undefined) updates.ask_darts_at_double = settings.askDartsAtDouble;

      const { error } = await db
        .from('tournaments')
        .update(updates)
        .eq('id', tournamentId)
        .eq('organizer_id', ownerId);

      return error ? err('unexpected', error.message) : ok(true as const);
    },
  };
}

export function createBoardRepository(db: Db): BoardRepository {
  return {
    async create(tournamentId, boardNumbers) {
      const { error } = await db.from('boards').insert(
        boardNumbers.map((boardNumber) => ({
          tournament_id: tournamentId,
          board_number: boardNumber,
          status: 'idle',
          pin: generatePin(),
        }))
      );
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async count(tournamentId) {
      const { count } = await db.from('boards').select('id', { count: 'exact', head: true }).eq('tournament_id', tournamentId);
      return count || 0;
    },

    async removeAbove(tournamentId, boardNumber) {
      await db.from('boards').delete().eq('tournament_id', tournamentId).gt('board_number', boardNumber);
    },

    async resetAllToIdle(tournamentId) {
      await db
        .from('boards')
        .update({ status: 'idle', current_match_id: null, updated_at: new Date().toISOString() })
        .eq('tournament_id', tournamentId);
    },

    async setIdle(boardId) {
      await db
        .from('boards')
        .update({ status: 'idle', current_match_id: null, updated_at: new Date().toISOString() })
        .eq('id', boardId);
    },

    async activate(boardId, matchId) {
      await db
        .from('boards')
        .update({ status: 'active', current_match_id: matchId, updated_at: new Date().toISOString() })
        .eq('id', boardId);
    },

    async syncBoardNumbers(tournamentId, boardNumbers) {
      const { data: currentBoards, error: fetchErr } = await db
        .from('boards')
        .select('id, board_number')
        .eq('tournament_id', tournamentId);

      if (fetchErr) return err('unexpected', fetchErr.message);

      const existingNumbers = (currentBoards || []).map((b) => b.board_number);
      const toRemove = (currentBoards || []).filter((b) => !boardNumbers.includes(b.board_number));
      const toAdd = boardNumbers.filter((n) => !existingNumbers.includes(n));

      if (toRemove.length > 0) {
        const removeIds = toRemove.map((b) => b.id);
        const { error: delErr } = await db.from('boards').delete().in('id', removeIds);
        if (delErr) return err('unexpected', delErr.message);
      }

      if (toAdd.length > 0) {
        const { error: insErr } = await db.from('boards').insert(
          toAdd.map((boardNumber) => ({
            tournament_id: tournamentId,
            board_number: boardNumber,
            status: 'idle',
            pin: generatePin(),
          }))
        );
        if (insErr) return err('unexpected', insErr.message);
      }

      return ok(true as const);
    },

    async remove(boardId) {
      const { error } = await db.from('boards').delete().eq('id', boardId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async pause(boardId) {
      const { error } = await db
        .from('boards')
        .update({ status: 'paused', updated_at: new Date().toISOString() })
        .eq('id', boardId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async resume(boardId) {
      const { error } = await db
        .from('boards')
        .update({ status: 'idle', updated_at: new Date().toISOString() })
        .eq('id', boardId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },
  };
}

export function createPlayerRepository(db: Db): PlayerRepository {
  return {
    async count(tournamentId) {
      const { count } = await db.from('players').select('id', { count: 'exact', head: true }).eq('tournament_id', tournamentId).is('deleted_at', null);
      return count || 0;
    },

    async countSlots(tournamentId) {
      const { data } = await db.from('players').select('is_unpaired').eq('tournament_id', tournamentId).is('deleted_at', null);
      if (!data) return 0;
      return data.reduce((sum, p) => sum + (p.is_unpaired ? 1 : 2), 0);
    },

    async nicknames(tournamentId) {
      const { data } = await db.from('players').select('nickname').eq('tournament_id', tournamentId).is('deleted_at', null);
      return (data || []).map((p) => p.nickname);
    },

    async insert(tournamentId, nickname, seedNumber, extra) {
      const { data, error } = await db
        .from('players')
        .insert({
          tournament_id: tournamentId,
          nickname,
          check_in_status: 'registered',
          checked_in: false,
          fee_paid: false,
          seed_number: seedNumber,
          registration_data: {},
          team_name: extra?.teamName ?? null,
          team_player1_name: extra?.teamPlayer1Name ?? null,
          team_player2_name: extra?.teamPlayer2Name ?? null,
          team_player1_user_id: extra?.teamPlayer1UserId ?? null,
          team_player2_user_id: extra?.teamPlayer2UserId ?? null,
          is_unpaired: Boolean(extra?.isUnpaired),
        })
        .select()
        .single();
      if (error || !data) {
        if (error?.code === UNIQUE_VIOLATION) {
          return err('invalid_input', `Player with nickname "${nickname}" is already registered in this tournament.`);
        }
        return err('unexpected', error?.message || 'Failed to add player.');
      }
      return ok(data);
    },

    async insertMany(tournamentId, records) {
      const { error } = await db.from('players').insert(
        records.map((r) => ({
          tournament_id: tournamentId,
          nickname: r.nickname,
          check_in_status: 'registered',
          checked_in: false,
          fee_paid: false,
          seed_number: r.seedNumber,
          registration_data: {},
          team_name: r.extra?.teamName ?? null,
          team_player1_name: r.extra?.teamPlayer1Name ?? null,
          team_player2_name: r.extra?.teamPlayer2Name ?? null,
          team_player1_user_id: r.extra?.teamPlayer1UserId ?? null,
          team_player2_user_id: r.extra?.teamPlayer2UserId ?? null,
          is_unpaired: Boolean(r.extra?.isUnpaired),
        }))
      );
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async delete(tournamentId, playerId) {
      // Soft-delete to support instant undo toast and roster recovery
      const { error } = await db
        .from('players')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', playerId)
        .eq('tournament_id', tournamentId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async restore(tournamentId, playerId) {
      const { error } = await db
        .from('players')
        .update({ deleted_at: null })
        .eq('id', playerId)
        .eq('tournament_id', tournamentId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async updateCheckIn(tournamentId, playerId, checkInStatus, feePaid) {
      const updateData: PlayerUpdate = {
        check_in_status: checkInStatus,
        checked_in: checkInStatus === 'confirmed',
      };
      if (checkInStatus === 'confirmed') {
        updateData.checked_in_at = new Date().toISOString();
      }
      if (feePaid !== undefined) {
        updateData.fee_paid = feePaid;
      }
      const { error } = await db
        .from('players')
        .update(updateData)
        .eq('id', playerId)
        .eq('tournament_id', tournamentId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async updateFeePaid(tournamentId, playerId, feePaid) {
      const { error } = await db
        .from('players')
        .update({ fee_paid: feePaid })
        .eq('id', playerId)
        .eq('tournament_id', tournamentId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async confirmAll(tournamentId) {
      const { data, error } = await db
        .from('players')
        .update({
          check_in_status: 'confirmed',
          checked_in: true,
          checked_in_at: new Date().toISOString(),
        })
        .eq('tournament_id', tournamentId)
        .eq('check_in_status', 'registered')
        .select('id');
      if (error) return err('unexpected', error.message);
      return ok({ count: data?.length ?? 0 });
    },

    async markAllFeePaid(tournamentId) {
      const { data, error } = await db
        .from('players')
        .update({
          fee_paid: true,
        })
        .eq('tournament_id', tournamentId)
        .eq('fee_paid', false)
        .select('id');
      if (error) return err('unexpected', error.message);
      return ok({ count: data?.length ?? 0 });
    },

    async updatePlayerData(tournamentId, playerId, data) {
      const updatePayload: PlayerUpdate = {};
      if (data.nickname) updatePayload.nickname = data.nickname;
      if (data.registrationData !== undefined) updatePayload.registration_data = data.registrationData as unknown as Json;
      if (data.feePaid !== undefined) updatePayload.fee_paid = data.feePaid;
      if (data.checkInStatus !== undefined) {
        updatePayload.check_in_status = data.checkInStatus;
        updatePayload.checked_in = data.checkInStatus === 'confirmed';
        if (data.checkInStatus === 'confirmed') updatePayload.checked_in_at = new Date().toISOString();
      }
      if (data.seedNumber !== undefined) updatePayload.seed_number = data.seedNumber;
      if (data.teamName !== undefined) updatePayload.team_name = data.teamName;
      if (data.teamPlayer1Name !== undefined) updatePayload.team_player1_name = data.teamPlayer1Name;
      if (data.teamPlayer2Name !== undefined) updatePayload.team_player2_name = data.teamPlayer2Name;
      if (data.isUnpaired !== undefined) updatePayload.is_unpaired = Boolean(data.isUnpaired);

      const { error } = await db
        .from('players')
        .update(updatePayload)
        .eq('id', playerId)
        .eq('tournament_id', tournamentId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },

    async updateSeedingOrder(tournamentId, orderedPlayerIds) {
      if (orderedPlayerIds.length === 0) return ok(true as const);
      const updates = orderedPlayerIds.map((playerId, index) =>
        db
          .from('players')
          .update({ seed_number: index + 1 })
          .eq('id', playerId)
          .eq('tournament_id', tournamentId)
      );
      const results = await Promise.all(updates);
      const failed = results.find((r) => r.error);
      if (failed?.error) {
        return err('unexpected', failed.error.message);
      }
      return ok(true as const);
    },
  };
}

export function createMatchAdminRepository(db: Db): MatchAdminRepository {
  const toAssignment = (row: { id: string; board_id: string | null; started_at: string | null; status?: string | null }) => ({
    id: row.id,
    boardId: row.board_id,
    startedAt: row.started_at,
    status: row.status ?? undefined,
  });

  return {
    async findInTournament(tournamentId, matchId) {
      const { data } = await db
        .from('matches')
        .select('id, board_id, started_at, status')
        .eq('id', matchId)
        .eq('tournament_id', tournamentId)
        .single();
      return data ? toAssignment(data) : null;
    },

    async findOnBoard(tournamentId, boardId) {
      const { data } = await db
        .from('matches')
        .select('id, board_id, started_at, status')
        .eq('tournament_id', tournamentId)
        .eq('board_id', boardId);
      return (data || []).map(toAssignment);
    },

    async unassignBoard(matchId, now) {
      await db.from('matches').update({ board_id: null, status: 'pending', updated_at: now }).eq('id', matchId);
    },

    async assignBoard(matchId, boardId, startedAt, now) {
      await db
        .from('matches')
        .update({ board_id: boardId, status: 'in_progress', started_at: startedAt, updated_at: now })
        .eq('id', matchId);
    },

    async deleteAll(tournamentId) {
      await db.from('matches').delete().eq('tournament_id', tournamentId);
    },

    async findRefereeTarget(tournamentId, matchId) {
      const { data } = await db
        .from('matches')
        .select('id, player1_id, player2_id, referee_id')
        .eq('id', matchId)
        .eq('tournament_id', tournamentId)
        .single();
      return data ?? null;
    },

    async reassignReferee(tournamentId, matchId, refereeId, now) {
      const { error } = await db
        .from('matches')
        .update({ referee_id: refereeId, updated_at: now })
        .eq('id', matchId)
        .eq('tournament_id', tournamentId);
      if (error) return err('unexpected', error.message);
      return ok(true as const);
    },

    async getSnapshot(tournamentId) {
      const { data } = await db
        .from('matches')
        .select('*')
        .eq('tournament_id', tournamentId);
      return (data || []) as unknown as MatchSnapshot[];
    },

    async restoreSnapshot(tournamentId, matches) {
      if (!matches || matches.length === 0) return ok(true as const);
      const rows = matches.map((m) => ({
        ...m,
        tournament_id: tournamentId,
      }));
      const { error } = await db.from('matches').insert(rows as Database['public']['Tables']['matches']['Insert'][]);
      return error ? err('unexpected', error.message) : ok(true as const);
    },
  };
}

export function createTournamentDeps(db: Db): TournamentDeps {
  const distributor: BoardDistributor = {
    async assignQueuedMatches(tournamentId) {
      await assignIdleBoardsToQueuedMatches(db, tournamentId);
    },
  };

  return {
    tournaments: createTournamentRepository(db),
    boards: createBoardRepository(db),
    players: createPlayerRepository(db),
    matches: createMatchAdminRepository(db),
    distributor,
    clock: { now: () => new Date().toISOString() },
    random: Math.random,
  };
}
