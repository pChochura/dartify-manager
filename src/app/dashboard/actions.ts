'use server';

import { revalidatePath } from 'next/cache';
import { updatePlayerProfile } from '@/application/player/player-use-cases';
import { createPlayerDashboardRepository } from '@/infrastructure/supabase/player-dashboard-repository';
import { createClient } from '@/lib/supabase/server';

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

  const venueName = ((formData.get('venueName') || formData.get('club')) as string)?.trim();
  const fullName = (formData.get('fullName') as string)?.trim();
  const phone = (formData.get('phone') as string)?.trim();
  const address = (formData.get('address') as string)?.trim();
  const venueImageUrl = (formData.get('venueImageUrl') as string)?.trim();
  const website = (formData.get('website') as string)?.trim();
  const venueDescription = (formData.get('venueDescription') as string)?.trim();
  const boardsCountRaw = (formData.get('boardsCount') as string)?.trim();
  const boardsCount = boardsCountRaw ? parseInt(boardsCountRaw, 10) : undefined;

  const repo = createPlayerDashboardRepository(supabase);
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

  if (boardsCount && !isNaN(boardsCount) && boardsCount >= 1 && boardsCount <= 16) {
    await supabase.auth.updateUser({
      data: {
        ...user.user_metadata,
        default_boards_count: boardsCount,
      },
    });
  }

  revalidatePath('/dashboard');
  return { success: true };
}
