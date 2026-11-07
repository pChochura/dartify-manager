import { describe, it, expect, vi } from 'vitest';
import type { Db } from '../match-mappers';
import { filterOutFinishedTournaments, findNearbyWifiTournaments } from './scorer-views';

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

describe('findNearbyWifiTournaments', () => {
  it('returns empty array when clientIp is missing, null, or Unknown IP', async () => {
    const mockDb = { rpc: vi.fn(), from: vi.fn() } as unknown as Db;
    expect(await findNearbyWifiTournaments(mockDb, null)).toEqual([]);
    expect(await findNearbyWifiTournaments(mockDb, undefined)).toEqual([]);
    expect(await findNearbyWifiTournaments(mockDb, '')).toEqual([]);
    expect(await findNearbyWifiTournaments(mockDb, 'Unknown IP')).toEqual([]);
    expect(mockDb.rpc).not.toHaveBeenCalled();
  });

  it('uses get_active_tournaments_by_ip RPC and maps results', async () => {
    const mockRpcTournaments = [
      {
        id: 'tourn-1',
        name: 'Friday Darts',
        public_slug: 'friday-darts',
        organizer_id: 'org-1',
        venue_name: 'The Pub',
        status: 'open',
        boards_count: 3,
        assigned_boards: [1, 2, 3],
        is_private: false,
        has_password: false,
      },
    ];

    const mockDb = {
      rpc: vi.fn().mockResolvedValue({
        data: mockRpcTournaments,
        error: null,
      }),
      from: vi.fn(),
    } as unknown as Db;

    const result = await findNearbyWifiTournaments(mockDb, '192.168.1.100');

    expect(mockDb.rpc).toHaveBeenCalledWith('get_active_tournaments_by_ip', {
      p_client_ip: '192.168.1.100',
    });
    expect(result).toEqual([
      {
        id: 'tourn-1',
        name: 'Friday Darts',
        publicSlug: 'friday-darts',
        organizerId: 'org-1',
        venueName: 'The Pub',
        status: 'open',
        boardsCount: 3,
        availableBoards: [1, 2, 3],
        isPrivate: false,
        hasPassword: false,
      },
    ]);
  });

  it('falls back to direct table queries when RPC fails', async () => {
    const mockDb = {
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'function does not exist' },
      }),
      from: vi.fn().mockImplementation((table: string) => {
        if (table === 'user_sessions') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  order: vi.fn().mockReturnValue({
                    limit: vi.fn().mockResolvedValue({
                      data: [{ user_id: 'org-fallback' }],
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'tournaments') {
          return {
            select: vi.fn().mockReturnValue({
              in: vi.fn().mockReturnValue({
                is: vi.fn().mockReturnValue({
                  neq: vi.fn().mockReturnValue({
                    neq: vi.fn().mockReturnValue({
                      in: vi.fn().mockReturnValue({
                        order: vi.fn().mockResolvedValue({
                          data: [
                            {
                              id: 'tourn-fb',
                              name: 'Fallback Tourn',
                              public_slug: 'fb-tourn',
                              organizer_id: 'org-fallback',
                              status: 'open',
                              boards_count: 2,
                              assigned_boards: null,
                              is_private: false,
                              password: null,
                            },
                          ],
                        }),
                      }),
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnValue({
              in: vi.fn().mockResolvedValue({
                data: [{ id: 'org-fallback', venue_name: 'Fallback Venue', full_name: 'Organizer' }],
              }),
            }),
          };
        }
        return { select: vi.fn() };
      }),
    } as unknown as Db;

    const result = await findNearbyWifiTournaments(mockDb, '192.168.1.50');
    expect(result.length).toBe(1);
    expect(result[0].id).toBe('tourn-fb');
    expect(result[0].venueName).toBe('Fallback Venue');
    expect(result[0].availableBoards).toEqual([1, 2]);
  });
});

