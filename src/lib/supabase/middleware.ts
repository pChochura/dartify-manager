import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import { Database } from '@/types/database';

export async function updateSession(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  const langParam = request.nextUrl.searchParams.get('lang') || request.nextUrl.searchParams.get('locale');
  const themeParam = request.nextUrl.searchParams.get('theme');

  let chosenLocale: string | null = null;
  if (langParam && (langParam === 'pl' || langParam === 'en')) {
    chosenLocale = langParam;
  } else if (!request.cookies.has('NEXT_LOCALE')) {
    const acceptLanguage = request.headers.get('accept-language') || '';
    chosenLocale = acceptLanguage.toLowerCase().includes('en') && !acceptLanguage.toLowerCase().includes('pl') ? 'en' : 'pl';
  }

  if (chosenLocale) {
    requestHeaders.set('x-next-locale', chosenLocale);
  }

  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (chosenLocale) {
    response.cookies.set('NEXT_LOCALE', chosenLocale, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    });
  }

  if (themeParam === 'dark' || themeParam === 'light') {
    response.cookies.set('theme', themeParam, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    });
  }

  function redirectWithCookies(url: URL) {
    const redirect = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    for (const header of ['cache-control', 'expires', 'pragma']) {
      const value = response.headers.get(header);
      if (value) redirect.headers.set(header, value);
    }
    return redirect;
  }

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          requestHeaders.set('cookie', request.headers.get('cookie') ?? '');
          const nextResponse = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          });
          for (const cookie of response.cookies.getAll()) {
            nextResponse.cookies.set(cookie);
          }
          for (const header of ['cache-control', 'expires', 'pragma']) {
            const value = response.headers.get(header);
            if (value) nextResponse.headers.set(header, value);
          }
          for (const { name, value, options } of cookiesToSet) {
            nextResponse.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headers)) {
            nextResponse.headers.set(name, value);
          }
          response = nextResponse;
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  // Proactively refresh near-expiry sessions in middleware where Set-Cookie is persisted,
  // preventing Server Components from rotating a refresh token they cannot save.
  if (user && typeof supabase.auth.getSession === 'function' && typeof supabase.auth.refreshSession === 'function') {
    const { data: { session } } = await supabase.auth.getSession();
    const fiveMinutesSec = 5 * 60;
    if (session?.expires_at && session.expires_at - Math.floor(Date.now() / 1000) < fiveMinutesSec) {
      await supabase.auth.refreshSession();
    }
  }

  const isProtectedPath =
    request.nextUrl.pathname.startsWith('/dashboard') ||
    request.nextUrl.pathname.startsWith('/settings') ||
    request.nextUrl.pathname.startsWith('/admin') ||
    request.nextUrl.pathname === '/player';

  if (isProtectedPath && !user) {
    const loginUrl = new URL('/auth/login', request.url);
    loginUrl.searchParams.set('redirect', request.nextUrl.pathname);
    return redirectWithCookies(loginUrl);
  }

  // Multi-Device Session Verification & Activity Heartbeat
  if (user) {
    const sessionToken = request.cookies.get('dartify_session_token')?.value;
    if (sessionToken) {
      const { data: activeSession } = await supabase
        .from('user_sessions')
        .select('is_active, last_active_at')
        .eq('user_id', user.id)
        .eq('session_token', sessionToken)
        .maybeSingle();

      // If this session was remotely revoked or terminated, sign out
      if (activeSession && activeSession.is_active === false) {
        await supabase.auth.signOut();
        const responseRedirect = redirectWithCookies(new URL('/auth/login?reason=session_revoked', request.url));
        responseRedirect.cookies.delete('dartify_session_token');
        return responseRedirect;
      }

      // Debounced Activity Heartbeat (update last_active_at once every 15 minutes)
      if (activeSession && activeSession.is_active === true) {
        const lastActiveTime = activeSession.last_active_at ? new Date(activeSession.last_active_at).getTime() : 0;
        const now = Date.now();
        const fifteenMinutesMs = 15 * 60 * 1000;
        if (now - lastActiveTime > fifteenMinutesMs) {
          const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0] || request.headers.get('x-real-ip') || undefined;
          await supabase.rpc('touch_session_activity', {
            p_user_id: user.id,
            p_session_token: sessionToken,
            p_ip_address: clientIp,
          });
        }
      }
    }
  }

  // If already logged in, redirect away from login/register to dashboard
  const isAuthPage = request.nextUrl.pathname === '/auth/login' || request.nextUrl.pathname === '/auth/register';
  if (isAuthPage && user) {
    return redirectWithCookies(new URL('/dashboard', request.url));
  }

  return response;
}
