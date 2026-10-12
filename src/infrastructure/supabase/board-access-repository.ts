import type { BoardAccessDeps, BoardAccessRepository } from '@/application/board/ports';
import { err, ok } from '@/lib/result';
import type { Db } from './match-mappers';

export function createBoardAccessRepository(db: Db): BoardAccessRepository {
  return {
    async findForVerification(boardId) {
      const { data } = await db
        .from('boards')
        .select('id, tournament_id, board_number, pin, pin_version, pin_session_token')
        .eq('id', boardId)
        .single();
      if (!data) return null;
      return {
        id: data.id,
        tournamentId: data.tournament_id,
        boardNumber: data.board_number,
        pin: data.pin,
        pinVersion: data.pin_version,
        sessionToken: data.pin_session_token,
      };
    },

    async findWithOrganizer(boardId) {
      const { data } = await db
        .from('boards')
        .select('id, tournament_id, pin_version, tournaments(organizer_id)')
        .eq('id', boardId)
        .single();
      if (!data) return null;
      const tournament = data.tournaments as unknown as { organizer_id: string } | null;
      return {
        id: data.id,
        tournamentId: data.tournament_id,
        pinVersion: data.pin_version,
        organizerId: tournament?.organizer_id ?? null,
      };
    },

    async setPin(boardId, pin) {
      await db.from('boards').update({ pin }).eq('id', boardId);
    },

    async setSessionToken(boardId, token) {
      await db.from('boards').update({ pin_session_token: token }).eq('id', boardId);
    },

    async rotateCredentials(boardId, { pin, pinVersion, sessionToken, now }) {
      // Connected panels notice the change through Supabase Realtime.
      const { error } = await db
        .from('boards')
        .update({ pin, pin_version: pinVersion, pin_session_token: sessionToken, updated_at: now })
        .eq('id', boardId);
      return error ? err('unexpected', error.message) : ok(true as const);
    },
  };
}

export function createBoardAccessDeps(db: Db): BoardAccessDeps {
  return {
    boards: createBoardAccessRepository(db),
    clock: { now: () => new Date().toISOString() },
    random: Math.random,
    newToken: () => crypto.randomUUID(),
  };
}
