export type ClubMembershipStatus = 'pending' | 'approved' | 'rejected' | 'left' | 'removed';

export interface Club {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  city: string | null;
  address: string | null;
  website: string | null;
  requiresApproval: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClubMembership {
  id: string;
  clubId: string;
  userId: string;
  status: ClubMembershipStatus;
  requestedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
}

export interface ClubMemberView {
  membershipId: string;
  userId: string;
  fullName: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  status: ClubMembershipStatus;
  requestedAt: string;
  decidedAt: string | null;
}

export interface ClubWithStats {
  club: Club;
  memberCount: number;
  pendingCount?: number;
  ownerName?: string | null;
}

export interface CreateClubInput {
  name: string;
  slug?: string;
  description?: string | null;
  logoUrl?: string | null;
  city?: string | null;
  address?: string | null;
  website?: string | null;
  requiresApproval?: boolean;
}

export interface UpdateClubInput {
  name?: string;
  slug?: string;
  description?: string | null;
  logoUrl?: string | null;
  city?: string | null;
  address?: string | null;
  website?: string | null;
  requiresApproval?: boolean;
}
