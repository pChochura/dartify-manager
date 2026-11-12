import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  getStoredUserAccess,
  setStoredUserAccess,
  fetchClientUserAccess,
  type UserAccessState,
} from './useUserAccess';
import * as authActions from '@/app/auth/actions';

vi.mock('@/app/auth/actions', () => ({
  getCurrentUserAccessAction: vi.fn(),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn().mockReturnValue({
    auth: {
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  }),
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
      vi.mocked(authActions.getCurrentUserAccessAction).mockResolvedValue({
        isLoggedIn: false,
        isOrganizer: false,
        isAdmin: false,
        userId: null,
        role: null,
        organizerStatus: null,
        avatarUrl: null,
      });

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(false);
      expect(state.isOrganizer).toBe(false);
      expect(state.isAdmin).toBe(false);
      expect(state.userId).toBeNull();
    });

    it('identifies admin user with full admin and organizer privileges', async () => {
      vi.mocked(authActions.getCurrentUserAccessAction).mockResolvedValue({
        isLoggedIn: true,
        isOrganizer: true,
        isAdmin: true,
        userId: 'admin-id',
        role: 'admin',
        organizerStatus: 'none',
        avatarUrl: null,
      });

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(true);
      expect(state.isAdmin).toBe(true);
      expect(state.isOrganizer).toBe(true);
      expect(state.userId).toBe('admin-id');
    });

    it('identifies approved organizer with organizer privileges but not admin', async () => {
      vi.mocked(authActions.getCurrentUserAccessAction).mockResolvedValue({
        isLoggedIn: true,
        isOrganizer: true,
        isAdmin: false,
        userId: 'org-id',
        role: 'organizer',
        organizerStatus: 'approved',
        avatarUrl: null,
      });

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(true);
      expect(state.isAdmin).toBe(false);
      expect(state.isOrganizer).toBe(true);
      expect(state.userId).toBe('org-id');
    });

    it('restricts pending organizer from organizer privileges', async () => {
      vi.mocked(authActions.getCurrentUserAccessAction).mockResolvedValue({
        isLoggedIn: true,
        isOrganizer: false,
        isAdmin: false,
        userId: 'pending-id',
        role: 'organizer',
        organizerStatus: 'pending',
        avatarUrl: null,
      });

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(true);
      expect(state.isAdmin).toBe(false);
      expect(state.isOrganizer).toBe(false);
    });

    it('restricts standard player from organizer and admin privileges', async () => {
      vi.mocked(authActions.getCurrentUserAccessAction).mockResolvedValue({
        isLoggedIn: true,
        isOrganizer: false,
        isAdmin: false,
        userId: 'player-id',
        role: 'player',
        organizerStatus: 'none',
        avatarUrl: null,
      });

      const state = await fetchClientUserAccess();
      expect(state.isLoggedIn).toBe(true);
      expect(state.isAdmin).toBe(false);
      expect(state.isOrganizer).toBe(false);
    });
  });
});
