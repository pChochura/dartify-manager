import type { ClubRepository, ClubMembershipRepository } from './ports';
import type {
  Club,
  ClubMembership,
  ClubMembershipStatus,
  ClubMemberView,
  ClubWithStats,
  CreateClubInput,
  UpdateClubInput,
} from '@/domain/club/types';
import { slugifyClubName, validateClubInput } from '@/domain/club/validation';
import { canRequestMembership } from '@/domain/club/membership';
import { err, ok, type Result } from '@/lib/result';

export async function createClub(
  repo: ClubRepository,
  ownerId: string,
  input: CreateClubInput
): Promise<Result<Club>> {
  if (!ownerId) {
    return err('unauthorized', 'unauthenticated');
  }

  const validation = validateClubInput(input);
  if (!validation.ok) {
    return validation;
  }

  const name = input.name.trim();
  let baseSlug = input.slug?.trim() ? slugifyClubName(input.slug) : slugifyClubName(name);
  if (!baseSlug) {
    baseSlug = 'club';
  }

  let finalSlug = baseSlug;
  let counter = 1;
  while (!(await repo.isSlugAvailable(finalSlug))) {
    counter++;
    finalSlug = `${baseSlug}-${counter}`;
  }

  return repo.create({
    ownerId,
    name,
    slug: finalSlug,
    description: input.description?.trim() || null,
    logoUrl: input.logoUrl?.trim() || null,
    city: input.city?.trim() || null,
    address: input.address?.trim() || null,
    website: input.website?.trim() || null,
    requiresApproval: input.requiresApproval ?? true,
  });
}

export async function updateClub(
  repo: ClubRepository,
  ownerId: string,
  clubId: string,
  input: UpdateClubInput
): Promise<Result<Club>> {
  if (!ownerId) {
    return err('unauthorized', 'unauthenticated');
  }

  const existing = await repo.getById(clubId);
  if (!existing) {
    return err('not_found', 'clubNotFound');
  }

  if (existing.ownerId !== ownerId) {
    return err('unauthorized', 'notClubOwner');
  }

  const validation = validateClubInput(input, true);
  if (!validation.ok) {
    return validation;
  }

  let finalSlug: string | undefined = undefined;
  if (input.slug !== undefined) {
    const rawSlug = input.slug.trim();
    if (rawSlug && rawSlug !== existing.slug) {
      finalSlug = slugifyClubName(rawSlug);
      const isAvailable = await repo.isSlugAvailable(finalSlug, clubId);
      if (!isAvailable) {
        return err('conflict', 'slugAlreadyTaken');
      }
    }
  }

  const updates: Partial<Omit<Club, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = {};
  if (input.name !== undefined) updates.name = input.name.trim();
  if (finalSlug !== undefined) updates.slug = finalSlug;
  if (input.description !== undefined) updates.description = input.description?.trim() || null;
  if (input.logoUrl !== undefined) updates.logoUrl = input.logoUrl?.trim() || null;
  if (input.city !== undefined) updates.city = input.city?.trim() || null;
  if (input.address !== undefined) updates.address = input.address?.trim() || null;
  if (input.website !== undefined) updates.website = input.website?.trim() || null;
  if (input.requiresApproval !== undefined) updates.requiresApproval = input.requiresApproval;

  return repo.update(clubId, ownerId, updates);
}

export async function deleteClub(
  repo: ClubRepository,
  ownerId: string,
  clubId: string
): Promise<Result<true>> {
  if (!ownerId) {
    return err('unauthorized', 'unauthenticated');
  }

  const existing = await repo.getById(clubId);
  if (!existing) {
    return err('not_found', 'clubNotFound');
  }

  if (existing.ownerId !== ownerId) {
    return err('unauthorized', 'notClubOwner');
  }

  return repo.delete(clubId, ownerId);
}

export async function getClubBySlug(
  repo: ClubRepository,
  slug: string
): Promise<Result<Club>> {
  const club = await repo.getBySlug(slug);
  if (!club) {
    return err('not_found', 'clubNotFound');
  }
  return ok(club);
}

export async function listPublicClubs(
  repo: ClubRepository,
  query?: string
): Promise<Result<ClubWithStats[]>> {
  const clubs = await repo.listPublicClubs(query);
  return ok(clubs);
}

export async function listOwnerClubs(
  repo: ClubRepository,
  ownerId: string
): Promise<Result<ClubWithStats[]>> {
  if (!ownerId) {
    return err('unauthorized', 'unauthenticated');
  }
  const clubs = await repo.listByOwner(ownerId);
  return ok(clubs);
}

export async function requestClubMembership(
  membershipRepo: ClubMembershipRepository,
  userId: string,
  clubId: string
): Promise<Result<ClubMembership>> {
  if (!userId) {
    return err('unauthorized', 'unauthenticated');
  }

  const current = await membershipRepo.getActiveMembershipForUser(userId);
  if (current) {
    const check = canRequestMembership(current.status);
    if (!check.ok) return check;
  }

  return membershipRepo.request(userId, clubId);
}

export async function decideClubMembership(
  membershipRepo: ClubMembershipRepository,
  ownerId: string,
  membershipId: string,
  approve: boolean
): Promise<Result<ClubMembership>> {
  if (!ownerId) {
    return err('unauthorized', 'unauthenticated');
  }

  return membershipRepo.decide(membershipId, ownerId, approve);
}

export async function leaveClub(
  membershipRepo: ClubMembershipRepository,
  userId: string,
  clubId: string
): Promise<Result<true>> {
  if (!userId) {
    return err('unauthorized', 'unauthenticated');
  }

  return membershipRepo.leave(userId, clubId);
}

export async function removeClubMember(
  membershipRepo: ClubMembershipRepository,
  ownerId: string,
  membershipId: string
): Promise<Result<true>> {
  if (!ownerId) {
    return err('unauthorized', 'unauthenticated');
  }

  return membershipRepo.removeMember(membershipId, ownerId);
}

export async function getClubMembers(
  membershipRepo: ClubMembershipRepository,
  clubId: string,
  status?: ClubMembershipStatus
): Promise<Result<ClubMemberView[]>> {
  const members = await membershipRepo.getMembers(clubId, status);
  return ok(members);
}
