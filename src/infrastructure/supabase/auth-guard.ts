import { redirect, RedirectType } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { isAdmin, isOrganizer, UserRole, OrganizerStatus } from '@/domain/user/role';

export interface AuthenticatedUser {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}

export interface AuthenticatedUserAccess {
  user: AuthenticatedUser | null;
  profile: {
    id: string;
    email: string;
    role: UserRole;
    organizer_status: OrganizerStatus;
    avatar_url?: string | null;
  } | null;
  isApprovedOrganizer: boolean;
  isAdmin: boolean;
}

export interface VerifiedOrganizerAccess {
  user: AuthenticatedUser;
  profile: {
    id: string;
    email: string;
    role: UserRole;
    organizer_status: OrganizerStatus;
    avatar_url?: string | null;
  } | null;
  isApprovedOrganizer: true;
  isAdmin: boolean;
}

export interface VerifiedAdminAccess {
  user: AuthenticatedUser;
  profile: {
    id: string;
    email: string;
    role: UserRole;
    organizer_status: OrganizerStatus;
    avatar_url?: string | null;
  } | null;
  isApprovedOrganizer: true;
  isAdmin: true;
}

/**
 * Resolves current user authentication and verified role permissions from `profiles`.
 */
export async function getAuthenticatedUserAccess(
  supabase: SupabaseClient<Database>
): Promise<AuthenticatedUserAccess> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      user: null,
      profile: null,
      isApprovedOrganizer: false,
      isAdmin: false,
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, role, organizer_status, avatar_url')
    .eq('id', user.id)
    .maybeSingle();

  const userRole = (profile?.role || 'player') as UserRole;
  const organizerStatus = (profile?.organizer_status || 'none') as OrganizerStatus;

  const isAdminUser = isAdmin(userRole);
  const isApprovedOrganizerUser = isOrganizer(userRole, organizerStatus);

  return {
    user: {
      id: user.id,
      email: user.email,
      user_metadata: user.user_metadata,
    },
    profile: profile
      ? {
          id: profile.id,
          email: profile.email,
          role: userRole,
          organizer_status: organizerStatus,
          avatar_url: profile.avatar_url,
        }
      : null,
    isApprovedOrganizer: isApprovedOrganizerUser,
    isAdmin: isAdminUser,
  };
}

/**
 * Ensures the visiting user is an approved organizer or admin.
 * If unauthenticated, redirects to login.
 * If authenticated but not approved, redirects to player dashboard with notice.
 */
export async function requireApprovedOrganizer(
  supabase: SupabaseClient<Database>,
  nextPath = '/dashboard'
): Promise<VerifiedOrganizerAccess> {
  const access = await getAuthenticatedUserAccess(supabase);

  if (!access.user) {
    redirect(`/auth/login?next=${encodeURIComponent(nextPath)}`, RedirectType.replace);
  }

  if (!access.isApprovedOrganizer) {
    redirect('/player?notice=organizer_required', RedirectType.replace);
  }

  return access as VerifiedOrganizerAccess;
}

/**
 * Ensures the visiting user is a platform administrator.
 */
export async function requireAdmin(
  supabase: SupabaseClient<Database>,
  nextPath = '/admin'
): Promise<VerifiedAdminAccess> {
  const access = await getAuthenticatedUserAccess(supabase);

  if (!access.user) {
    redirect(`/auth/login?next=${encodeURIComponent(nextPath)}`, RedirectType.replace);
  }

  if (!access.isAdmin) {
    redirect('/player?notice=admin_required', RedirectType.replace);
  }

  return access as VerifiedAdminAccess;
}
