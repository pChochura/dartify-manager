import { describe, expect, it, vi } from 'vitest';
import type { Throw } from '@/domain/match/types';
import type { ThrowRow } from '@/types/rows';
import { throwToRow, type Db } from './match-mappers';
import { createThrowRepository } from './match-repositories';

const MATCH_ID = 'm1';

function createThrow(id: string, overrides: Partial<Throw> = {}): Throw {
  return {
    id,
    matchId: MATCH_ID,
    playerId: 'p1',
    legNumber: 1,
    roundNumber: 1,
    scoreBefore: 501,
    pointsScored: 60,
    scoreAfter: 441,
    isBust: false,
    throwerSlot: null,
    createdAt: '2026-12-22T18:00:00.123Z',
    dartsAtDouble: null,
    dartsThrown: 3,
    ...overrides,
  };
}

/** Postgres returns the same instants in its own timestamp format. */
const stored = (t: Throw): ThrowRow => ({ ...throwToRow(t), created_at: t.createdAt!.replace('Z', '+00:00') });

function createFakeDb(existing: ThrowRow[], selectError: { message: string } | null = null) {
  const upsert = vi.fn<(rows: ThrowRow[]) => Promise<{ error: null }>>(async () => ({ error: null }));
  const prune = vi.fn<(column: string, operator: string, ids: string) => Promise<{ error: null }>>(async () => ({ error: null }));
  const from = () => ({
    select: () => ({ eq: async () => ({ data: selectError ? null : existing, error: selectError }) }),
    upsert,
    delete: () => ({ eq: () => ({ not: prune }) }),
  });
  return { db: { from } as unknown as Db, upsert, prune };
}

describe('createThrowRepository.bulkSync', () => {
  it('writes only the new throw when the history is unchanged', async () => {
    const history = [createThrow('t1'), createThrow('t2', { playerId: 'p2' })];
    const added = createThrow('t3', { roundNumber: 2 });
    const { db, upsert } = createFakeDb(history.map(stored));

    await createThrowRepository(db).bulkSync(MATCH_ID, [...history, added]);

    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0][0].map((r) => r.id)).toEqual(['t3']);
  });

  it('writes an edited throw', async () => {
    const history = [createThrow('t1'), createThrow('t2')];
    const { db, upsert } = createFakeDb(history.map(stored));

    await createThrowRepository(db).bulkSync(MATCH_ID, [history[0], { ...history[1], pointsScored: 100 }]);

    expect(upsert.mock.calls[0][0].map((r) => r.id)).toEqual(['t2']);
  });

  it('writes nothing for an identical snapshot, treating omitted optional columns as unchanged', async () => {
    const saved = createThrow('t1');
    const { db, upsert } = createFakeDb([stored(saved)]);

    await createThrowRepository(db).bulkSync(MATCH_ID, [
      { ...saved, dartsThrown: undefined, dartsAtDouble: undefined },
    ]);

    expect(upsert).not.toHaveBeenCalled();
  });

  it('still prunes throws undone on the station', async () => {
    const kept = createThrow('t1');
    const { db, upsert, prune } = createFakeDb([kept, createThrow('t2')].map(stored));

    await createThrowRepository(db).bulkSync(MATCH_ID, [kept]);

    expect(upsert).not.toHaveBeenCalled();
    expect(prune).toHaveBeenCalledWith('id', 'in', '(t1)');
  });

  it('fails without writing when the stored throws cannot be read', async () => {
    const { db, upsert, prune } = createFakeDb([], { message: 'boom' });

    await expect(createThrowRepository(db).bulkSync(MATCH_ID, [createThrow('t1')])).rejects.toThrow('boom');
    expect(upsert).not.toHaveBeenCalled();
    expect(prune).not.toHaveBeenCalled();
  });
});
