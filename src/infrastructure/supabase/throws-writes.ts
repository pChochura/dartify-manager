import type { Database } from '@/types/database';
import type { ThrowRow } from '@/types/rows';
import type { NakkaMatchTurn } from '@/domain/integrations/nakka/types';
import type { Db } from './match-mappers';

type ThrowInsert = Database['public']['Tables']['throws']['Insert'];

export function nakkaTurnsToThrowInserts(
  matchId: string,
  turns: NakkaMatchTurn[],
  baseTime: number = Date.now()
): ThrowInsert[] {
  return turns.map((t, idx) => ({
    id: crypto.randomUUID(),
    match_id: matchId,
    leg_number: t.legNumber,
    round_number: t.roundNumber,
    player_id: t.playerId,
    points_scored: t.pointsScored,
    score_before: t.scoreBefore,
    score_after: t.scoreAfter,
    is_bust: t.isBust,
    thrower_slot: t.throwerSlot,
    darts_thrown: t.dartsThrown ?? 3,
    created_at: new Date(baseTime + idx * 100).toISOString(),
  }));
}

/**
 * Checks whether a Supabase/PostgREST error occurred because the optional
 * `darts_thrown` or `darts_at_double` column does not yet exist in the database.
 */
export function isMissingOptionalThrowColumnError(
  error: { code?: string | null; message?: string | null } | null | undefined
): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  const mentionsOptionalCol = msg.includes('darts_thrown') || msg.includes('darts_at_double');
  if (!mentionsOptionalCol) return false;
  return code === 'PGRST204' || code === '42703' || msg.includes('column');
}

function stripOptionalThrowColumns<T extends Record<string, unknown>>(row: T): T {
  const rest = { ...row };
  delete rest.darts_thrown;
  delete rest.darts_at_double;
  return rest;
}

/**
 * Inserts throw rows into `public.throws`, gracefully retrying without
 * optional `darts_thrown`/`darts_at_double` columns if the remote DB schema
 * has not yet applied the migration.
 */
export async function insertThrowsSafely(
  db: Db,
  rows: ThrowInsert[]
): Promise<{ error: { code?: string; message: string } | null }> {
  if (rows.length === 0) return { error: null };

  const firstAttempt = await db.from('throws').insert(rows);
  if (!firstAttempt.error || !isMissingOptionalThrowColumnError(firstAttempt.error)) {
    return { error: firstAttempt.error };
  }

  const fallbackRows = rows.map((r) => stripOptionalThrowColumns(r as Record<string, unknown>) as ThrowInsert);
  const retry = await db.from('throws').insert(fallbackRows);
  return { error: retry.error };
}

/**
 * Inserts a single throw row and returns the created row, falling back if
 * optional `darts_thrown`/`darts_at_double` columns do not exist yet.
 */
export async function insertSingleThrowSafely(
  db: Db,
  row: ThrowInsert
): Promise<{ data: ThrowRow | null; error: { code?: string; message: string } | null }> {
  const firstAttempt = await db.from('throws').insert(row).select('*').single();
  if (!firstAttempt.error || !isMissingOptionalThrowColumnError(firstAttempt.error)) {
    return { data: firstAttempt.data, error: firstAttempt.error };
  }

  const fallbackRow = stripOptionalThrowColumns(row as Record<string, unknown>) as ThrowInsert;
  const retry = await db.from('throws').insert(fallbackRow).select('*').single();
  return { data: retry.data, error: retry.error };
}

/**
 * Upserts throw rows into `public.throws`, falling back without optional
 * `darts_thrown`/`darts_at_double` columns if the remote DB schema is older.
 */
export async function upsertThrowsSafely(
  db: Db,
  rows: ThrowRow[]
): Promise<{ error: { code?: string; message: string } | null }> {
  if (rows.length === 0) return { error: null };

  const firstAttempt = await db.from('throws').upsert(rows);
  if (!firstAttempt.error || !isMissingOptionalThrowColumnError(firstAttempt.error)) {
    return { error: firstAttempt.error };
  }

  const fallbackRows = rows.map((r) => stripOptionalThrowColumns(r as unknown as Record<string, unknown>) as ThrowRow);
  const retry = await db.from('throws').upsert(fallbackRows);
  return { error: retry.error };
}
