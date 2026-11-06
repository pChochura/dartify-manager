import { err, ok, type Result } from '@/lib/result';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'] as const;

export interface ImageFileMetadata {
  size: number;
  mimeType: string;
  name?: string;
}

/**
 * Validates file size, MIME type, and optional filename extension against image limits.
 * Returns semantic error keys matching i18n messages.
 */
export function validateImageFileMetadata(
  file: ImageFileMetadata,
  maxSizeBytes: number = MAX_IMAGE_SIZE_BYTES
): Result<void> {
  if (!file) {
    return err('invalid_input', 'missing_file');
  }

  if (file.size <= 0) {
    return err('invalid_input', 'empty_file');
  }

  if (file.size > maxSizeBytes) {
    return err('invalid_input', 'file_too_large');
  }

  const normalizedMime = file.mimeType.toLowerCase().trim();
  const isMimeAllowed = ALLOWED_IMAGE_MIME_TYPES.includes(normalizedMime as AllowedImageMimeType);

  if (!isMimeAllowed) {
    return err('invalid_input', 'invalid_file_type');
  }

  if (file.name) {
    const extMatch = file.name.match(/\.([a-zA-Z0-9]+)$/);
    if (extMatch) {
      const ext = `.${extMatch[1].toLowerCase()}`;
      if (!ALLOWED_IMAGE_EXTENSIONS.includes(ext as (typeof ALLOWED_IMAGE_EXTENSIONS)[number])) {
        return err('invalid_input', 'invalid_file_type');
      }
    }
  }

  return ok(undefined);
}

/**
 * Extracts the storage object path inside the given bucket from a Supabase storage URL.
 * Supports public URLs, signed URLs, and relative paths.
 * Returns null if the URL is not from the specified Supabase storage bucket.
 */
export function getStoragePathFromUrl(
  url: string | null | undefined,
  bucketName: string = 'images'
): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Pattern 1: /storage/v1/object/(public|sign|authenticated)/<bucketName>/<path>
  const objectPattern = new RegExp(
    `/storage/v1/object/(?:public|sign|authenticated)/${bucketName}/([^?#]+)`,
    'i'
  );
  const match = trimmed.match(objectPattern);
  if (match && match[1]) {
    return decodeURIComponent(match[1]);
  }

  // Pattern 2: /<bucketName>/<path> when stored as relative bucket path
  const relativePrefix = `/${bucketName}/`;
  if (trimmed.startsWith(relativePrefix)) {
    const candidate = trimmed.slice(relativePrefix.length).split('?')[0].split('#')[0];
    if (candidate) return decodeURIComponent(candidate);
  }

  return null;
}

/**
 * Checks whether the given URL points to a file in the Supabase storage bucket.
 */
export function isStorageBucketUrl(
  url: string | null | undefined,
  bucketName: string = 'images'
): boolean {
  return getStoragePathFromUrl(url, bucketName) !== null;
}

export type ImageCategory = 'clubs' | 'venues' | 'avatars';

/**
 * Generates a clean, scoped storage path for a club, venue, or player avatar image:
 * e.g. "clubs/<userId>/<timestamp>-<sanitizedName>", "venues/<userId>/<timestamp>-<sanitizedName>",
 * or "avatars/<userId>/<timestamp>-<sanitizedName>"
 */
export function generateStoragePath(params: {
  category: ImageCategory;
  userId: string;
  originalName?: string;
  mimeType?: string;
}): string {
  const { category, userId, originalName, mimeType } = params;
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);

  let ext = '';
  if (originalName) {
    const extMatch = originalName.match(/\.([a-zA-Z0-9]+)$/);
    if (extMatch) {
      ext = `.${extMatch[1].toLowerCase()}`;
    }
  }

  if (!ext && mimeType) {
    if (mimeType.includes('png')) ext = '.png';
    else if (mimeType.includes('webp')) ext = '.webp';
    else if (mimeType.includes('gif')) ext = '.gif';
    else ext = '.jpg';
  }

  if (!ext) ext = '.jpg';

  const cleanName = `${timestamp}-${randomSuffix}${ext}`;
  return `${category}/${userId}/${cleanName}`;
}
