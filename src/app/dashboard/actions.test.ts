/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { updateVenueSettingsAction } from './actions';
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

describe('updateVenueSettingsAction with image storage', () => {
  let mockPlayerRepo: any;
  let mockStorageRepo: any;

  beforeEach(() => {
    vi.clearAllMocks();

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: 'organizer-1',
              user_metadata: {},
            },
          },
          error: null,
        }),
        updateUser: vi.fn().mockResolvedValue({ data: {}, error: null }),
      },
    };

    vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase as any);

    mockPlayerRepo = {
      getPlayerProfile: vi.fn().mockResolvedValue({
        id: 'organizer-1',
        venueName: 'The Bullseye Pub',
        venueImageUrl: 'http://localhost:54321/storage/v1/object/public/images/venues/organizer-1/old.png',
      }),
      updatePlayerProfile: vi.fn().mockResolvedValue(ok({ id: 'organizer-1' })),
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

  it('uploads new venue image and deletes old venue image', async () => {
    vi.mocked(imageUseCases.uploadEntityImageUseCase).mockResolvedValue(
      ok({
        publicUrl: 'http://cdn/images/venues/organizer-1/new.png',
        path: 'venues/organizer-1/new.png',
      })
    );

    const fakeFile = new File(['data'], 'venue.png', { type: 'image/png' });
    const fd = new FormData();
    fd.append('venueName', 'The Bullseye Pub');
    fd.append('venueImageFile', fakeFile);

    const res = await updateVenueSettingsAction(fd);
    expect(res.success).toBe(true);
    expect(imageUseCases.uploadEntityImageUseCase).toHaveBeenCalledWith(
      mockStorageRepo,
      expect.objectContaining({
        category: 'venues',
        userId: 'organizer-1',
        fileName: 'venue.png',
      })
    );
    expect(imageUseCases.removeEntityImageUseCase).toHaveBeenCalledWith(
      mockStorageRepo,
      'http://localhost:54321/storage/v1/object/public/images/venues/organizer-1/old.png'
    );
  });

  it('removes venue image from storage when removeVenueImage is true', async () => {
    const fd = new FormData();
    fd.append('venueName', 'The Bullseye Pub');
    fd.append('removeVenueImage', 'true');

    const res = await updateVenueSettingsAction(fd);
    expect(res.success).toBe(true);
    expect(imageUseCases.removeEntityImageUseCase).toHaveBeenCalledWith(
      mockStorageRepo,
      'http://localhost:54321/storage/v1/object/public/images/venues/organizer-1/old.png'
    );
  });
});
