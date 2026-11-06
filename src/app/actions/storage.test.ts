/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  uploadImageAction,
  deleteImageAction,
  cleanupUnusedImagesAction,
} from './storage';
import * as serverAuth from '@/infrastructure/supabase/auth-guard';
import * as serverClient from '@/lib/supabase/server';
import * as imageUseCases from '@/application/image/image-use-cases';
import { ok } from '@/lib/result';

vi.mock('@/lib/supabase/server');
vi.mock('@/infrastructure/supabase/auth-guard');
vi.mock('@/application/image/image-use-cases');
vi.mock('@/infrastructure/supabase/supabase-image-storage-repository');

describe('storage server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(serverClient.createClient).mockReturnValue({} as any);
  });

  describe('uploadImageAction', () => {
    it('returns error when user is unauthenticated', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: null,
        profile: null,
        isApprovedOrganizer: false,
        isAdmin: false,
      });

      const fd = new FormData();
      const res = await uploadImageAction(fd);
      expect(res.error).toBe('unauthenticated');
    });

    it('returns error when category is invalid', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'user-1' } as any,
        profile: null,
        isApprovedOrganizer: true,
        isAdmin: false,
      });

      const fd = new FormData();
      fd.append('category', 'malicious');
      const res = await uploadImageAction(fd);
      expect(res.error).toBe('invalid_category');
    });

    it('returns error when file is missing or empty', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'user-1' } as any,
        profile: null,
        isApprovedOrganizer: true,
        isAdmin: false,
      });

      const fd = new FormData();
      fd.append('category', 'clubs');
      const res = await uploadImageAction(fd);
      expect(res.error).toBe('missing_file');
    });

    it('uploads valid image and returns publicUrl and path', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'user-1' } as any,
        profile: null,
        isApprovedOrganizer: true,
        isAdmin: false,
      });

      vi.mocked(imageUseCases.uploadEntityImageUseCase).mockResolvedValue(
        ok({
          publicUrl: 'http://cdn/images/clubs/user-1/badge.png',
          path: 'clubs/user-1/badge.png',
        })
      );

      const fakeFile = new File(['content'], 'badge.png', { type: 'image/png' });
      const fd = new FormData();
      fd.append('category', 'clubs');
      fd.append('file', fakeFile);

      const res = await uploadImageAction(fd);
      expect(res.success).toBe(true);
      expect(res.url).toBe('http://cdn/images/clubs/user-1/badge.png');
      expect(res.path).toBe('clubs/user-1/badge.png');
    });

    it('accepts avatars category', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'user-1' } as any,
        profile: null,
        isApprovedOrganizer: false,
        isAdmin: false,
      });

      vi.mocked(imageUseCases.uploadEntityImageUseCase).mockResolvedValue(
        ok({
          publicUrl: 'http://cdn/images/avatars/user-1/pic.png',
          path: 'avatars/user-1/pic.png',
        })
      );

      const fakeFile = new File(['content'], 'pic.png', { type: 'image/png' });
      const fd = new FormData();
      fd.append('category', 'avatars');
      fd.append('file', fakeFile);

      const res = await uploadImageAction(fd);
      expect(res.success).toBe(true);
      expect(res.url).toBe('http://cdn/images/avatars/user-1/pic.png');
    });
  });

  describe('deleteImageAction', () => {
    it('returns error when unauthenticated', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: null,
        profile: null,
        isApprovedOrganizer: false,
        isAdmin: false,
      });

      const res = await deleteImageAction('http://cdn/image.png');
      expect(res.error).toBe('unauthenticated');
    });

    it('deletes image successfully', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'user-1' } as any,
        profile: null,
        isApprovedOrganizer: true,
        isAdmin: false,
      });

      vi.mocked(imageUseCases.removeEntityImageUseCase).mockResolvedValue(ok(undefined));

      const res = await deleteImageAction('http://cdn/image.png');
      expect(res.success).toBe(true);
    });
  });

  describe('cleanupUnusedImagesAction', () => {
    it('rejects unauthenticated requests', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: null,
        profile: null,
        isApprovedOrganizer: false,
        isAdmin: false,
      });

      const res = await cleanupUnusedImagesAction();
      expect(res.error).toBe('unauthenticated');
    });

    it('rejects unauthorized users who are not admin or organizer', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'player-1' } as any,
        profile: null,
        isApprovedOrganizer: false,
        isAdmin: false,
      });

      const res = await cleanupUnusedImagesAction();
      expect(res.error).toBe('unauthorized');
    });

    it('runs cleanup and returns counts when authorized', async () => {
      vi.mocked(serverAuth.getAuthenticatedUserAccess).mockResolvedValue({
        user: { id: 'admin-1' } as any,
        profile: null,
        isApprovedOrganizer: false,
        isAdmin: true,
      });

      vi.mocked(imageUseCases.cleanupUnusedImagesUseCase).mockResolvedValue(
        ok({
          scannedCount: 10,
          deletedCount: 4,
          deletedPaths: ['clubs/u1/old.png', 'venues/u2/temp.jpg'],
        })
      );

      const res = await cleanupUnusedImagesAction();
      expect(res.success).toBe(true);
      expect(res.scannedCount).toBe(10);
      expect(res.deletedCount).toBe(4);
      expect(res.deletedPaths).toHaveLength(2);
    });
  });
});
