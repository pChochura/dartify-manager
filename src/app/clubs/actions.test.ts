/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createClubAction, updateClubAction, deleteClubAction } from './actions';
import * as serverAuth from '@/infrastructure/supabase/auth-guard';
import * as serverClient from '@/lib/supabase/server';
import * as clubRepos from '@/infrastructure/supabase/club-repositories';
import * as storageRepos from '@/infrastructure/supabase/supabase-image-storage-repository';
import * as subRepos from '@/infrastructure/supabase/subscription-repository';
import * as imageUseCases from '@/application/image/image-use-cases';
import { ok } from '@/lib/result';

vi.mock('@/lib/supabase/server');
vi.mock('@/infrastructure/supabase/auth-guard');
vi.mock('@/infrastructure/supabase/club-repositories');
vi.mock('@/infrastructure/supabase/supabase-image-storage-repository');
vi.mock('@/infrastructure/supabase/subscription-repository');
vi.mock('@/application/image/image-use-cases');
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

describe('club server actions with image storage', () => {
  let mockClubRepo: any;
  let mockStorageRepo: any;
  let mockSubRepo: any;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(serverClient.createClient).mockReturnValue({} as any);

    mockSubRepo = {
      getSubscription: vi.fn().mockResolvedValue({
        userId: 'user-1',
        tier: 'starter',
        status: 'active',
        subscribedAt: '2026-01-01T00:00:00Z',
        cycleAnchorDay: 1,
      }),
      getCycleStartsCount: vi.fn().mockResolvedValue(0),
      getActiveTournamentsCount: vi.fn().mockResolvedValue(0),
      startTournamentWithGuard: vi.fn(),
    };
    vi.mocked(subRepos.createSubscriptionRepository).mockReturnValue(mockSubRepo);

    mockClubRepo = {
      create: vi.fn().mockResolvedValue(ok({ id: 'club-1', slug: 'darts-club', name: 'Darts Club' })),
      update: vi.fn().mockResolvedValue(ok({ id: 'club-1', slug: 'darts-club', name: 'Darts Club' })),
      delete: vi.fn().mockResolvedValue(ok(true)),
      getById: vi.fn().mockResolvedValue({
        id: 'club-1',
        name: 'Darts Club',
        slug: 'darts-club',
        logoUrl: 'http://localhost:54321/storage/v1/object/public/images/clubs/u1/old.png',
        ownerId: 'user-1',
      }),
      isSlugAvailable: vi.fn().mockResolvedValue(true),
    };

    mockStorageRepo = {
      uploadImage: vi.fn(),
      deleteImage: vi.fn().mockResolvedValue(ok(undefined)),
      deleteImages: vi.fn().mockResolvedValue(ok({ deletedCount: 1 })),
      listImages: vi.fn(),
      getPublicUrl: vi.fn(),
    };

    vi.mocked(clubRepos.createSupabaseClubRepository).mockReturnValue(mockClubRepo);
    vi.mocked(storageRepos.createSupabaseImageStorageRepository).mockReturnValue(mockStorageRepo);
  });

  describe('createClubAction', () => {
    it('uploads logo file if provided in FormData', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'user-1' } as any,
        profile: null,
        isApprovedOrganizer: true,
        isAdmin: false,
      });

      vi.mocked(imageUseCases.uploadEntityImageUseCase).mockResolvedValue(
        ok({
          publicUrl: 'http://cdn/images/clubs/user-1/logo.png',
          path: 'clubs/user-1/logo.png',
        })
      );

      const fakeFile = new File(['data'], 'logo.png', { type: 'image/png' });
      const fd = new FormData();
      fd.append('name', 'Steel Tip Club');
      fd.append('logoFile', fakeFile);

      const res = await createClubAction(fd);
      expect(res.success).toBe(true);
      expect(imageUseCases.uploadEntityImageUseCase).toHaveBeenCalledWith(
        mockStorageRepo,
        expect.objectContaining({
          category: 'clubs',
          userId: 'user-1',
          fileName: 'logo.png',
        })
      );
    });

    it('cleans up uploaded file if club creation in database fails', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'user-1' } as any,
        profile: null,
        isApprovedOrganizer: true,
        isAdmin: false,
      });

      vi.mocked(imageUseCases.uploadEntityImageUseCase).mockResolvedValue(
        ok({
          publicUrl: 'http://cdn/images/clubs/user-1/logo.png',
          path: 'clubs/user-1/logo.png',
        })
      );

      mockClubRepo.create.mockResolvedValue({
        ok: false,
        error: { code: 'conflict', message: 'slugAlreadyTaken' },
      });

      const fakeFile = new File(['data'], 'logo.png', { type: 'image/png' });
      const fd = new FormData();
      fd.append('name', 'Steel Tip Club');
      fd.append('logoFile', fakeFile);

      const res = await createClubAction(fd);
      expect(res.error).toBe('slugAlreadyTaken');
      expect(mockStorageRepo.deleteImage).toHaveBeenCalledWith({
        bucket: 'images',
        path: 'clubs/user-1/logo.png',
      });
    });
  });

  describe('updateClubAction', () => {
    it('removes old image when new image file replaces it', async () => {
      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }),
        },
      };
      vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

      vi.mocked(imageUseCases.uploadEntityImageUseCase).mockResolvedValue(
        ok({
          publicUrl: 'http://cdn/images/clubs/user-1/new.png',
          path: 'clubs/user-1/new.png',
        })
      );

      const fakeFile = new File(['data'], 'new.png', { type: 'image/png' });
      const fd = new FormData();
      fd.append('name', 'Darts Club');
      fd.append('logoFile', fakeFile);

      const res = await updateClubAction('club-1', fd);
      expect(res.success).toBe(true);
      expect(imageUseCases.removeEntityImageUseCase).toHaveBeenCalledWith(
        mockStorageRepo,
        'http://localhost:54321/storage/v1/object/public/images/clubs/u1/old.png'
      );
    });

    it('removes old image when removeLogo flag is true', async () => {
      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }),
        },
      };
      vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

      const fd = new FormData();
      fd.append('name', 'Darts Club');
      fd.append('removeLogo', 'true');

      const res = await updateClubAction('club-1', fd);
      expect(res.success).toBe(true);
      expect(imageUseCases.removeEntityImageUseCase).toHaveBeenCalledWith(
        mockStorageRepo,
        'http://localhost:54321/storage/v1/object/public/images/clubs/u1/old.png'
      );
    });
  });

  describe('deleteClubAction', () => {
    it('removes image from storage when club is deleted', async () => {
      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null }),
        },
      };
      vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

      const res = await deleteClubAction('club-1');
      expect(res.success).toBe(true);
      expect(imageUseCases.removeEntityImageUseCase).toHaveBeenCalledWith(
        mockStorageRepo,
        'http://localhost:54321/storage/v1/object/public/images/clubs/u1/old.png'
      );
    });
  });
});
