import { describe, it, expect, vi } from 'vitest';
import { createSupabaseLeagueSeasonRepository, type Db } from './league-repositories';

describe('createSupabaseLeagueSeasonRepository', () => {
  it('syncs participants from linked tournaments and calculates placements', async () => {
    const mockSeasonId = 'season-1';
    const mockTournament = {
      id: 'tourn-1',
      name: 'Round 1 Tournament',
      public_slug: 'round-1',
      created_at: '2026-11-01T12:00:00Z',
      round_number: 1,
      status: 'completed',
      is_private: false,
    };

    const mockPlayers = [
      { id: 'player-1', nickname: 'Alice', user_id: 'user-alice' },
      { id: 'player-2', nickname: 'Bob', user_id: 'user-bob' },
    ];

    const mockMatches = [
      {
        id: 'm-final',
        round: 1,
        status: 'completed',
        winner_id: 'player-1',
        player1_id: 'player-1',
        player2_id: 'player-2',
        player1_legs_won: 3,
        player2_legs_won: 1,
        next_match_id: null,
        player1_average: 65.5,
        player2_average: 58.2,
      },
    ];

    const insertedParticipants: Array<{
      season_id: string;
      display_name: string;
      user_id: string | null;
    }> = [];

    const mockDb = {
      from: vi.fn((table: string) => {
        if (table === 'tournaments') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: [mockTournament], error: null }),
          };
        }
        if (table === 'players') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockResolvedValue({ data: mockPlayers, error: null }),
          };
        }
        if (table === 'league_participants') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn(() => {
              // Return enrolled participants (simulating Alice & Bob are now registered)
              return {
                order: vi.fn().mockResolvedValue({
                  data: [
                    { id: 'part-1', season_id: mockSeasonId, display_name: 'Alice', user_id: 'user-alice', avatar_url: null, club_id: null, created_at: '2026-11-01' },
                    { id: 'part-2', season_id: mockSeasonId, display_name: 'Bob', user_id: 'user-bob', avatar_url: null, club_id: null, created_at: '2026-11-01' },
                  ],
                  error: null,
                }),
                then: (resolve: (val: unknown) => void) =>
                  resolve({
                    data: [
                      { id: 'part-1', display_name: 'Alice', user_id: 'user-alice' },
                      { id: 'part-2', display_name: 'Bob', user_id: 'user-bob' },
                    ],
                    error: null,
                  }),
              };
            }),
            insert: vi.fn((records) => {
              insertedParticipants.push(...records);
              return Promise.resolve({ data: records, error: null });
            }),
          };
        }
        if (table === 'matches') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockResolvedValue({ data: mockMatches, error: null }),
          };
        }
        if (table === 'throws') {
          return {
            select: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [], error: null }),
          };
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({ data: [], error: null }),
        };
      }),
    } as unknown as Db;

    const repo = createSupabaseLeagueSeasonRepository(mockDb);
    const rounds = await repo.getSeasonRoundsData(mockSeasonId);

    expect(rounds).toHaveLength(1);
    expect(rounds[0].tournamentName).toBe('Round 1 Tournament');
    expect(rounds[0].isPrivate).toBe(false);
    expect(rounds[0].results).toHaveLength(2);

    const winnerResult = rounds[0].results.find((r) => r.participantId === 'part-1');
    const runnerUpResult = rounds[0].results.find((r) => r.participantId === 'part-2');

    expect(winnerResult).toBeDefined();
    expect(winnerResult?.placementKey).toBe('winner');
    expect(winnerResult?.legsWon).toBe(3);
    expect(winnerResult?.legsLost).toBe(1);
    expect(winnerResult?.threeDartAvg).toBe(65.5);

    expect(runnerUpResult).toBeDefined();
    expect(runnerUpResult?.placementKey).toBe('runner_up');
    expect(runnerUpResult?.legsWon).toBe(1);
    expect(runnerUpResult?.legsLost).toBe(3);
    expect(runnerUpResult?.threeDartAvg).toBe(58.2);
  });
});
