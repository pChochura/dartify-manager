import type { ClubMembership, ClubMembershipStatus } from './types';
import { err, ok, type Result } from '@/lib/result';

export function isActiveMembership(status: ClubMembershipStatus): boolean {
  return status === 'pending' || status === 'approved';
}

export function determineInitialMembershipStatus(requiresApproval: boolean): ClubMembershipStatus {
  return requiresApproval ? 'pending' : 'approved';
}

export function canRequestMembership(
  currentStatus: ClubMembershipStatus | null | undefined
): Result<void> {
  if (currentStatus && isActiveMembership(currentStatus)) {
    return err('conflict', 'alreadyHasActiveMembership');
  }
  return ok(undefined);
}

export function canDecideMembership(
  membership: Pick<ClubMembership, 'status'>,
  actorId: string,
  clubOwnerId: string
): Result<void> {
  if (actorId !== clubOwnerId) {
    return err('unauthorized', 'notClubOwner');
  }
  if (membership.status !== 'pending') {
    return err('invalid_state', 'membershipNotPending');
  }
  return ok(undefined);
}

export function canLeaveClub(
  membership: Pick<ClubMembership, 'userId' | 'status'>,
  actorId: string
): Result<void> {
  if (membership.userId !== actorId) {
    return err('unauthorized', 'notMembershipOwner');
  }
  if (!isActiveMembership(membership.status)) {
    return err('invalid_state', 'membershipNotActive');
  }
  return ok(undefined);
}

export function canRemoveMember(
  membership: Pick<ClubMembership, 'status'>,
  actorId: string,
  clubOwnerId: string
): Result<void> {
  if (actorId !== clubOwnerId) {
    return err('unauthorized', 'notClubOwner');
  }
  if (membership.status !== 'approved') {
    return err('invalid_state', 'memberNotApproved');
  }
  return ok(undefined);
}
