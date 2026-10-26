import { Result, ok, err } from '@/lib/result';
import { canApplyForOrganizer, isAdmin } from '@/domain/user/role';
import {
  OrganizerApplicationRecord,
  OrganizerApplicationRepository,
  ReviewOrganizerApplicationInput,
  SubmitOrganizerApplicationInput,
  UserAccessProfile,
} from './organizer-application-ports';

export async function submitOrganizerApplicationUseCase(
  repo: OrganizerApplicationRepository,
  userId: string,
  input: SubmitOrganizerApplicationInput
): Promise<Result<{ applicationId: string }>> {
  if (!userId) {
    return err('unauthorized', 'unauthorized');
  }

  const trimmedFullName = input.fullName?.trim();
  if (!trimmedFullName) {
    return err('invalid_input', 'fullNameRequired');
  }

  const trimmedVenue = input.venueName?.trim() || undefined;

  const profile = await repo.getUserAccessProfile(userId);
  if (!profile) {
    return err('not_found', 'userNotFound');
  }

  if (profile.role === 'admin' || profile.organizerStatus === 'approved') {
    return err('conflict', 'alreadyOrganizer');
  }

  if (!canApplyForOrganizer(profile.organizerStatus)) {
    return err('conflict', 'applicationAlreadyPending');
  }

  return repo.submitApplication(userId, {
    fullName: trimmedFullName,
    venueName: trimmedVenue,
    city: input.city?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
  });
}

export async function listOrganizerApplicationsUseCase(
  repo: OrganizerApplicationRepository,
  currentUserId: string,
  filter?: { status?: OrganizerApplicationRecord['status'] }
): Promise<Result<OrganizerApplicationRecord[]>> {
  if (!currentUserId) {
    return err('unauthorized', 'unauthorized');
  }

  const profile = await repo.getUserAccessProfile(currentUserId);
  if (!profile || !isAdmin(profile.role)) {
    return err('unauthorized', 'forbiddenAdminOnly');
  }

  const list = await repo.listApplications(filter);
  return ok(list);
}

export async function reviewOrganizerApplicationUseCase(
  repo: OrganizerApplicationRepository,
  adminUserId: string,
  input: ReviewOrganizerApplicationInput
): Promise<Result<{ status: string }>> {
  if (!adminUserId) {
    return err('unauthorized', 'unauthorized');
  }

  const profile = await repo.getUserAccessProfile(adminUserId);
  if (!profile || !isAdmin(profile.role)) {
    return err('unauthorized', 'forbiddenAdminOnly');
  }

  if (input.decision !== 'approved' && input.decision !== 'rejected') {
    return err('invalid_input', 'invalidDecision');
  }

  return repo.reviewApplication(adminUserId, input);
}

export async function getUserAccessProfileUseCase(
  repo: OrganizerApplicationRepository,
  userId: string
): Promise<UserAccessProfile | null> {
  if (!userId) return null;
  return repo.getUserAccessProfile(userId);
}
