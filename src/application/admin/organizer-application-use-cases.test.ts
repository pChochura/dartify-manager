import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  submitOrganizerApplicationUseCase,
  listOrganizerApplicationsUseCase,
  reviewOrganizerApplicationUseCase,
} from './organizer-application-use-cases';
import {
  OrganizerApplicationRepository,
  OrganizerApplicationRecord,
} from './organizer-application-ports';
import { ok } from '@/lib/result';

describe('organizer-application-use-cases', () => {
  let mockRepo: OrganizerApplicationRepository;

  beforeEach(() => {
    mockRepo = {
      getUserAccessProfile: vi.fn(),
      getPendingApplicationForUser: vi.fn(),
      submitApplication: vi.fn(),
      listApplications: vi.fn(),
      reviewApplication: vi.fn(),
    };
  });

  describe('submitOrganizerApplicationUseCase', () => {
    it('fails when user is unauthenticated', async () => {
      const res = await submitOrganizerApplicationUseCase(mockRepo, '', {
        fullName: 'Jane Doe',
        venueName: 'The Bullseye Pub',
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.message).toBe('unauthorized');
    });

    it('fails when full name is empty', async () => {
      const res = await submitOrganizerApplicationUseCase(mockRepo, 'user-1', {
        fullName: '   ',
        venueName: 'The Bullseye Pub',
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.message).toBe('fullNameRequired');
    });

    it('fails when user is already an approved organizer', async () => {
      vi.mocked(mockRepo.getUserAccessProfile).mockResolvedValue({
        id: 'user-1',
        email: 'user@example.com',
        role: 'organizer',
        organizerStatus: 'approved',
        organizerApprovedAt: '2026-10-25T12:00:00Z',
        organizerRejectionReason: null,
      });

      const res = await submitOrganizerApplicationUseCase(mockRepo, 'user-1', {
        fullName: 'Jane Doe',
        venueName: 'The Bullseye Pub',
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.message).toBe('alreadyOrganizer');
    });

    it('submits successfully for player with status none and optional venueName', async () => {
      vi.mocked(mockRepo.getUserAccessProfile).mockResolvedValue({
        id: 'user-1',
        email: 'player@example.com',
        role: 'player',
        organizerStatus: 'none',
        organizerApprovedAt: null,
        organizerRejectionReason: null,
      });
      vi.mocked(mockRepo.submitApplication).mockResolvedValue(ok({ applicationId: 'app-1' }));

      const res = await submitOrganizerApplicationUseCase(mockRepo, 'user-1', {
        fullName: 'Jane Doe',
        venueName: 'The Bullseye Pub',
        city: 'Krakow',
      });
      expect(res.ok).toBe(true);
      expect(mockRepo.submitApplication).toHaveBeenCalledWith('user-1', {
        fullName: 'Jane Doe',
        venueName: 'The Bullseye Pub',
        city: 'Krakow',
        phone: undefined,
        notes: undefined,
      });
    });

    it('submits successfully without venueName (optional club)', async () => {
      vi.mocked(mockRepo.getUserAccessProfile).mockResolvedValue({
        id: 'user-1',
        email: 'player@example.com',
        role: 'player',
        organizerStatus: 'none',
        organizerApprovedAt: null,
        organizerRejectionReason: null,
      });
      vi.mocked(mockRepo.submitApplication).mockResolvedValue(ok({ applicationId: 'app-2' }));

      const res = await submitOrganizerApplicationUseCase(mockRepo, 'user-1', {
        fullName: 'Jan Kowalski',
      });
      expect(res.ok).toBe(true);
      expect(mockRepo.submitApplication).toHaveBeenCalledWith('user-1', {
        fullName: 'Jan Kowalski',
        venueName: undefined,
        city: undefined,
        phone: undefined,
        notes: undefined,
      });
    });
  });

  describe('listOrganizerApplicationsUseCase', () => {
    it('blocks non-admin users', async () => {
      vi.mocked(mockRepo.getUserAccessProfile).mockResolvedValue({
        id: 'user-2',
        email: 'player@example.com',
        role: 'player',
        organizerStatus: 'none',
        organizerApprovedAt: null,
        organizerRejectionReason: null,
      });

      const res = await listOrganizerApplicationsUseCase(mockRepo, 'user-2');
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.message).toBe('forbiddenAdminOnly');
    });

    it('allows admin users to view applications', async () => {
      vi.mocked(mockRepo.getUserAccessProfile).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@dartify.club',
        role: 'admin',
        organizerStatus: 'approved',
        organizerApprovedAt: '2026-10-25T12:00:00Z',
        organizerRejectionReason: null,
      });
      const sampleList: OrganizerApplicationRecord[] = [
        {
          id: 'app-1',
          userId: 'user-3',
          venueName: 'Darts Heaven',
          city: 'Warsaw',
          phone: null,
          notes: null,
          status: 'pending',
          rejectionReason: null,
          createdAt: '2026-10-25T13:00:00Z',
          reviewedAt: null,
          reviewedBy: null,
        },
      ];
      vi.mocked(mockRepo.listApplications).mockResolvedValue(sampleList);

      const res = await listOrganizerApplicationsUseCase(mockRepo, 'admin-1');
      expect(res.ok).toBe(true);
      if (res.ok) expect(res.value).toHaveLength(1);
    });
  });

  describe('reviewOrganizerApplicationUseCase', () => {
    it('allows admin to approve application', async () => {
      vi.mocked(mockRepo.getUserAccessProfile).mockResolvedValue({
        id: 'admin-1',
        email: 'admin@dartify.club',
        role: 'admin',
        organizerStatus: 'approved',
        organizerApprovedAt: '2026-10-25T12:00:00Z',
        organizerRejectionReason: null,
      });
      vi.mocked(mockRepo.reviewApplication).mockResolvedValue(ok({ status: 'approved' }));

      const res = await reviewOrganizerApplicationUseCase(mockRepo, 'admin-1', {
        applicationId: 'app-1',
        decision: 'approved',
      });
      expect(res.ok).toBe(true);
      expect(mockRepo.reviewApplication).toHaveBeenCalledWith('admin-1', {
        applicationId: 'app-1',
        decision: 'approved',
      });
    });
  });
});
