'use server';

import { createClient } from '@/lib/supabase/server';
import { getAuthenticatedUserAccess } from '@/infrastructure/supabase/auth-guard';
import { validateEmail, evaluatePassword } from '@/lib/auth-validation';
import { parseUserAgent } from '@/domain/user/user-session';
import { headers, cookies } from 'next/headers';
import { redirect, RedirectType } from 'next/navigation';

export interface AuthActionResult {
  error?: string;
  success?: boolean;
  message?: string;
}

export async function signUpAction(formData: FormData): Promise<AuthActionResult> {
  const email = (formData.get('email') as string)?.trim();
  const password = formData.get('password') as string;
  const confirmPassword = formData.get('confirmPassword') as string;
  const fullName = (formData.get('fullName') as string)?.trim();
  const next = (formData.get('next') as string)?.trim();

  // Organizer request fields
  const requestOrganizer =
    formData.get('requestOrganizer') === 'true' ||
    formData.get('role') === 'organizer';
  const venueName = (formData.get('venueName') as string)?.trim() || '';
  const city = (formData.get('city') as string)?.trim() || '';
  const phone = (formData.get('phone') as string)?.trim() || '';
  const notes = (formData.get('notes') as string)?.trim() || '';

  // Validation
  if (requestOrganizer) {
    if (!venueName) {
      return { error: 'venueNameRequired' };
    }
    if (!city) {
      return { error: 'cityRequired' };
    }
  }

  // Role is always player for new registrations; organizer role requires manual admin confirmation
  const role = 'player';

  // Client / Server Validation
  if (!email || !validateEmail(email)) {
    return { error: 'emailInvalid' };
  }

  const strength = evaluatePassword(password || '');
  if (!strength.hasMinLength) {
    return { error: 'passwordMinLength' };
  }

  if (password !== confirmPassword) {
    return { error: 'passwordsDoNotMatch' };
  }

  const supabase = createClient();
  const origin = headers().get('origin') || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const defaultTarget = requestOrganizer ? '/player?tab=settings' : '/player';
  const redirectTarget = next && next.startsWith('/') && !next.startsWith('//') ? next : defaultTarget;
  const callbackUrl = `${origin}/auth/callback?next=${encodeURIComponent(redirectTarget)}`;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackUrl,
      data: {
        full_name: fullName || '',
        nickname: fullName || '',
        role,
        request_organizer: requestOrganizer,
        venue_name: venueName,
        city,
        phone,
        notes,
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('already') || msg.includes('exists')) {
      return { error: 'userAlreadyExists' };
    }
    return { error: 'unexpectedError' };
  }

  // If auto-authenticated session returned (e.g. email confirmation disabled)
  if (data?.session && data?.user) {
    const newSessionToken = crypto.randomUUID();
    const reqHeaders = headers();
    const userAgent = reqHeaders.get('user-agent') || 'Unknown device';
    const clientIp = reqHeaders.get('x-forwarded-for')?.split(',')[0] || reqHeaders.get('x-real-ip') || 'Unknown IP';
    const parsed = parseUserAgent(userAgent);

    await supabase.rpc('register_active_session', {
      p_user_id: data.user.id,
      p_session_token: newSessionToken,
      p_device_info: userAgent.substring(0, 255),
      p_ip_address: clientIp.substring(0, 45),
      p_device_type: parsed.deviceType,
      p_os_name: parsed.osName,
      p_browser_name: parsed.browserName,
    });

    cookies().set('dartify_session_token', newSessionToken, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
    });

    if (requestOrganizer) {
      const { data: app } = await supabase
        .from('organizer_applications')
        .select('id')
        .eq('user_id', data.user.id)
        .maybeSingle();

      if (!app) {
        await supabase.rpc('submit_organizer_application', {
          p_venue_name: venueName,
          p_city: city || undefined,
          p_phone: phone || undefined,
          p_notes: notes || undefined,
        });
      }
    }

    redirect(redirectTarget, RedirectType.replace);
  }

  redirect('/auth/check-email', RedirectType.replace);
}

export async function signInAction(formData: FormData): Promise<AuthActionResult> {
  const email = (formData.get('email') as string)?.trim();
  const password = formData.get('password') as string;
  const next = (formData.get('next') as string)?.trim();
  const role = (formData.get('role') as string)?.trim();

  if (!email || !validateEmail(email)) {
    return { error: 'emailInvalid' };
  }

  if (!password) {
    return { error: 'passwordRequired' };
  }

  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
      return { error: 'invalidCredentials' };
    }
    if (msg.includes('email not confirmed')) {
      return { error: 'emailNotConfirmed' };
    }
    if (msg.includes('too many requests')) {
      return { error: 'tooManyRequests' };
    }
    if (msg.includes('user disabled') || msg.includes('banned')) {
      return { error: 'userDisabled' };
    }
    return { error: 'invalidCredentials' };
  }

  if (data?.user) {
    // Multi-Device Session Management:
    // Generate a unique session token for this device/login
    const newSessionToken = crypto.randomUUID();
    const reqHeaders = headers();
    const userAgent = reqHeaders.get('user-agent') || 'Unknown device';
    const clientIp = reqHeaders.get('x-forwarded-for')?.split(',')[0] || reqHeaders.get('x-real-ip') || 'Unknown IP';
    const parsed = parseUserAgent(userAgent);

    // Register new active device session in PostgreSQL
    await supabase.rpc('register_active_session', {
      p_user_id: data.user.id,
      p_session_token: newSessionToken,
      p_device_info: userAgent.substring(0, 255),
      p_ip_address: clientIp.substring(0, 45),
      p_device_type: parsed.deviceType,
      p_os_name: parsed.osName,
      p_browser_name: parsed.browserName,
    });

    // Store active session token in an HTTP-only secure cookie
    cookies().set('dartify_session_token', newSessionToken, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    // Ensure pending organizer application exists if requested during registration
    if (data.user.user_metadata?.request_organizer) {
      const { data: existingApp } = await supabase
        .from('organizer_applications')
        .select('id')
        .eq('user_id', data.user.id)
        .maybeSingle();

      if (!existingApp) {
        const meta = data.user.user_metadata;
        await supabase.rpc('submit_organizer_application', {
          p_venue_name: (meta.venue_name as string) || '',
          p_city: (meta.city as string) || undefined,
          p_phone: (meta.phone as string) || undefined,
          p_notes: (meta.notes as string) || undefined,
        });
      }
    }
  }

  // Redirect target resolution: only approved organizers/admins can default to /dashboard
  const access = await getAuthenticatedUserAccess(supabase);
  let defaultTarget = '/player';
  if (access.isApprovedOrganizer) {
    defaultTarget = role === 'player' ? '/player' : '/dashboard';
  }
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : defaultTarget;
  redirect(target, RedirectType.replace);
}

export async function signOutAction(): Promise<void> {
  const supabase = createClient();
  const currentToken = cookies().get('dartify_session_token')?.value;
  const { data: { user } } = await supabase.auth.getUser();

  if (user && currentToken) {
    await supabase
      .from('user_sessions')
      .update({
        is_active: false,
        revoked_at: new Date().toISOString(),
        revoked_by: 'sign_out',
      })
      .eq('session_token', currentToken)
      .eq('user_id', user.id);
  }

  await supabase.auth.signOut();
  cookies().delete('dartify_session_token');
  redirect('/', RedirectType.replace);
}

export async function forgotPasswordAction(formData: FormData): Promise<AuthActionResult> {
  const email = (formData.get('email') as string)?.trim();

  if (!email || !validateEmail(email)) {
    return { error: 'emailInvalid' };
  }

  const supabase = createClient();
  const origin = headers().get('origin') || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/reset-password`,
  });

  if (error) {
    return { error: 'unexpectedError' };
  }

  return {
    success: true,
  };
}

export async function resetPasswordAction(formData: FormData): Promise<AuthActionResult> {
  const password = formData.get('password') as string;
  const confirmPassword = formData.get('confirmPassword') as string;

  const strength = evaluatePassword(password || '');
  if (!strength.hasMinLength) {
    return { error: 'passwordMinLength' };
  }

  if (password !== confirmPassword) {
    return { error: 'passwordsDoNotMatch' };
  }

  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    return { error: 'unexpectedError' };
  }

  redirect('/dashboard', RedirectType.replace);
}

export interface CurrentUserAccessResult {
  isLoggedIn: boolean;
  isOrganizer: boolean;
  isAdmin: boolean;
  userId: string | null;
  role: string | null;
  organizerStatus: string | null;
  avatarUrl: string | null;
}

export async function getCurrentUserAccessAction(): Promise<CurrentUserAccessResult> {
  const supabase = createClient();
  const access = await getAuthenticatedUserAccess(supabase);

  if (!access.user) {
    return {
      isLoggedIn: false,
      isOrganizer: false,
      isAdmin: false,
      userId: null,
      role: null,
      organizerStatus: null,
      avatarUrl: null,
    };
  }

  return {
    isLoggedIn: true,
    isOrganizer: access.isApprovedOrganizer,
    isAdmin: access.isAdmin,
    userId: access.user.id,
    role: access.profile?.role ?? 'player',
    organizerStatus: access.profile?.organizer_status ?? 'none',
    avatarUrl: access.profile?.avatar_url ?? null,
  };
}
