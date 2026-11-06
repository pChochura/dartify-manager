'use server';

import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';
import {
  uploadEntityImageUseCase,
  removeEntityImageUseCase,
  cleanupUnusedImagesUseCase,
} from '@/application/image/image-use-cases';
import {
  createSupabaseImageStorageRepository,
  createSupabaseImageReferenceLookup,
} from '@/infrastructure/supabase/supabase-image-storage-repository';

export interface ImageUploadActionResult {
  success?: boolean;
  error?: string;
  url?: string;
  path?: string;
}

export interface CleanupUnusedImagesActionResult {
  success?: boolean;
  error?: string;
  scannedCount?: number;
  deletedCount?: number;
  deletedPaths?: string[];
}

/**
 * Server action to upload an image for a club or venue.
 */
export async function uploadImageAction(
  formData: FormData
): Promise<ImageUploadActionResult> {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);

  if (!access.user) {
    return { error: 'unauthenticated' };
  }

  const category = (formData.get('category') as string) || 'clubs';
  if (category !== 'clubs' && category !== 'venues' && category !== 'avatars') {
    return { error: 'invalid_category' };
  }

  const file = formData.get('file') as File | null;
  if (!file || typeof file.size !== 'number' || file.size <= 0) {
    return { error: 'missing_file' };
  }

  const storageRepo = createSupabaseImageStorageRepository(supabase);
  const buffer = await file.arrayBuffer();

  const result = await uploadEntityImageUseCase(storageRepo, {
    category,
    userId: access.user.id,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    fileBuffer: buffer,
  });

  if (!result.ok) {
    return { error: result.error.message };
  }

  return {
    success: true,
    url: result.value.publicUrl,
    path: result.value.path,
  };
}

/**
 * Server action to remove an image from the storage bucket.
 */
export async function deleteImageAction(
  imageUrl: string
): Promise<{ success?: boolean; error?: string }> {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);

  if (!access.user) {
    return { error: 'unauthenticated' };
  }

  const storageRepo = createSupabaseImageStorageRepository(supabase);
  const result = await removeEntityImageUseCase(storageRepo, imageUrl);

  if (!result.ok) {
    return { error: result.error.message };
  }

  return { success: true };
}

/**
 * Server action to scan the storage bucket and delete all unreferenced / unused images.
 * Accessible to admins and organizers.
 */
export async function cleanupUnusedImagesAction(
  options?: { gracePeriodMs?: number }
): Promise<CleanupUnusedImagesActionResult> {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);

  if (!access.user) {
    return { error: 'unauthenticated' };
  }

  if (!access.isAdmin && !access.isApprovedOrganizer) {
    return { error: 'unauthorized' };
  }

  const storageRepo = createSupabaseImageStorageRepository(supabase);
  const referenceLookup = createSupabaseImageReferenceLookup(supabase);

  const result = await cleanupUnusedImagesUseCase(storageRepo, referenceLookup, options);

  if (!result.ok) {
    return { error: result.error.message };
  }

  return {
    success: true,
    scannedCount: result.value.scannedCount,
    deletedCount: result.value.deletedCount,
    deletedPaths: result.value.deletedPaths,
  };
}
