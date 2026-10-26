import { Result } from '@/lib/result';
import { UserRole, OrganizerStatus } from '@/domain/user/role';

export interface OrganizerApplicationRecord {
  id: string;
  userId: string;
  venueName: string;
  city: string | null;
  phone: string | null;
  notes: string | null;
  status: OrganizerStatus;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  applicant?: {
    email: string;
    fullName: string | null;
    nickname: string | null;
  };
}

export interface SubmitOrganizerApplicationInput {
  fullName: string;
  venueName?: string;
  city?: string;
  phone?: string;
  notes?: string;
}

export interface ReviewOrganizerApplicationInput {
  applicationId: string;
  decision: 'approved' | 'rejected';
  reason?: string;
}

export interface UserAccessProfile {
  id: string;
  email: string;
  role: UserRole;
  organizerStatus: OrganizerStatus;
  organizerApprovedAt: string | null;
  organizerRejectionReason: string | null;
}

export interface OrganizerApplicationRepository {
  getUserAccessProfile(userId: string): Promise<UserAccessProfile | null>;
  getPendingApplicationForUser(userId: string): Promise<OrganizerApplicationRecord | null>;
  submitApplication(userId: string, input: SubmitOrganizerApplicationInput): Promise<Result<{ applicationId: string }>>;
  listApplications(filter?: { status?: OrganizerStatus }): Promise<OrganizerApplicationRecord[]>;
  reviewApplication(adminUserId: string, input: ReviewOrganizerApplicationInput): Promise<Result<{ status: string }>>;
}
