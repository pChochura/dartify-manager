'use server';

import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';
import { revalidatePath } from 'next/cache';
import {
  createClub,
  updateClub,
  deleteClub,
  requestClubMembership,
  decideClubMembership,
  leaveClub,
  removeClubMember,
} from '@/application/club/club-use-cases';
import {
  createSupabaseClubRepository,
  createSupabaseClubMembershipRepository,
} from '@/infrastructure/supabase/club-repositories';
import {
  uploadEntityImageUseCase,
  removeEntityImageUseCase,
  IMAGES_BUCKET,
} from '@/application/image/image-use-cases';
import { createSupabaseImageStorageRepository } from '@/infrastructure/supabase/supabase-image-storage-repository';
import { createSubscriptionRepository } from '@/infrastructure/supabase/subscription-repository';
import { canAccessFeature } from '@/domain/entitlements/evaluator';

export interface ClubActionResult {
  success?: boolean;
  error?: string;
  clubSlug?: string;
  clubId?: string;
}

export async function createClubAction(formData: FormData): Promise<ClubActionResult> {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);

  if (!access.user) {
    return { error: 'unauthenticated' };
  }

  if (!access.isApprovedOrganizer) {
    return { error: 'unauthorized_organizer' };
  }

  const subRepo = createSubscriptionRepository(supabase);
  const subscription = await subRepo.getSubscription(access.user.id);
  const featureCheck = canAccessFeature(subscription, access.profile?.role, 'clubs_creation');
  if (!featureCheck.allowed) {
    return { error: 'FEATURE_LOCKED' };
  }

  const user = access.user;

  const name = (formData.get('name') as string)?.trim();
  const slug = (formData.get('slug') as string)?.trim();
  const description = (formData.get('description') as string)?.trim();
  let logoUrl = (formData.get('logoUrl') as string)?.trim();
  const logoFile = formData.get('logoFile') as File | null;
  const city = (formData.get('city') as string)?.trim();
  const address = (formData.get('address') as string)?.trim();
  const website = (formData.get('website') as string)?.trim();
  const requiresApproval = formData.get('requiresApproval') === 'true' || formData.get('requiresApproval') === 'on';

  let uploadedLogoPath: string | null = null;
  const storageRepo = createSupabaseImageStorageRepository(supabase);

  if (logoFile && typeof logoFile.size === 'number' && logoFile.size > 0) {
    const buffer = await logoFile.arrayBuffer();
    const uploadRes = await uploadEntityImageUseCase(storageRepo, {
      category: 'clubs',
      userId: user.id,
      fileName: logoFile.name,
      fileSize: logoFile.size,
      mimeType: logoFile.type,
      fileBuffer: buffer,
    });

    if (!uploadRes.ok) {
      return { error: uploadRes.error.message };
    }
    logoUrl = uploadRes.value.publicUrl;
    uploadedLogoPath = uploadRes.value.path;
  }

  const repo = createSupabaseClubRepository(supabase);
  const result = await createClub(repo, user.id, {
    name,
    slug: slug || undefined,
    description: description || undefined,
    logoUrl: logoUrl || undefined,
    city: city || undefined,
    address: address || undefined,
    website: website || undefined,
    requiresApproval,
  });

  if (!result.ok) {
    if (uploadedLogoPath) {
      await storageRepo.deleteImage({ bucket: IMAGES_BUCKET, path: uploadedLogoPath });
    }
    return { error: result.error.message };
  }

  revalidatePath('/clubs');
  return { success: true, clubSlug: result.value.slug, clubId: result.value.id };
}

export async function updateClubAction(clubId: string, formData: FormData): Promise<ClubActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthenticated' };
  }

  const repo = createSupabaseClubRepository(supabase);
  const existingClub = await repo.getById(clubId);
  const oldLogoUrl = existingClub?.logoUrl;

  const name = (formData.get('name') as string)?.trim();
  const slug = (formData.get('slug') as string)?.trim();
  const description = (formData.get('description') as string)?.trim();
  const removeLogo = formData.get('removeLogo') === 'true';
  let logoUrl = (formData.get('logoUrl') as string)?.trim();
  const logoFile = formData.get('logoFile') as File | null;
  const city = (formData.get('city') as string)?.trim();
  const address = (formData.get('address') as string)?.trim();
  const website = (formData.get('website') as string)?.trim();
  const requiresApproval = formData.get('requiresApproval') === 'true' || formData.get('requiresApproval') === 'on';

  const storageRepo = createSupabaseImageStorageRepository(supabase);

  if (removeLogo) {
    logoUrl = '';
  } else if (logoFile && typeof logoFile.size === 'number' && logoFile.size > 0) {
    const buffer = await logoFile.arrayBuffer();
    const uploadRes = await uploadEntityImageUseCase(storageRepo, {
      category: 'clubs',
      userId: user.id,
      fileName: logoFile.name,
      fileSize: logoFile.size,
      mimeType: logoFile.type,
      fileBuffer: buffer,
    });
    if (!uploadRes.ok) {
      return { error: uploadRes.error.message };
    }
    logoUrl = uploadRes.value.publicUrl;
  }

  const result = await updateClub(repo, user.id, clubId, {
    name: name || undefined,
    slug: slug || undefined,
    description: description !== undefined ? description : undefined,
    logoUrl: logoUrl !== undefined ? logoUrl : undefined,
    city: city !== undefined ? city : undefined,
    address: address !== undefined ? address : undefined,
    website: website !== undefined ? website : undefined,
    requiresApproval,
  });

  if (!result.ok) {
    return { error: result.error.message };
  }

  // Remove previous unused image if logo changed or was cleared
  if (oldLogoUrl && logoUrl !== undefined && oldLogoUrl !== logoUrl) {
    await removeEntityImageUseCase(storageRepo, oldLogoUrl);
  }

  revalidatePath('/clubs');
  revalidatePath(`/clubs/${result.value.slug}`);
  return { success: true, clubSlug: result.value.slug, clubId: result.value.id };
}

export async function deleteClubAction(clubId: string): Promise<ClubActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthenticated' };
  }

  const repo = createSupabaseClubRepository(supabase);
  const existingClub = await repo.getById(clubId);
  const oldLogoUrl = existingClub?.logoUrl;

  const result = await deleteClub(repo, user.id, clubId);

  if (!result.ok) {
    return { error: result.error.message };
  }

  if (oldLogoUrl) {
    const storageRepo = createSupabaseImageStorageRepository(supabase);
    await removeEntityImageUseCase(storageRepo, oldLogoUrl);
  }

  revalidatePath('/clubs');
  return { success: true };
}

export async function requestClubMembershipAction(clubId: string, clubSlug?: string): Promise<ClubActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthenticated' };
  }

  const membershipRepo = createSupabaseClubMembershipRepository(supabase);
  const result = await requestClubMembership(membershipRepo, user.id, clubId);

  if (!result.ok) {
    return { error: result.error.message };
  }

  revalidatePath('/clubs');
  if (clubSlug) {
    revalidatePath(`/clubs/${clubSlug}`);
  }
  return { success: true };
}

export async function leaveClubAction(clubId: string, clubSlug?: string): Promise<ClubActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthenticated' };
  }

  const membershipRepo = createSupabaseClubMembershipRepository(supabase);
  const result = await leaveClub(membershipRepo, user.id, clubId);

  if (!result.ok) {
    return { error: result.error.message };
  }

  revalidatePath('/clubs');
  if (clubSlug) {
    revalidatePath(`/clubs/${clubSlug}`);
  }
  return { success: true };
}

export async function decideClubMembershipAction(
  clubId: string,
  membershipId: string,
  approve: boolean,
  clubSlug?: string
): Promise<ClubActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthenticated' };
  }

  const membershipRepo = createSupabaseClubMembershipRepository(supabase);
  const result = await decideClubMembership(membershipRepo, user.id, membershipId, approve);

  if (!result.ok) {
    return { error: result.error.message };
  }

  if (clubSlug) {
    revalidatePath(`/clubs/${clubSlug}`);
  }
  return { success: true };
}

export async function removeClubMemberAction(
  clubId: string,
  membershipId: string,
  clubSlug?: string
): Promise<ClubActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthenticated' };
  }

  const membershipRepo = createSupabaseClubMembershipRepository(supabase);
  const result = await removeClubMember(membershipRepo, user.id, membershipId);

  if (!result.ok) {
    return { error: result.error.message };
  }

  if (clubSlug) {
    revalidatePath(`/clubs/${clubSlug}`);
  }
  return { success: true };
}
