import { describe, it, expect } from 'vitest';
import {
  validateImageFileMetadata,
  MAX_IMAGE_SIZE_BYTES,
  getStoragePathFromUrl,
  isStorageBucketUrl,
  generateStoragePath,
} from './image-rules';

describe('image-rules', () => {
  describe('validateImageFileMetadata', () => {
    it('accepts valid JPEG, PNG, WEBP, and GIF files within size limit', () => {
      const validCases = [
        { size: 1024, mimeType: 'image/jpeg', name: 'photo.jpg' },
        { size: 2 * 1024 * 1024, mimeType: 'image/png', name: 'logo.png' },
        { size: 500_000, mimeType: 'image/webp', name: 'banner.webp' },
        { size: 100_000, mimeType: 'image/gif', name: 'anim.gif' },
      ];

      for (const validCase of validCases) {
        const res = validateImageFileMetadata(validCase);
        expect(res.ok).toBe(true);
      }
    });

    it('rejects files larger than MAX_IMAGE_SIZE_BYTES', () => {
      const oversized = {
        size: MAX_IMAGE_SIZE_BYTES + 1,
        mimeType: 'image/png',
        name: 'huge.png',
      };
      const res = validateImageFileMetadata(oversized);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('file_too_large');
      }
    });

    it('rejects empty or zero-byte files', () => {
      const zeroByte = {
        size: 0,
        mimeType: 'image/jpeg',
        name: 'empty.jpg',
      };
      const res = validateImageFileMetadata(zeroByte);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('empty_file');
      }
    });

    it('rejects unsupported MIME types like PDF, SVG, executable', () => {
      const invalidTypes = [
        { size: 1024, mimeType: 'application/pdf', name: 'document.pdf' },
        { size: 1024, mimeType: 'image/svg+xml', name: 'vector.svg' },
        { size: 1024, mimeType: 'text/plain', name: 'script.txt' },
        { size: 1024, mimeType: 'video/mp4', name: 'clip.mp4' },
      ];

      for (const invalid of invalidTypes) {
        const res = validateImageFileMetadata(invalid);
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.error.message).toBe('invalid_file_type');
        }
      }
    });

    it('rejects files where extension does not match allowed image extensions', () => {
      const mismatch = {
        size: 1024,
        mimeType: 'image/png',
        name: 'malicious.exe',
      };
      const res = validateImageFileMetadata(mismatch);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('invalid_file_type');
      }
    });
  });

  describe('getStoragePathFromUrl & isStorageBucketUrl', () => {
    it('extracts storage path from Supabase public storage URL', () => {
      const url =
        'http://127.0.0.1:54321/storage/v1/object/public/images/clubs/user-123/1700000000-logo.png';
      expect(getStoragePathFromUrl(url, 'images')).toBe('clubs/user-123/1700000000-logo.png');
      expect(isStorageBucketUrl(url, 'images')).toBe(true);
    });

    it('extracts storage path from Supabase signed URL', () => {
      const url =
        'https://myproject.supabase.co/storage/v1/object/sign/images/venues/user-456/photo.jpg?token=abc123xyz';
      expect(getStoragePathFromUrl(url, 'images')).toBe('venues/user-456/photo.jpg');
      expect(isStorageBucketUrl(url, 'images')).toBe(true);
    });

    it('extracts storage path from relative bucket path', () => {
      const url = '/images/clubs/user-123/avatar.webp';
      expect(getStoragePathFromUrl(url, 'images')).toBe('clubs/user-123/avatar.webp');
      expect(isStorageBucketUrl(url, 'images')).toBe(true);
    });

    it('returns null for external URLs from other domains or buckets', () => {
      expect(getStoragePathFromUrl('https://example.com/images/clubs/logo.png', 'images')).toBe(
        null
      );
      expect(
        getStoragePathFromUrl(
          'http://127.0.0.1:54321/storage/v1/object/public/otherbucket/file.png',
          'images'
        )
      ).toBe(null);
      expect(getStoragePathFromUrl('', 'images')).toBe(null);
      expect(getStoragePathFromUrl(null, 'images')).toBe(null);
      expect(getStoragePathFromUrl(undefined, 'images')).toBe(null);
      expect(isStorageBucketUrl('https://example.com/logo.png', 'images')).toBe(false);
    });
  });

  describe('generateStoragePath', () => {
    it('generates path with category, userId, and sanitized filename', () => {
      const path = generateStoragePath({
        category: 'clubs',
        userId: 'user-789',
        originalName: 'My Club Logo.PNG',
        mimeType: 'image/png',
      });

      expect(path.startsWith('clubs/user-789/')).toBe(true);
      expect(path.endsWith('.png')).toBe(true);
    });

    it('handles venue category and fallback extension from mimeType', () => {
      const path = generateStoragePath({
        category: 'venues',
        userId: 'organizer-1',
        mimeType: 'image/webp',
      });

      expect(path.startsWith('venues/organizer-1/')).toBe(true);
      expect(path.endsWith('.webp')).toBe(true);
    });

    it('handles avatars category with user ID scoping', () => {
      const path = generateStoragePath({
        category: 'avatars',
        userId: 'player-456',
        originalName: 'profile-pic.jpeg',
        mimeType: 'image/jpeg',
      });

      expect(path.startsWith('avatars/player-456/')).toBe(true);
      expect(path.endsWith('.jpeg')).toBe(true);
    });
  });
});
