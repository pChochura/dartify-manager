import { err, ok, type Result } from '@/lib/result';
import {
  validateImageFileMetadata,
  getStoragePathFromUrl,
  generateStoragePath,
  MAX_IMAGE_SIZE_BYTES,
  type ImageCategory,
} from '@/domain/image/image-rules';
import type { ImageStoragePort, ImageReferenceLookupPort } from './image-ports';

export const IMAGES_BUCKET = 'images';

export interface UploadEntityImageInput {
  category: ImageCategory;
  userId: string;
  fileBuffer: ArrayBuffer | Uint8Array;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

/**
 * Validates image constraints and uploads an image for a club or venue to Supabase Storage.
 */
export async function uploadEntityImageUseCase(
  storage: ImageStoragePort,
  input: UploadEntityImageInput
): Promise<Result<{ publicUrl: string; path: string }>> {
  const validation = validateImageFileMetadata(
    {
      size: input.fileSize,
      mimeType: input.mimeType,
      name: input.fileName,
    },
    MAX_IMAGE_SIZE_BYTES
  );

  if (!validation.ok) {
    return validation;
  }

  const path = generateStoragePath({
    category: input.category,
    userId: input.userId,
    originalName: input.fileName,
    mimeType: input.mimeType,
  });

  const uploadResult = await storage.uploadImage({
    bucket: IMAGES_BUCKET,
    path,
    fileBuffer: input.fileBuffer,
    contentType: input.mimeType,
  });

  return uploadResult;
}

/**
 * Removes an existing image from Supabase Storage if the URL belongs to the images bucket.
 * Safely ignores external URLs and nullish values.
 */
export async function removeEntityImageUseCase(
  storage: ImageStoragePort,
  imageUrl: string | null | undefined
): Promise<Result<void>> {
  if (!imageUrl) {
    return ok(undefined);
  }

  const path = getStoragePathFromUrl(imageUrl, IMAGES_BUCKET);
  if (!path) {
    return ok(undefined);
  }

  return storage.deleteImage({
    bucket: IMAGES_BUCKET,
    path,
  });
}

export interface CleanupUnusedImagesOptions {
  /**
   * Grace period in milliseconds. Images created more recently than this are preserved to avoid
   * deleting an image currently being uploaded in a pending form session. Defaults to 15 minutes.
   */
  gracePeriodMs?: number;
}

export interface CleanupUnusedImagesResult {
  scannedCount: number;
  deletedCount: number;
  deletedPaths: string[];
}

/**
 * Scans the images bucket for clubs and venues, compares against all referenced URLs in the database,
 * and deletes all unreferenced (unused) images.
 */
export async function cleanupUnusedImagesUseCase(
  storage: ImageStoragePort,
  referenceLookup: ImageReferenceLookupPort,
  options: CleanupUnusedImagesOptions = {}
): Promise<Result<CleanupUnusedImagesResult>> {
  const gracePeriodMs = options.gracePeriodMs ?? 15 * 60 * 1000;
  const now = Date.now();

  // 1. Fetch all active image URLs from database
  const activeUrlsResult = await referenceLookup.getAllReferencedImageUrls();
  if (!activeUrlsResult.ok) {
    return err(activeUrlsResult.error.code, activeUrlsResult.error.message);
  }

  // 2. Build set of currently active storage paths
  const activePaths = new Set<string>();
  for (const url of activeUrlsResult.value) {
    const path = getStoragePathFromUrl(url, IMAGES_BUCKET);
    if (path) {
      activePaths.add(path);
    }
  }

  // 3. Scan folders: 'clubs', 'venues', and 'avatars'
  const prefixes = ['clubs', 'venues', 'avatars'];
  const allStoredItems = [];

  for (const prefix of prefixes) {
    const listRes = await storage.listImages({
      bucket: IMAGES_BUCKET,
      prefix,
    });
    if (listRes.ok) {
      allStoredItems.push(...listRes.value);
    }
  }

  // 4. Identify unused paths
  const pathsToDelete: string[] = [];
  for (const item of allStoredItems) {
    // If not referenced anywhere in database
    if (!activePaths.has(item.path)) {
      // Check grace period if creation timestamp exists
      if (item.createdAt) {
        const itemTime = new Date(item.createdAt).getTime();
        if (!isNaN(itemTime) && now - itemTime < gracePeriodMs) {
          // Skip newly uploaded file within grace period
          continue;
        }
      }
      pathsToDelete.push(item.path);
    }
  }

  // 5. Delete unused images from storage
  let deletedCount = 0;
  if (pathsToDelete.length > 0) {
    const deleteRes = await storage.deleteImages({
      bucket: IMAGES_BUCKET,
      paths: pathsToDelete,
    });
    if (!deleteRes.ok) {
      return err(deleteRes.error.code, deleteRes.error.message);
    }
    deletedCount = deleteRes.value.deletedCount;
  }

  return ok({
    scannedCount: allStoredItems.length,
    deletedCount,
    deletedPaths: pathsToDelete,
  });
}
