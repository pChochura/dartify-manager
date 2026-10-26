import { createServerClient, type CookieOptions } from '@supabase/ssr';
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

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value,
            ...options,
          });
          response = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          });
          response.cookies.set({
            name,
            value,
            ...options,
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
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({
            name,
            value: '',
            ...options,
          });
          response = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          });
          response.cookies.set({
            name,
            value: '',
            ...options,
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
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  const isProtectedPath = request.nextUrl.pathname.startsWith('/dashboard');

  if (isProtectedPath) {
    if (!user) {
      const loginUrl = new URL('/auth/login', request.url);
      loginUrl.searchParams.set('redirect', request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Anti-Account Sharing Verification:
    // Check if the current session token matches the active session in DB
    const sessionToken = request.cookies.get('dartify_session_token')?.value;
    if (sessionToken) {
      const { data: activeSession } = await supabase
        .from('user_sessions')
        .select('is_active')
        .eq('user_id', user.id)
        .eq('session_token', sessionToken)
        .maybeSingle();

      // If another login deactivated this session, sign out
      if (activeSession && activeSession.is_active === false) {
        await supabase.auth.signOut();
        const responseRedirect = NextResponse.redirect(new URL('/auth/login?reason=session_terminated', request.url));
        responseRedirect.cookies.delete('dartify_session_token');
        return responseRedirect;
      }
    }
  }

  // If already logged in, redirect away from login/register to dashboard
  const isAuthPage = request.nextUrl.pathname === '/auth/login' || request.nextUrl.pathname === '/auth/register';
  if (isAuthPage && user) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return response;
}
