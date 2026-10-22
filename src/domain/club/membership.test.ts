import { describe, expect, it } from 'vitest';
import {
  canDecideMembership,
  canLeaveClub,
  canRemoveMember,
  canRequestMembership,
  determineInitialMembershipStatus,
  isActiveMembership,
} from './membership';

describe('Club Membership Domain Logic', () => {
  it('correctly identifies active membership statuses', () => {
    expect(isActiveMembership('pending')).toBe(true);
    expect(isActiveMembership('approved')).toBe(true);
    expect(isActiveMembership('rejected')).toBe(false);
    expect(isActiveMembership('left')).toBe(false);
    expect(isActiveMembership('removed')).toBe(false);
  });

  it('determines initial membership status based on requiresApproval', () => {
    expect(determineInitialMembershipStatus(true)).toBe('pending');
    expect(determineInitialMembershipStatus(false)).toBe('approved');
  });

  describe('canRequestMembership', () => {
    it('allows requesting when user has no prior membership', () => {
      const res = canRequestMembership(null);
      expect(res.ok).toBe(true);
    });

    it('allows requesting when user previously left or was removed/rejected', () => {
      expect(canRequestMembership('left').ok).toBe(true);
      expect(canRequestMembership('rejected').ok).toBe(true);
      expect(canRequestMembership('removed').ok).toBe(true);
    });

    it('denies requesting when user already has an active pending or approved membership', () => {
      const pendingRes = canRequestMembership('pending');
      expect(pendingRes.ok).toBe(false);
      if (!pendingRes.ok) {
        expect(pendingRes.error.message).toBe('alreadyHasActiveMembership');
      }

      const approvedRes = canRequestMembership('approved');
      expect(approvedRes.ok).toBe(false);
      if (!approvedRes.ok) {
        expect(approvedRes.error.message).toBe('alreadyHasActiveMembership');
      }
    });
  });

  describe('canDecideMembership', () => {
    it('allows club owner to decide on a pending membership', () => {
      const res = canDecideMembership({ status: 'pending' }, 'owner-1', 'owner-1');
      expect(res.ok).toBe(true);
    });

    it('rejects if actor is not the club owner', () => {
      const res = canDecideMembership({ status: 'pending' }, 'stranger', 'owner-1');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('notClubOwner');
      }
    });

    it('rejects if membership is not pending', () => {
      const res = canDecideMembership({ status: 'approved' }, 'owner-1', 'owner-1');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('membershipNotPending');
      }
    });
  });

  describe('canLeaveClub', () => {
    it('allows player to leave their own active membership', () => {
      expect(canLeaveClub({ userId: 'u-1', status: 'approved' }, 'u-1').ok).toBe(true);
      expect(canLeaveClub({ userId: 'u-1', status: 'pending' }, 'u-1').ok).toBe(true);
    });

    it('rejects if actor is not the membership owner', () => {
      const res = canLeaveClub({ userId: 'u-1', status: 'approved' }, 'u-2');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('notMembershipOwner');
      }
    });

    it('rejects if membership is already inactive', () => {
      const res = canLeaveClub({ userId: 'u-1', status: 'left' }, 'u-1');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('membershipNotActive');
      }
    });
  });

  describe('canRemoveMember', () => {
    it('allows club owner to remove an approved member', () => {
      const res = canRemoveMember({ status: 'approved' }, 'owner-1', 'owner-1');
      expect(res.ok).toBe(true);
    });

    it('rejects if actor is not the club owner', () => {
      const res = canRemoveMember({ status: 'approved' }, 'stranger', 'owner-1');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('notClubOwner');
      }
    });

    it('rejects if member is not approved', () => {
      const res = canRemoveMember({ status: 'pending' }, 'owner-1', 'owner-1');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('memberNotApproved');
      }
    });
  });
});
