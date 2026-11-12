'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createSupabaseOrganizerApplicationRepository } from '@/infrastructure/supabase/organizer-application-repository';
import {
  submitOrganizerApplicationUseCase,
  reviewOrganizerApplicationUseCase,
  listOrganizerApplicationsUseCase,
} from '@/application/admin/organizer-application-use-cases';
import { OrganizerApplicationRecord } from '@/application/admin/organizer-application-ports';
import { createSupabaseFeatureFlagRepository } from '@/infrastructure/supabase/feature-flag-repository';
import {
  listFeatureFlagsUseCase,
  updateFeatureFlagUseCase,
} from '@/application/admin/feature-flag-use-cases';
import { createSupabaseAdminUserTierRepository } from '@/infrastructure/supabase/admin-user-tier-repository';
import {
  listUserTiersUseCase,
  setUserTierUseCase,
} from '@/application/admin/user-tier-use-cases';
import type {
  AdminUserTierRecord,
  SetUserTierInput,
} from '@/application/admin/user-tier-ports';
import type { FeatureFlag } from '@/domain/feature-flags/types';

export interface OrganizerApplicationActionResult {
  success?: boolean;
  error?: string;
  applicationId?: string;
}

export async function submitOrganizerApplicationAction(
  formData: FormData
): Promise<OrganizerApplicationActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthorized' };
  }

  const fullName = (formData.get('fullName') as string)?.trim();
  const venueName = (formData.get('venueName') as string)?.trim();
  const city = (formData.get('city') as string)?.trim();
  const phone = (formData.get('phone') as string)?.trim();
  const notes = (formData.get('notes') as string)?.trim();

  if (!fullName) {
    return { error: 'fullNameRequired' };
  }

  const repo = createSupabaseOrganizerApplicationRepository(supabase);
  const result = await submitOrganizerApplicationUseCase(repo, user.id, {
    fullName,
    venueName: venueName || undefined,
    city: city || undefined,
    phone: phone || undefined,
    notes: notes || undefined,
  });

  if (!result.ok) {
    return { error: result.error.message };
  }

  return { success: true, applicationId: result.value.applicationId };
}

export async function reviewOrganizerApplicationAction(
  formData: FormData
): Promise<OrganizerApplicationActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthorized' };
  }

  const applicationId = (formData.get('applicationId') as string)?.trim();
  const decision = (formData.get('decision') as string)?.trim() as 'approved' | 'rejected';
  const reason = (formData.get('reason') as string)?.trim();

  if (!applicationId || !decision) {
    return { error: 'invalid_input' };
  }

  const repo = createSupabaseOrganizerApplicationRepository(supabase);
  const result = await reviewOrganizerApplicationUseCase(repo, user.id, {
    applicationId,
    decision,
    reason: reason || undefined,
  });

  if (!result.ok) {
    return { error: result.error.message };
  }

  return { success: true };
}

export async function fetchOrganizerApplicationsAction(
  filterStatus?: 'pending' | 'approved' | 'rejected'
): Promise<{ data: OrganizerApplicationRecord[]; error?: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { data: [], error: 'unauthorized' };
  }

  const repo = createSupabaseOrganizerApplicationRepository(supabase);
  const result = await listOrganizerApplicationsUseCase(repo, user.id, filterStatus ? { status: filterStatus } : undefined);

  if (!result.ok) {
    return { data: [], error: result.error.message };
  }

  return { data: result.value };
}

export async function fetchFeatureFlagsAction(): Promise<{ data: FeatureFlag[]; error?: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { data: [], error: 'unauthorized' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') {
    return { data: [], error: 'forbidden' };
  }

  const repo = createSupabaseFeatureFlagRepository(supabase);
  const result = await listFeatureFlagsUseCase(repo);

  if (!result.ok) {
    return { data: [], error: result.error.message };
  }

  return { data: result.value };
}

export async function updateFeatureFlagAction(
  key: string,
  enabled: boolean
): Promise<{ success?: boolean; error?: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthorized' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') {
    return { error: 'forbidden' };
  }

  const repo = createSupabaseFeatureFlagRepository(supabase);
  const result = await updateFeatureFlagUseCase(repo, key, enabled);

  if (!result.ok) {
    return { error: result.error.message };
  }

  revalidatePath('/tv', 'layout');
  return { success: true };
}

export async function listUserTiersAction(): Promise<{
  data: AdminUserTierRecord[];
  error?: string;
}> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { data: [], error: 'unauthorized' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') {
    return { data: [], error: 'forbidden' };
  }

  const repo = createSupabaseAdminUserTierRepository(supabase);
  const result = await listUserTiersUseCase(repo);

  if (!result.ok) {
    return { data: [], error: result.error.message };
  }

  return { data: result.value };
}

export async function setUserTierAction(
  input: SetUserTierInput
): Promise<{ success?: boolean; error?: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'unauthorized' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.role !== 'admin') {
    return { error: 'forbidden' };
  }

  const repo = createSupabaseAdminUserTierRepository(supabase);
  const result = await setUserTierUseCase(repo, input);

  if (!result.ok) {
    return { error: result.error.message };
  }

  revalidatePath('/admin');
  return { success: true };
}
