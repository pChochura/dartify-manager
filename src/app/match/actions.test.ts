/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createAdHocMatchAction, deleteAdHocMatchAction } from './actions';
import * as serverClient from '@/lib/supabase/server';

vi.mock('@/lib/supabase/server');
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

describe('ad-hoc match server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createAdHocMatchAction', () => {
    it('creates an ad-hoc match via supabase RPC successfully', async () => {
      const mockRpc = vi.fn().mockResolvedValue({
        data: {
          match_id: 'match-123',
          tournament_id: 'tourn-123',
          player1_id: 'p1-123',
          player2_id: 'p2-123',
          starter_id: 'p1-123',
        },
        error: null,
      });

      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: { id: 'user-1' } },
            error: null,
          }),
        },
        rpc: mockRpc,
      };

      vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

      const result = await createAdHocMatchAction({
        gameMode: '501',
        legsToWin: 2,
        player1Name: 'Player 1',
        player1UserId: 'user-1',
        player2Name: 'DartBot (Level 3)',
        starterChoice: 'p1',
        isBot: true,
        botLevel: 3,
      });

      expect(result.success).toBe(true);
      expect(result.matchId).toBe('match-123');
      expect(result.tournamentId).toBe('tourn-123');
      expect(result.player1Id).toBe('p1-123');
      expect(result.player2Id).toBe('p2-123');
      expect(result.starterId).toBe('p1-123');
      expect(mockRpc).toHaveBeenCalledWith('create_adhoc_match', {
        p_game_mode: '501',
        p_legs_to_win: 2,
        p_player1_name: 'Player 1',
        p_player1_user_id: 'user-1',
        p_player2_name: 'DartBot (Level 3)',
        p_player2_user_id: null,
        p_starter_choice: 'p1',
        p_is_bot: true,
        p_bot_level: 3,
      });
    });

    it('returns error when RPC fails', async () => {
      const mockRpc = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Database constraint violation' },
      });

      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: null,
          }),
        },
        rpc: mockRpc,
      };

      vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

      const result = await createAdHocMatchAction({
        gameMode: '301',
        legsToWin: 1,
        player1Name: 'Guest 1',
        player2Name: 'Guest 2',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Database constraint violation');
    });
  });

  describe('deleteAdHocMatchAction', () => {
    it('deletes an ad-hoc tournament and cascades successfully', async () => {
      const mockDelete = vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      });

      const mockSupabase = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'matches') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: {
                      tournament_id: 'tourn-123',
                      tournaments: { bracket_type: 'adhoc' },
                    },
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === 'tournaments') {
            return {
              delete: mockDelete,
            };
          }
          return {};
        }),
      };

      vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

      const result = await deleteAdHocMatchAction('match-123');
      expect(result.success).toBe(true);
      expect(mockDelete).toHaveBeenCalled();
    });

    it('refuses to delete a tournament that is not ad-hoc', async () => {
      const mockSupabase = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'matches') {
            return {
              select: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: {
                      tournament_id: 'tourn-456',
                      tournaments: { bracket_type: 'single_elimination' },
                    },
                    error: null,
                  }),
                }),
              }),
            };
          }
          return {};
        }),
      };

      vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

      const result = await deleteAdHocMatchAction('match-456');
      expect(result.success).toBe(false);
      expect(result.error).toContain('Only ad-hoc matches');
    });
  });
});
