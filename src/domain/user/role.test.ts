import { describe, it, expect } from 'vitest';
import {
  isAdmin,
  isOrganizer,
  canAccessOrganizerDashboard,
  canCreateTournaments,
  canApplyForOrganizer,
} from './role';

describe('domain/user/role', () => {
  describe('isAdmin', () => {
    it('returns true for admin role', () => {
      expect(isAdmin('admin')).toBe(true);
    });

    it('returns false for non-admin roles', () => {
      expect(isAdmin('player')).toBe(false);
      expect(isAdmin('organizer')).toBe(false);
      expect(isAdmin(null)).toBe(false);
      expect(isAdmin(undefined)).toBe(false);
    });
  });

  describe('isOrganizer', () => {
    it('returns true for admin regardless of status', () => {
      expect(isOrganizer('admin', 'none')).toBe(true);
      expect(isOrganizer('admin', 'pending')).toBe(true);
      expect(isOrganizer('admin', 'approved')).toBe(true);
      expect(isOrganizer('admin', undefined)).toBe(true);
    });

    it('returns true for organizer only when status is approved', () => {
      expect(isOrganizer('organizer', 'approved')).toBe(true);
      expect(isOrganizer('organizer', 'pending')).toBe(false);
      expect(isOrganizer('organizer', 'none')).toBe(false);
      expect(isOrganizer('organizer', 'rejected')).toBe(false);
      expect(isOrganizer('organizer', undefined)).toBe(false);
    });

    it('returns false for regular players', () => {
      expect(isOrganizer('player', 'approved')).toBe(false);
      expect(isOrganizer('player', 'none')).toBe(false);
      expect(isOrganizer('player', 'pending')).toBe(false);
    });
  });

  describe('canAccessOrganizerDashboard & canCreateTournaments', () => {
    it('mirrors organizer authorization checks', () => {
      expect(canAccessOrganizerDashboard('organizer', 'approved')).toBe(true);
      expect(canAccessOrganizerDashboard('admin')).toBe(true);
      expect(canAccessOrganizerDashboard('player', 'approved')).toBe(false);
      expect(canAccessOrganizerDashboard('player', 'pending')).toBe(false);

      expect(canCreateTournaments('organizer', 'approved')).toBe(true);
      expect(canCreateTournaments('admin')).toBe(true);
      expect(canCreateTournaments('organizer', 'pending')).toBe(false);
    });
  });

  describe('canApplyForOrganizer', () => {
    it('allows applying when status is none, rejected, or missing', () => {
      expect(canApplyForOrganizer('none')).toBe(true);
      expect(canApplyForOrganizer('rejected')).toBe(true);
      expect(canApplyForOrganizer(null)).toBe(true);
      expect(canApplyForOrganizer(undefined)).toBe(true);
    });

    it('blocks applying when already pending or approved', () => {
      expect(canApplyForOrganizer('pending')).toBe(false);
      expect(canApplyForOrganizer('approved')).toBe(false);
    });
  });
});
