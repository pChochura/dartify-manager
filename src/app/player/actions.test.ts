/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { updatePlayerProfileAction } from './actions';
import * as serverClient from '@/lib/supabase/server';
import * as playerRepos from '@/infrastructure/supabase/player-dashboard-repository';
import * as storageRepos from '@/infrastructure/supabase/supabase-image-storage-repository';
import * as imageUseCases from '@/application/image/image-use-cases';
import { ok } from '@/lib/result';

vi.mock('@/lib/supabase/server');
vi.mock('@/infrastructure/supabase/player-dashboard-repository');
vi.mock('@/infrastructure/supabase/supabase-image-storage-repository');
vi.mock('@/application/image/image-use-cases');
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

describe('updatePlayerProfileAction with avatar storage', () => {
  let mockPlayerRepo: any;
  let mockStorageRepo: any;

  beforeEach(() => {
    vi.clearAllMocks();

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: 'player-1',
              user_metadata: {},
            },
          },
          error: null,
        }),
      },
    };

    vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

    mockPlayerRepo = {
      getPlayerProfile: vi.fn().mockResolvedValue({
        id: 'player-1',
        nickname: 'Viper',
        fullName: 'John Doe',
        avatarUrl: 'http://localhost:54321/storage/v1/object/public/images/avatars/player-1/old.png',
      }),
      updatePlayerProfile: vi.fn().mockResolvedValue(ok({ id: 'player-1' })),
    };

    mockStorageRepo = {
      uploadImage: vi.fn(),
      deleteImage: vi.fn().mockResolvedValue(ok(undefined)),
      deleteImages: vi.fn().mockResolvedValue(ok({ deletedCount: 1 })),
      listImages: vi.fn(),
      getPublicUrl: vi.fn(),
    };

    vi.mocked(playerRepos.createPlayerDashboardRepository).mockReturnValue(mockPlayerRepo);
    vi.mocked(storageRepos.createSupabaseImageStorageRepository).mockReturnValue(mockStorageRepo);
  });

  it('returns error when user is unauthenticated', async () => {
    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    };
    vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

    const fd = new FormData();
    fd.append('nickname', 'Anonymous');

    const res = await updatePlayerProfileAction(fd);
    expect(res.error).toBe('Authentication required.');
  });

  it('updates textual profile fields without touching avatar when no image provided', async () => {
    const fd = new FormData();
    fd.append('nickname', 'DartMaster');
    fd.append('fullName', 'Jane Doe');
    fd.append('phone', '+48 123 456 789');

    const res = await updatePlayerProfileAction(fd);
    expect(res.success).toBe(true);
    expect(imageUseCases.uploadEntityImageUseCase).not.toHaveBeenCalled();
    expect(imageUseCases.removeEntityImageUseCase).not.toHaveBeenCalled();
    expect(mockPlayerRepo.updatePlayerProfile).toHaveBeenCalledWith(
      'player-1',
      expect.objectContaining({
        nickname: 'DartMaster',
        fullName: 'Jane Doe',
        phone: '+48 123 456 789',
      })
    );
  });

  it('uploads new avatar image and cleans up old avatar from storage', async () => {
    vi.mocked(imageUseCases.uploadEntityImageUseCase).mockResolvedValue(
      ok({
        publicUrl: 'http://cdn/images/avatars/player-1/new.png',
        path: 'avatars/player-1/new.png',
      })
    );

    const fakeFile = new File(['avatar-bytes'], 'avatar.png', { type: 'image/png' });
    const fd = new FormData();
    fd.append('nickname', 'Viper');
    fd.append('avatarFile', fakeFile);

    const res = await updatePlayerProfileAction(fd);
    expect(res.success).toBe(true);
    expect(imageUseCases.uploadEntityImageUseCase).toHaveBeenCalledWith(
      mockStorageRepo,
      expect.objectContaining({
        category: 'avatars',
        userId: 'player-1',
        fileName: 'avatar.png',
      })
    );
    expect(mockPlayerRepo.updatePlayerProfile).toHaveBeenCalledWith(
      'player-1',
      expect.objectContaining({
        nickname: 'Viper',
        avatarUrl: 'http://cdn/images/avatars/player-1/new.png',
      })
    );
    expect(imageUseCases.removeEntityImageUseCase).toHaveBeenCalledWith(
      mockStorageRepo,
      'http://localhost:54321/storage/v1/object/public/images/avatars/player-1/old.png'
    );
  });

  it('removes avatar from storage when removeAvatar is true', async () => {
    const fd = new FormData();
    fd.append('nickname', 'Viper');
    fd.append('removeAvatar', 'true');

    const res = await updatePlayerProfileAction(fd);
    expect(res.success).toBe(true);
    expect(mockPlayerRepo.updatePlayerProfile).toHaveBeenCalledWith(
      'player-1',
      expect.objectContaining({
        nickname: 'Viper',
        avatarUrl: null,
      })
    );
    expect(imageUseCases.removeEntityImageUseCase).toHaveBeenCalledWith(
      mockStorageRepo,
      'http://localhost:54321/storage/v1/object/public/images/avatars/player-1/old.png'
    );
  });
});
