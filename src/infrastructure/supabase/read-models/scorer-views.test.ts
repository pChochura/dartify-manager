import { describe, it, expect, vi } from 'vitest';
import type { Db } from '../match-mappers';
import { filterOutFinishedTournaments } from './scorer-views';

describe('filterOutFinishedTournaments', () => {
  it('returns all tournaments when none are in_progress', async () => {
    const mockDb = {
      from: vi.fn(),
    } as unknown as Db;

    const tournaments = [
      { id: 't1', status: 'open' },
      { id: 't2', status: 'open' },
    ];

    const result = await filterOutFinishedTournaments(mockDb, tournaments);
    expect(result).toEqual(tournaments);
    expect(mockDb.from).not.toHaveBeenCalled();
  });

  it('keeps in_progress tournaments if matches query returns empty', async () => {
    const mockDb = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          in: vi.fn().mockResolvedValue({ data: [] }),
        }),
      }),
    } as unknown as Db;

    const tournaments = [
      { id: 't1', status: 'in_progress' },
    ];

    const result = await filterOutFinishedTournaments(mockDb, tournaments);
    expect(result).toEqual(tournaments);
  });

  it('filters out in_progress tournaments where all matches have terminal statuses', async () => {
    const mockDb = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          in: vi.fn().mockResolvedValue({
            data: [
              { tournament_id: 't-finished', status: 'completed' },
              { tournament_id: 't-finished', status: 'walkover' },
              { tournament_id: 't-active', status: 'completed' },
              { tournament_id: 't-active', status: 'in_progress' },
            ],
          }),
        }),
      }),
    } as unknown as Db;

    const tournaments = [
      { id: 't-finished', status: 'in_progress' },
      { id: 't-active', status: 'in_progress' },
      { id: 't-open', status: 'open' },
    ];

    const result = await filterOutFinishedTournaments(mockDb, tournaments);
    expect(result.map((t) => t.id)).toEqual(['t-active', 't-open']);
  });

  it('keeps tournament if at least one match is pending or calling', async () => {
    const mockDb = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          in: vi.fn().mockResolvedValue({
            data: [
              { tournament_id: 't1', status: 'completed' },
              { tournament_id: 't1', status: 'pending' },
            ],
          }),
        }),
      }),
    } as unknown as Db;

    const tournaments = [{ id: 't1', status: 'in_progress' }];
    const result = await filterOutFinishedTournaments(mockDb, tournaments);
    expect(result).toEqual(tournaments);
  });
});

