'use server';

import { revalidatePath } from 'next/cache';
import { updatePlayerProfile } from '@/application/player/player-use-cases';
import {
  uploadEntityImageUseCase,
  removeEntityImageUseCase,
} from '@/application/image/image-use-cases';
import { createPlayerDashboardRepository } from '@/infrastructure/supabase/player-dashboard-repository';
import { createSupabaseImageStorageRepository } from '@/infrastructure/supabase/supabase-image-storage-repository';
import { createClient } from '@/lib/supabase/server';

export interface ProfileActionResult {
  success?: boolean;
  error?: string;
}

export async function updatePlayerProfileAction(
  formData: FormData
): Promise<ProfileActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Authentication required.' };
  }

  const repo = createPlayerDashboardRepository(supabase);
  const existingProfile = await repo.getPlayerProfile(user.id);
  const oldAvatarUrl = existingProfile?.avatarUrl;

  const nickname = (formData.get('nickname') as string)?.trim();
  const fullName = (formData.get('fullName') as string)?.trim();
  const phone = (formData.get('phone') as string)?.trim();
  const removeAvatar = formData.get('removeAvatar') === 'true';
  let avatarUrl: string | null | undefined = (formData.get('avatarUrl') as string)?.trim();
  const avatarFile = formData.get('avatarFile') as File | null;

  const storageRepo = createSupabaseImageStorageRepository(supabase);

  if (removeAvatar) {
    avatarUrl = null;
  } else if (avatarFile && typeof avatarFile.size === 'number' && avatarFile.size > 0) {
    const buffer = await avatarFile.arrayBuffer();
    const uploadRes = await uploadEntityImageUseCase(storageRepo, {
      category: 'avatars',
      userId: user.id,
      fileName: avatarFile.name,
      fileSize: avatarFile.size,
      mimeType: avatarFile.type,
      fileBuffer: buffer,
    });

    if (!uploadRes.ok) {
      return { error: uploadRes.error.message };
    }

    avatarUrl = uploadRes.value.publicUrl;
  }

  const result = await updatePlayerProfile(repo, user.id, {
    nickname: nickname || undefined,
    fullName: fullName || undefined,
    phone: phone || undefined,
    avatarUrl: avatarUrl !== undefined ? avatarUrl : undefined,
  });

  if (!result.ok) {
    return { error: result.error.message };
  }

  // Remove previous unused image from storage if avatar was replaced or removed
  if (oldAvatarUrl && avatarUrl !== undefined && oldAvatarUrl !== avatarUrl) {
    await removeEntityImageUseCase(storageRepo, oldAvatarUrl);
  }

  revalidatePath('/player');
  revalidatePath(`/player/${user.id}`);
  return { success: true };
}
