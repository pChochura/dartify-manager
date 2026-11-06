import { describe, it, expect, vi } from 'vitest';
import {
  uploadEntityImageUseCase,
  removeEntityImageUseCase,
  cleanupUnusedImagesUseCase,
  IMAGES_BUCKET,
} from './image-use-cases';
import type { ImageStoragePort, ImageReferenceLookupPort, StoredImageItem } from './image-ports';
import { ok } from '@/lib/result';

describe('image-use-cases', () => {
  const createMockStorage = (): ImageStoragePort => ({
    uploadImage: vi.fn().mockResolvedValue(
      ok({
        publicUrl: 'http://localhost:54321/storage/v1/object/public/images/clubs/u1/123.png',
        path: 'clubs/u1/123.png',
      })
    ),
    deleteImage: vi.fn().mockResolvedValue(ok(undefined)),
    deleteImages: vi.fn().mockImplementation(async ({ paths }: { paths: string[] }) =>
      ok({ deletedCount: paths.length })
    ),
    listImages: vi.fn().mockResolvedValue(ok([])),
    getPublicUrl: vi
      .fn()
      .mockImplementation(
        ({ bucket, path }: { bucket: string; path: string }) =>
          `http://localhost:54321/storage/v1/object/public/${bucket}/${path}`
      ),
  });

  const createMockLookup = (urls: string[] = []): ImageReferenceLookupPort => ({
    getAllReferencedImageUrls: vi.fn().mockResolvedValue(ok(urls)),
  });

  describe('uploadEntityImageUseCase', () => {
    it('uploads valid image and returns publicUrl and path', async () => {
      const storage = createMockStorage();
      const res = await uploadEntityImageUseCase(storage, {
        category: 'clubs',
        userId: 'user-1',
        fileName: 'badge.png',
        fileSize: 2048,
        mimeType: 'image/png',
        fileBuffer: new Uint8Array([1, 2, 3]).buffer,
      });

      expect(res.ok).toBe(true);
      expect(storage.uploadImage).toHaveBeenCalledTimes(1);
      const callArgs = (storage.uploadImage as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(callArgs.bucket).toBe(IMAGES_BUCKET);
      expect(callArgs.path.startsWith('clubs/user-1/')).toBe(true);
      expect(callArgs.contentType).toBe('image/png');
    });

    it('rejects oversized files before uploading', async () => {
      const storage = createMockStorage();
      const res = await uploadEntityImageUseCase(storage, {
        category: 'venues',
        userId: 'user-1',
        fileName: 'huge.jpg',
        fileSize: 10 * 1024 * 1024,
        mimeType: 'image/jpeg',
        fileBuffer: new Uint8Array([1]).buffer,
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('file_too_large');
      }
      expect(storage.uploadImage).not.toHaveBeenCalled();
    });

    it('rejects non-image mime types before uploading', async () => {
      const storage = createMockStorage();
      const res = await uploadEntityImageUseCase(storage, {
        category: 'venues',
        userId: 'user-1',
        fileName: 'malicious.sh',
        fileSize: 100,
        mimeType: 'application/x-sh',
        fileBuffer: new Uint8Array([1]).buffer,
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('invalid_file_type');
      }
      expect(storage.uploadImage).not.toHaveBeenCalled();
    });
  });

  describe('removeEntityImageUseCase', () => {
    it('removes storage image when URL belongs to images bucket', async () => {
      const storage = createMockStorage();
      const url = 'http://localhost:54321/storage/v1/object/public/images/clubs/u1/logo.png';
      const res = await removeEntityImageUseCase(storage, url);

      expect(res.ok).toBe(true);
      expect(storage.deleteImage).toHaveBeenCalledWith({
        bucket: IMAGES_BUCKET,
        path: 'clubs/u1/logo.png',
      });
    });

    it('silently ignores external image URLs', async () => {
      const storage = createMockStorage();
      const res = await removeEntityImageUseCase(storage, 'https://imgur.com/image.png');

      expect(res.ok).toBe(true);
      expect(storage.deleteImage).not.toHaveBeenCalled();
    });

    it('silently ignores null or empty URLs', async () => {
      const storage = createMockStorage();
      expect((await removeEntityImageUseCase(storage, null)).ok).toBe(true);
      expect((await removeEntityImageUseCase(storage, '')).ok).toBe(true);
      expect(storage.deleteImage).not.toHaveBeenCalled();
    });
  });

  describe('cleanupUnusedImagesUseCase', () => {
    it('deletes unreferenced images while preserving actively referenced ones', async () => {
      const usedUrl = 'http://localhost:54321/storage/v1/object/public/images/clubs/u1/active.png';
      const storage = createMockStorage();
      const lookup = createMockLookup([usedUrl]);

      const oldTimestamp = new Date(Date.now() - 3600 * 1000).toISOString();

      const storedItems: StoredImageItem[] = [
        { name: 'active.png', path: 'clubs/u1/active.png', createdAt: oldTimestamp },
        { name: 'orphan1.png', path: 'clubs/u1/orphan1.png', createdAt: oldTimestamp },
        { name: 'orphan2.jpg', path: 'venues/u2/orphan2.jpg', createdAt: oldTimestamp },
        { name: 'orphan3.png', path: 'avatars/u3/orphan3.png', createdAt: oldTimestamp },
      ];

      (storage.listImages as ReturnType<typeof vi.fn>).mockImplementation(
        async ({ prefix }: { prefix: string }) => {
          return ok(storedItems.filter((i) => i.path.startsWith(prefix)));
        }
      );

      const res = await cleanupUnusedImagesUseCase(storage, lookup, { gracePeriodMs: 60 * 1000 });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.scannedCount).toBe(4);
        expect(res.value.deletedCount).toBe(3);
        expect(res.value.deletedPaths).toEqual([
          'clubs/u1/orphan1.png',
          'venues/u2/orphan2.jpg',
          'avatars/u3/orphan3.png',
        ]);
      }

      expect(storage.deleteImages).toHaveBeenCalledWith({
        bucket: IMAGES_BUCKET,
        paths: ['clubs/u1/orphan1.png', 'venues/u2/orphan2.jpg', 'avatars/u3/orphan3.png'],
      });
    });

    it('preserves newly uploaded unreferenced images within grace period', async () => {
      const storage = createMockStorage();
      const lookup = createMockLookup([]); // No active images in DB

      const justNow = new Date().toISOString(); // Brand new upload
      const oldTime = new Date(Date.now() - 3600 * 1000).toISOString(); // 1 hour old

      (storage.listImages as ReturnType<typeof vi.fn>).mockImplementation(
        async ({ prefix }: { prefix: string }) => {
          if (prefix === 'clubs') {
            return ok([
              { name: 'in-flight.png', path: 'clubs/u1/in-flight.png', createdAt: justNow },
              { name: 'dangling.png', path: 'clubs/u1/dangling.png', createdAt: oldTime },
            ]);
          }
          return ok([]);
        }
      );

      const res = await cleanupUnusedImagesUseCase(storage, lookup, {
        gracePeriodMs: 15 * 60 * 1000,
      });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.deletedCount).toBe(1);
        expect(res.value.deletedPaths).toEqual(['clubs/u1/dangling.png']);
      }
    });
  });
});
