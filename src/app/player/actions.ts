'use server';

import { revalidatePath } from 'next/cache';
import { updatePlayerProfile } from '@/application/player/player-use-cases';
import { createPlayerDashboardRepository } from '@/infrastructure/supabase/player-dashboard-repository';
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

  const nickname = (formData.get('nickname') as string)?.trim();
  const fullName = (formData.get('fullName') as string)?.trim();
  const club = (formData.get('club') as string)?.trim();
  const phone = (formData.get('phone') as string)?.trim();

  const repo = createPlayerDashboardRepository(supabase);
  const result = await updatePlayerProfile(repo, user.id, {
    nickname: nickname || undefined,
    fullName: fullName || undefined,
    club: club || undefined,
    phone: phone || undefined,
  });

  if (!result.ok) {
    return { error: result.error.message };
  }

  revalidatePath('/player');
  revalidatePath(`/player/${user.id}`);
  return { success: true };
}
