/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { replaceBoardMatchAction } from './actions';
import * as serverAuth from '@/infrastructure/supabase/auth-guard';
import * as serverClient from '@/lib/supabase/server';
import * as tournamentEngine from '@/infrastructure/supabase/tournament-engine';

vi.mock('@/lib/supabase/server');
vi.mock('@/infrastructure/supabase/auth-guard');
vi.mock('@/infrastructure/supabase/tournament-engine');
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

describe('replaceBoardMatchAction', () => {
  let mockSupabase: any;

  beforeEach(() => {
    vi.clearAllMocks();

    const eqMock = vi.fn();
    const queryMock = {
      eq: eqMock,
      single: vi.fn().mockResolvedValue({ data: { id: 't1', organizer_id: 'org-1', status: 'in_progress', max_players: 16 }, error: null }),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id: 't1', organizer_id: 'org-1' }, error: null }),
    };
    eqMock.mockReturnValue(queryMock);

    mockSupabase = {
      from: vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue(queryMock),
        select: vi.fn().mockReturnValue(queryMock),
      }),
    };

    vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase);
    vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
      user: { id: 'org-1' } as any,
      profile: null,
      isApprovedOrganizer: true,
      isAdmin: false,
    });
    vi.mocked(tournamentEngine.resetMatchResult).mockResolvedValue({ success: true });
  });

  it('rejects unauthenticated users', async () => {
    vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
      user: null,
      profile: null,
      isApprovedOrganizer: false,
      isAdmin: false,
    });

    const res = await replaceBoardMatchAction('t1', 'b1', 'm1', 'm2');
    expect(res).toEqual({ error: 'Unauthorized' });
  });

  it('rejects replacement when match ids are identical', async () => {
    const res = await replaceBoardMatchAction('t1', 'b1', 'm1', 'm1');
    expect(res).toEqual({ error: 'Cannot replace match with itself.' });
  });

  it('returns error when resetMatchResult fails', async () => {
    vi.mocked(tournamentEngine.resetMatchResult).mockResolvedValue({ error: 'Failed to reset match.' });

    const res = await replaceBoardMatchAction('t1', 'b1', 'm1', 'm2');
    expect(res).toEqual({ error: 'Failed to reset match.' });
  });

  it('successfully resets current match and calls replacement match to board', async () => {
    const res = await replaceBoardMatchAction('t1', 'b1', 'm1', 'm2');
    expect(res).toEqual({ success: true });
    expect(tournamentEngine.resetMatchResult).toHaveBeenCalledWith(mockSupabase, 't1', 'm1');
    expect(mockSupabase.from).toHaveBeenCalledWith('matches');
    expect(mockSupabase.from).toHaveBeenCalledWith('boards');
  });
});
