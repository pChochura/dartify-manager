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

  const user = access.user;

  const name = (formData.get('name') as string)?.trim();
  const slug = (formData.get('slug') as string)?.trim();
  const description = (formData.get('description') as string)?.trim();
  const logoUrl = (formData.get('logoUrl') as string)?.trim();
  const city = (formData.get('city') as string)?.trim();
  const address = (formData.get('address') as string)?.trim();
  const website = (formData.get('website') as string)?.trim();
  const requiresApproval = formData.get('requiresApproval') === 'true' || formData.get('requiresApproval') === 'on';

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
    return { error: result.error.message };
  }

  revalidatePath('/clubs');
  revalidatePath('/dashboard/clubs');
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

  const name = (formData.get('name') as string)?.trim();
  const slug = (formData.get('slug') as string)?.trim();
  const description = (formData.get('description') as string)?.trim();
  const logoUrl = (formData.get('logoUrl') as string)?.trim();
  const city = (formData.get('city') as string)?.trim();
  const address = (formData.get('address') as string)?.trim();
  const website = (formData.get('website') as string)?.trim();
  const requiresApproval = formData.get('requiresApproval') === 'true' || formData.get('requiresApproval') === 'on';

  const repo = createSupabaseClubRepository(supabase);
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

  revalidatePath('/clubs');
  revalidatePath(`/clubs/${result.value.slug}`);
  revalidatePath('/dashboard/clubs');
  revalidatePath(`/dashboard/clubs/${clubId}`);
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
  const result = await deleteClub(repo, user.id, clubId);

  if (!result.ok) {
    return { error: result.error.message };
  }

  revalidatePath('/clubs');
  revalidatePath('/dashboard/clubs');
  revalidatePath('/player');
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
  revalidatePath('/player');
  revalidatePath(`/player/${user.id}`);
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
  revalidatePath('/player');
  revalidatePath(`/player/${user.id}`);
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

  revalidatePath(`/dashboard/clubs/${clubId}`);
  if (clubSlug) {
    revalidatePath(`/clubs/${clubSlug}`);
  }
  revalidatePath('/player');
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

  revalidatePath(`/dashboard/clubs/${clubId}`);
  if (clubSlug) {
    revalidatePath(`/clubs/${clubSlug}`);
  }
  revalidatePath('/player');
  return { success: true };
}
