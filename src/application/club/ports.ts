import type {
  Club,
  ClubMembership,
  ClubMembershipStatus,
  ClubMemberView,
  ClubWithStats,
} from '@/domain/club/types';
import type { Result } from '@/lib/result';

export interface ClubRepository {
  create(club: Omit<Club, 'id' | 'createdAt' | 'updatedAt'>): Promise<Result<Club>>;
  update(
    id: string,
    ownerId: string,
    updates: Partial<Omit<Club, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ): Promise<Result<Club>>;
  delete(id: string, ownerId: string): Promise<Result<true>>;
  getById(id: string): Promise<Club | null>;
  getBySlug(slug: string): Promise<Club | null>;
  listByOwner(ownerId: string): Promise<ClubWithStats[]>;
  listPublicClubs(query?: string): Promise<ClubWithStats[]>;
  isSlugAvailable(slug: string, excludeClubId?: string): Promise<boolean>;
}

export interface ClubMembershipRepository {
  request(userId: string, clubId: string): Promise<Result<ClubMembership>>;
  decide(membershipId: string, ownerId: string, approve: boolean): Promise<Result<ClubMembership>>;
  leave(userId: string, clubId: string): Promise<Result<true>>;
  removeMember(membershipId: string, ownerId: string): Promise<Result<true>>;
  getMembers(clubId: string, status?: ClubMembershipStatus): Promise<ClubMemberView[]>;
  getMembershipById(membershipId: string): Promise<ClubMembership | null>;
  getActiveMembershipForUser(userId: string): Promise<(ClubMembership & { club: Club }) | null>;
  getMemberForUser(clubId: string, userId: string): Promise<ClubMemberView | null>;
}
