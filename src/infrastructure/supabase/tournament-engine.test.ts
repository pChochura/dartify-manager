/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from 'vitest';
import { assignIdleBoardsToQueuedMatches } from './tournament-engine';

describe('assignIdleBoardsToQueuedMatches', () => {
  it('defaults auto_assign_boards to true when null in DB and assigns matches', async () => {
    const tournamentData = {
      auto_assign_boards: null,
      board_dispatch_mode: 'dynamic',
      has_group_referees: false,
      boards_count: 2,
      assigned_boards: null,
      board_group_assignments: null,
    };

    const boardsData = [
      { id: 'b1', board_number: 1, status: 'idle', tournament_id: 't1' },
      { id: 'b2', board_number: 2, status: 'idle', tournament_id: 't1' },
    ];

    const matchesData = [
      {
        id: 'm1',
        tournament_id: 't1',
        status: 'pending',
        player1_id: 'p1',
        player2_id: 'p2',
        board_id: null,
        round: 1,
        match_order: 1,
        group_number: null,
        next_match_id: null,
      },
    ];

    const mockDb = {
      from: vi.fn((table: string) => {
        if (table === 'tournaments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: tournamentData, error: null }),
              }),
            }),
          };
        }
        if (table === 'boards') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  order: vi.fn().mockResolvedValue({ data: boardsData, error: null }),
                }),
                then: (resolve: any) => resolve({ data: [{ board_number: 1 }, { board_number: 2 }], error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        if (table === 'matches') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  neq: vi.fn().mockReturnValue({
                    or: vi.fn().mockReturnValue({
                      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                    }),
                  }),
                }),
                // for allMatches select
                then: (resolve: any) => resolve({ data: matchesData, error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const result = await assignIdleBoardsToQueuedMatches(mockDb, 't1');
    expect(result.assigned).toBe(1);
    expect(result.allocations).toEqual([{ boardId: 'b1', matchId: 'm1' }]);
  });

  it('allows manual dispatch when options.forceDispatch is true', async () => {
    const tournamentData = {
      auto_assign_boards: false,
      board_dispatch_mode: 'manual',
      has_group_referees: false,
      boards_count: 1,
      assigned_boards: null,
      board_group_assignments: null,
    };

    const boardsData = [
      { id: 'b1', board_number: 1, status: 'idle', tournament_id: 't1' },
    ];

    const matchesData = [
      {
        id: 'm1',
        tournament_id: 't1',
        status: 'pending',
        player1_id: 'p1',
        player2_id: 'p2',
        board_id: null,
        round: 1,
        match_order: 1,
        group_number: null,
        next_match_id: null,
      },
    ];

    const mockDb = {
      from: vi.fn((table: string) => {
        if (table === 'tournaments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: tournamentData, error: null }),
              }),
            }),
          };
        }
        if (table === 'boards') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  order: vi.fn().mockResolvedValue({ data: boardsData, error: null }),
                }),
                then: (resolve: any) => resolve({ data: [{ board_number: 1 }], error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        if (table === 'matches') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  neq: vi.fn().mockReturnValue({
                    or: vi.fn().mockReturnValue({
                      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                    }),
                  }),
                }),
                then: (resolve: any) => resolve({ data: matchesData, error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const result = await assignIdleBoardsToQueuedMatches(mockDb, 't1', { forceDispatch: true });
    expect(result.assigned).toBe(1);
    expect(result.allocations).toEqual([{ boardId: 'b1', matchId: 'm1' }]);
  });

  it('auto-provisions boards if missing in DB and assigns matches', async () => {
    const tournamentData = {
      auto_assign_boards: true,
      board_dispatch_mode: 'dynamic',
      has_group_referees: false,
      boards_count: 2,
      assigned_boards: null,
      board_group_assignments: null,
    };

    const insertedBoards = [
      { id: 'b-new-1', board_number: 1, status: 'idle', tournament_id: 't1' },
      { id: 'b-new-2', board_number: 2, status: 'idle', tournament_id: 't1' },
    ];

    const matchesData = [
      {
        id: 'm1',
        tournament_id: 't1',
        status: 'pending',
        player1_id: 'p1',
        player2_id: 'p2',
        board_id: null,
        round: 1,
        match_order: 1,
        group_number: null,
        next_match_id: null,
      },
    ];

    const mockDb = {
      from: vi.fn((table: string) => {
        if (table === 'tournaments') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: tournamentData, error: null }),
              }),
            }),
          };
        }
        if (table === 'boards') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  // Initially empty
                  order: vi.fn().mockResolvedValue({ data: [], error: null }),
                }),
                then: (resolve: any) => resolve({ data: [{ board_number: 1 }, { board_number: 2 }], error: null }),
              }),
            }),
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: insertedBoards, error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        if (table === 'matches') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                in: vi.fn().mockReturnValue({
                  neq: vi.fn().mockReturnValue({
                    or: vi.fn().mockReturnValue({
                      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                    }),
                  }),
                }),
                then: (resolve: any) => resolve({ data: matchesData, error: null }),
              }),
            }),
            update: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    } as any;

    const result = await assignIdleBoardsToQueuedMatches(mockDb, 't1');
    expect(result.assigned).toBe(1);
    expect(result.allocations).toEqual([{ boardId: 'b-new-1', matchId: 'm1' }]);
  });

  it('skips dispatch if auto_assign_boards is false and forceDispatch is not provided', async () => {
    const tournamentData = {
      auto_assign_boards: false,
      board_dispatch_mode: 'dynamic',
      has_group_referees: false,
      boards_count: 1,
      assigned_boards: null,
      board_group_assignments: null,
    };

    const mockDb = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: tournamentData, error: null }),
          }),
        }),
      }),
    } as any;

    const result = await assignIdleBoardsToQueuedMatches(mockDb, 't1');
    expect(result.assigned).toBe(0);
    expect(result.allocations).toEqual([]);
  });
});
