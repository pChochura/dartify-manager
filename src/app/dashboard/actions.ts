'use server';

import { revalidatePath } from 'next/cache';
import { updatePlayerProfile } from '@/application/player/player-use-cases';
import { createPlayerDashboardRepository } from '@/infrastructure/supabase/player-dashboard-repository';
import { createClient } from '@/lib/supabase/server';
import {
  uploadEntityImageUseCase,
  removeEntityImageUseCase,
} from '@/application/image/image-use-cases';
import { createSupabaseImageStorageRepository } from '@/infrastructure/supabase/supabase-image-storage-repository';

export interface VenueSettingsActionResult {
  success?: boolean;
  error?: string;
}

export async function updateVenueSettingsAction(
  formData: FormData
): Promise<VenueSettingsActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required.' };
  }

  const repo = createPlayerDashboardRepository(supabase);
  const existingProfile = await repo.getPlayerProfile(user.id);
  const oldVenueImageUrl = existingProfile?.venueImageUrl;

  const venueName = ((formData.get('venueName') || formData.get('club')) as string)?.trim();
  const fullName = (formData.get('fullName') as string)?.trim();
  const phone = (formData.get('phone') as string)?.trim();
  const address = (formData.get('address') as string)?.trim();
  const removeVenueImage = formData.get('removeVenueImage') === 'true';
  let venueImageUrl: string | null | undefined = (formData.get('venueImageUrl') as string)?.trim();
  const venueImageFile = formData.get('venueImageFile') as File | null;
  const website = (formData.get('website') as string)?.trim();
  const venueDescription = (formData.get('venueDescription') as string)?.trim();
  const boardsCountRaw = (formData.get('boardsCount') as string)?.trim();
  const boardsCount = boardsCountRaw ? parseInt(boardsCountRaw, 10) : undefined;
  const nakkaKeywordRaw = formData.get('nakkaKeyword');
  const nakkaKeyword = nakkaKeywordRaw !== null ? (nakkaKeywordRaw as string).trim() : undefined;

  const storageRepo = createSupabaseImageStorageRepository(supabase);

  if (removeVenueImage) {
    venueImageUrl = null;
  } else if (venueImageFile && typeof venueImageFile.size === 'number' && venueImageFile.size > 0) {
    const buffer = await venueImageFile.arrayBuffer();
    const uploadRes = await uploadEntityImageUseCase(storageRepo, {
      category: 'venues',
      userId: user.id,
      fileName: venueImageFile.name,
      fileSize: venueImageFile.size,
      mimeType: venueImageFile.type,
      fileBuffer: buffer,
    });
    if (!uploadRes.ok) {
      return { error: uploadRes.error.message };
    }
    venueImageUrl = uploadRes.value.publicUrl;
  }

  const result = await updatePlayerProfile(repo, user.id, {
    venueName: venueName || undefined,
    fullName: fullName || undefined,
    phone: phone || undefined,
    address: address !== undefined ? address : undefined,
    venueImageUrl: venueImageUrl !== undefined ? venueImageUrl : undefined,
    website: website !== undefined ? website : undefined,
    venueDescription: venueDescription !== undefined ? venueDescription : undefined,
  });

  if (!result.ok) {
    return { error: result.error.message };
  }

  // Remove previous unused image if venue image was replaced or cleared
  if (oldVenueImageUrl && venueImageUrl !== undefined && oldVenueImageUrl !== venueImageUrl) {
    await removeEntityImageUseCase(storageRepo, oldVenueImageUrl);
  }

  const metadataUpdates: Record<string, unknown> = {
    ...user.user_metadata,
  };
  let shouldUpdateMetadata = false;

  if (boardsCount && !isNaN(boardsCount) && boardsCount >= 1 && boardsCount <= 16) {
    metadataUpdates.default_boards_count = boardsCount;
    shouldUpdateMetadata = true;
  }

  if (nakkaKeyword !== undefined) {
    metadataUpdates.nakka_keyword = nakkaKeyword;
    shouldUpdateMetadata = true;
  }

  if (shouldUpdateMetadata) {
    await supabase.auth.updateUser({
      data: metadataUpdates,
    });
  }

  revalidatePath('/dashboard');
  return { success: true };
}
