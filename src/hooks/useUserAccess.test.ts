import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  getStoredUserAccess,
  setStoredUserAccess,
  fetchClientUserAccess,
  type UserAccessState,
} from './useUserAccess';
import * as supabaseClientModule from '@/lib/supabase/client';

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(),
}));

describe('useUserAccess helpers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setStoredUserAccess(null);
  });

  describe('getStoredUserAccess and setStoredUserAccess', () => {
    it('returns null when storage is empty and memory cache is clear', () => {
      expect(getStoredUserAccess()).toBeNull();
    });

    it('persists and retrieves access state', () => {
      const mockState: UserAccessState = {
        isLoggedIn: true,
        isOrganizer: true,
        isAdmin: false,
        userId: 'user-123',
        role: 'organizer',
        organizerStatus: 'approved',
        avatarUrl: null,
        isLoading: false,
      };

      setStoredUserAccess(mockState);
      const retrieved = getStoredUserAccess();
      expect(retrieved).toEqual(mockState);
    });

    it('clears stored access state when null is passed', () => {
      const mockState: UserAccessState = {
        isLoggedIn: true,
        isOrganizer: true,
        isAdmin: true,
        userId: 'admin-123',
        role: 'admin',
        organizerStatus: 'none',
        avatarUrl: null,
        isLoading: false,
      };

      setStoredUserAccess(mockState);
      expect(getStoredUserAccess()).not.toBeNull();

      setStoredUserAccess(null);
      expect(getStoredUserAccess()).toBeNull();
    });
  });

  describe('fetchClientUserAccess', () => {
    it('returns unauthenticated state when no active session exists', async () => {
      const mockSupabase = {
        auth: {
          getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        },
      };
      vi.mocked(supabaseClientModule.createClient).mockReturnValue(
        mockSupabase as unknown as ReturnType<typeof supabaseClientModule.createClient>
      );

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(false);
      expect(state.isOrganizer).toBe(false);
      expect(state.isAdmin).toBe(false);
      expect(state.userId).toBeNull();
    });

    it('identifies admin user with full admin and organizer privileges', async () => {
      const mockSupabase = {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: { session: { user: { id: 'admin-id' } } },
          }),
        },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'admin-id', role: 'admin', organizer_status: 'none' },
              }),
            }),
          }),
        }),
      };
      vi.mocked(supabaseClientModule.createClient).mockReturnValue(
        mockSupabase as unknown as ReturnType<typeof supabaseClientModule.createClient>
      );

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(true);
      expect(state.isAdmin).toBe(true);
      expect(state.isOrganizer).toBe(true);
      expect(state.userId).toBe('admin-id');
    });

    it('identifies approved organizer with organizer privileges but not admin', async () => {
      const mockSupabase = {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: { session: { user: { id: 'org-id' } } },
          }),
        },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'org-id', role: 'organizer', organizer_status: 'approved' },
              }),
            }),
          }),
        }),
      };
      vi.mocked(supabaseClientModule.createClient).mockReturnValue(
        mockSupabase as unknown as ReturnType<typeof supabaseClientModule.createClient>
      );

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(true);
      expect(state.isAdmin).toBe(false);
      expect(state.isOrganizer).toBe(true);
      expect(state.userId).toBe('org-id');
    });

    it('restricts pending organizer from organizer privileges', async () => {
      const mockSupabase = {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: { session: { user: { id: 'pending-id' } } },
          }),
        },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'pending-id', role: 'organizer', organizer_status: 'pending' },
              }),
            }),
          }),
        }),
      };
      vi.mocked(supabaseClientModule.createClient).mockReturnValue(
        mockSupabase as unknown as ReturnType<typeof supabaseClientModule.createClient>
      );

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(true);
      expect(state.isAdmin).toBe(false);
      expect(state.isOrganizer).toBe(false);
    });

    it('restricts standard player from organizer and admin privileges', async () => {
      const mockSupabase = {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: { session: { user: { id: 'player-id' } } },
          }),
        },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: 'player-id', role: 'player', organizer_status: 'none' },
              }),
            }),
          }),
        }),
      };
      vi.mocked(supabaseClientModule.createClient).mockReturnValue(
        mockSupabase as unknown as ReturnType<typeof supabaseClientModule.createClient>
      );

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(true);
      expect(state.isAdmin).toBe(false);
      expect(state.isOrganizer).toBe(false);
    });
  });
});
