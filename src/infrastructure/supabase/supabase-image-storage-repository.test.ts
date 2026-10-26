/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from 'vitest';
import {
  createSupabaseImageStorageRepository,
  createSupabaseImageReferenceLookup,
} from './supabase-image-storage-repository';

describe('supabase-image-storage-repository', () => {
  describe('createSupabaseImageStorageRepository', () => {
    it('uploads image and retrieves public url', async () => {
      const mockStorage = {
        upload: vi.fn().mockResolvedValue({ data: { path: 'clubs/u1/logo.png' }, error: null }),
        getPublicUrl: vi.fn().mockReturnValue({
          data: { publicUrl: 'http://localhost:54321/storage/v1/object/public/images/clubs/u1/logo.png' },
        }),
        remove: vi.fn(),
        list: vi.fn(),
      };

      const mockClient = {
        storage: {
          from: vi.fn().mockReturnValue(mockStorage),
        },
      } as any;

      const repo = createSupabaseImageStorageRepository(mockClient);
      const res = await repo.uploadImage({
        bucket: 'images',
        path: 'clubs/u1/logo.png',
        fileBuffer: new Uint8Array([1, 2, 3]).buffer,
        contentType: 'image/png',
      });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.path).toBe('clubs/u1/logo.png');
        expect(res.value.publicUrl).toContain('clubs/u1/logo.png');
      }
      expect(mockStorage.upload).toHaveBeenCalledWith(
        'clubs/u1/logo.png',
        expect.any(ArrayBuffer),
        { contentType: 'image/png', upsert: true }
      );
    });

    it('returns error when storage upload fails', async () => {
      const mockStorage = {
        upload: vi.fn().mockResolvedValue({ data: null, error: new Error('S3 error') }),
        getPublicUrl: vi.fn(),
      };

      const mockClient = {
        storage: { from: vi.fn().mockReturnValue(mockStorage) },
      } as any;

      const repo = createSupabaseImageStorageRepository(mockClient);
      const res = await repo.uploadImage({
        bucket: 'images',
        path: 'clubs/u1/logo.png',
        fileBuffer: new Uint8Array([]).buffer,
        contentType: 'image/png',
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('S3 error');
      }
    });

    it('deletes image by path', async () => {
      const mockStorage = {
        remove: vi.fn().mockResolvedValue({ data: [{ name: 'clubs/u1/logo.png' }], error: null }),
      };

      const mockClient = {
        storage: { from: vi.fn().mockReturnValue(mockStorage) },
      } as any;

      const repo = createSupabaseImageStorageRepository(mockClient);
      const res = await repo.deleteImage({ bucket: 'images', path: 'clubs/u1/logo.png' });

      expect(res.ok).toBe(true);
      expect(mockStorage.remove).toHaveBeenCalledWith(['clubs/u1/logo.png']);
    });

    it('lists images recursively navigating subdirectories', async () => {
      const mockStorage = {
        list: vi.fn().mockImplementation((prefix: string) => {
          if (prefix === 'clubs') {
            return Promise.resolve({
              data: [
                { name: 'user-1', id: null }, // Directory
              ],
              error: null,
            });
          }
          if (prefix === 'clubs/user-1') {
            return Promise.resolve({
              data: [
                {
                  name: 'badge.png',
                  id: 'file-123',
                  created_at: '2026-10-26T12:00:00Z',
                  metadata: { size: 1024 },
                },
              ],
              error: null,
            });
          }
          return Promise.resolve({ data: [], error: null });
        }),
      };

      const mockClient = {
        storage: { from: vi.fn().mockReturnValue(mockStorage) },
      } as any;

      const repo = createSupabaseImageStorageRepository(mockClient);
      const res = await repo.listImages({ bucket: 'images', prefix: 'clubs' });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value).toHaveLength(1);
        expect(res.value[0].path).toBe('clubs/user-1/badge.png');
        expect(res.value[0].name).toBe('badge.png');
      }
    });
  });

  describe('createSupabaseImageReferenceLookup', () => {
    it('aggregates referenced image URLs from clubs, profiles, and leagues', async () => {
      const mockClubsQuery = {
        select: vi.fn().mockReturnThis(),
        not: vi.fn().mockResolvedValue({
          data: [{ logo_url: 'http://cdn/clubs/1.png' }, { logo_url: 'http://cdn/clubs/2.png' }],
          error: null,
        }),
      };

      const mockProfilesQuery = {
        select: vi.fn().mockResolvedValue({
          data: [
            { venue_image_url: 'http://cdn/venues/v1.png', avatar_url: null },
            { venue_image_url: null, avatar_url: 'http://cdn/avatars/a1.png' },
          ],
          error: null,
        }),
      };

      const mockLeaguesQuery = {
        select: vi.fn().mockReturnThis(),
        not: vi.fn().mockResolvedValue({
          data: [{ logo_url: 'http://cdn/leagues/l1.png' }],
          error: null,
        }),
      };

      const mockClient = {
        from: vi.fn().mockImplementation((table: string) => {
          if (table === 'clubs') return mockClubsQuery;
          if (table === 'profiles') return mockProfilesQuery;
          if (table === 'leagues') return mockLeaguesQuery;
          return { select: vi.fn().mockResolvedValue({ data: [], error: null }) };
        }),
      } as any;

      const lookup = createSupabaseImageReferenceLookup(mockClient);
      const res = await lookup.getAllReferencedImageUrls();

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value).toContain('http://cdn/clubs/1.png');
        expect(res.value).toContain('http://cdn/clubs/2.png');
        expect(res.value).toContain('http://cdn/venues/v1.png');
        expect(res.value).toContain('http://cdn/avatars/a1.png');
        expect(res.value).toContain('http://cdn/leagues/l1.png');
      }
    });
  });
});
