import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getNakkaTournamentSyncStatusAction, syncAllNakkaTournamentThrowsAction } from './nakka';
import { createClient } from '@/lib/supabase/server';

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}));

describe('Nakka Sync Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getNakkaTournamentSyncStatusAction', () => {
    it('returns empty complete status for invalid uuid', async () => {
      const res = await getNakkaTournamentSyncStatusAction('not-a-uuid');
      expect(res).toEqual({
        total: 0,
        downloaded: 0,
        pendingMatchIds: [],
        isComplete: true,
      });
    });

    it('correctly calculates sync status ignoring unplayed / 0-leg bracket matches', async () => {
      const tournamentId = '11111111-2222-3333-4444-555555555555';

      // 12 played matches with legs won
      const playedMatches = Array.from({ length: 12 }, (_, i) => ({
        id: `m-played-${i + 1}`,
        active_station_name: `nakka:t_tdid_match_${i + 1}`,
        player1_id: `p1-${i + 1}`,
        player2_id: `p2-${i + 1}`,
        status: 'completed',
        player1_legs_won: 2,
        player2_legs_won: 1,
      }));

      // 19 unplayed matches (e.g. byes or empty bracket slots with 0-0 legs)
      const unplayedMatches = Array.from({ length: 19 }, (_, i) => ({
        id: `m-unplayed-${i + 1}`,
        active_station_name: `nakka:t_tdid_match_unplayed_${i + 1}`,
        player1_id: `p1-u-${i + 1}`,
        player2_id: `p2-u-${i + 1}`,
        status: 'pending',
        player1_legs_won: 0,
        player2_legs_won: 0,
      }));

      const allMatches = [...playedMatches, ...unplayedMatches];

      // Throws recorded for the 12 played matches
      const recordedThrows = playedMatches.map((m) => ({ match_id: m.id }));

      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === 'matches') {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockResolvedValue({ data: allMatches, error: null }),
            };
          }
          if (table === 'throws') {
            return {
              select: vi.fn().mockReturnThis(),
              in: vi.fn().mockResolvedValue({ data: recordedThrows, error: null }),
            };
          }
          return {};
        }),
      };

      vi.mocked(createClient).mockReturnValue(mockSupabase as unknown as ReturnType<typeof createClient>);

      const res = await getNakkaTournamentSyncStatusAction(tournamentId);

      expect(res.total).toBe(12);
      expect(res.downloaded).toBe(12);
      expect(res.pendingMatchIds).toEqual([]);
      expect(res.isComplete).toBe(true);
    });

    it('marks as incomplete when played or in-progress matches lack recorded throws', async () => {
      const tournamentId = '11111111-2222-3333-4444-555555555555';

      const matches = [
        {
          id: 'm-1',
          active_station_name: 'nakka:t_1',
          player1_id: 'p1',
          player2_id: 'p2',
          status: 'completed',
          player1_legs_won: 2,
          player2_legs_won: 0,
        },
        {
          id: 'm-2',
          active_station_name: 'nakka:t_2',
          player1_id: 'p3',
          player2_id: 'p4',
          status: 'in_progress',
          player1_legs_won: 1,
          player2_legs_won: 0,
        },
      ];

      // Only m-1 has recorded throws
      const recordedThrows = [{ match_id: 'm-1' }];

      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === 'matches') {
            return {
              select: vi.fn().mockReturnThis(),
              eq: vi.fn().mockResolvedValue({ data: matches, error: null }),
            };
          }
          if (table === 'throws') {
            return {
              select: vi.fn().mockReturnThis(),
              in: vi.fn().mockResolvedValue({ data: recordedThrows, error: null }),
            };
          }
          return {};
        }),
      };

      vi.mocked(createClient).mockReturnValue(mockSupabase as unknown as ReturnType<typeof createClient>);

      const res = await getNakkaTournamentSyncStatusAction(tournamentId);

      expect(res.total).toBe(2);
      expect(res.downloaded).toBe(1);
      expect(res.pendingMatchIds).toEqual(['m-2']);
      expect(res.isComplete).toBe(false);
    });
  });

  describe('syncAllNakkaTournamentThrowsAction', () => {
    it('returns error when tournament has no matches', async () => {
      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      };
      vi.mocked(createClient).mockReturnValue(mockSupabase as unknown as ReturnType<typeof createClient>);

      const res = await syncAllNakkaTournamentThrowsAction('11111111-2222-3333-4444-555555555555');
      expect(res).toEqual({ error: 'No matches found in the selected tournament.' });
    });

    it('returns zero eligible when matches are only unplayed 0-leg matches', async () => {
      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({
            data: [
              {
                id: 'm-1',
                active_station_name: 'nakka:t_1',
                player1_id: 'p1',
                player2_id: 'p2',
                status: 'pending',
                player1_legs_won: 0,
                player2_legs_won: 0,
              },
            ],
            error: null,
          }),
        }),
      };
      vi.mocked(createClient).mockReturnValue(mockSupabase as unknown as ReturnType<typeof createClient>);

      const res = await syncAllNakkaTournamentThrowsAction('11111111-2222-3333-4444-555555555555');
      expect(res).toEqual({ success: true, totalEligible: 0, syncedCount: 0, totalThrows: 0 });
    });
  });
});
