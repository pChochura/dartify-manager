'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createUserSessionRepository } from '@/infrastructure/supabase/user-session-repository';
import { SessionUseCases } from '@/application/user/session-use-cases';
import type { UserDeviceSession } from '@/domain/user/user-session';

export interface SessionsActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

export async function getActiveSessionsAction(): Promise<SessionsActionResult<UserDeviceSession[]>> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  const currentSessionToken = cookies().get('dartify_session_token')?.value;
  const repo = createUserSessionRepository(supabase);
  const useCases = new SessionUseCases(repo);

  const result = await useCases.getActiveSessions(user.id, currentSessionToken);
  if (!result.ok) {
    return { success: false, error: result.error.message };
  }

  return { success: true, data: result.value };
}

export async function revokeSessionAction(sessionId: string): Promise<SessionsActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  const repo = createUserSessionRepository(supabase);
  const useCases = new SessionUseCases(repo);

  const result = await useCases.revokeSession(user.id, sessionId);
  if (!result.ok) {
    return { success: false, error: result.error.message };
  }

  revalidatePath('/settings');
  return { success: true };
}

export async function revokeAllOtherSessionsAction(): Promise<SessionsActionResult<{ count: number }>> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Authentication required' };
  }

  const currentSessionToken = cookies().get('dartify_session_token')?.value;
  if (!currentSessionToken) {
    return { success: false, error: 'Current session could not be verified' };
  }

  const repo = createUserSessionRepository(supabase);
  const useCases = new SessionUseCases(repo);

  const result = await useCases.revokeAllOtherSessions(user.id, currentSessionToken);
  if (!result.ok) {
    return { success: false, error: result.error.message };
  }

  revalidatePath('/settings');
  return { success: true, data: { count: result.value } };
}
