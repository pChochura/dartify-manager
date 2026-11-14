import { createClient } from '@/lib/supabase/server';
import { parseUserAgent } from '@/domain/user/user-session';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const origin = requestUrl.origin;

  let defaultTarget = '/player';
  let newSessionToken: string | null = null;

  if (code) {
    const supabase = createClient();
    const { data } = await supabase.auth.exchangeCodeForSession(code);
    if (data?.user) {
      newSessionToken = crypto.randomUUID();
      const userAgent = request.headers.get('user-agent') || 'Unknown device';
      const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0] || request.headers.get('x-real-ip') || 'Unknown IP';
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

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, organizer_status')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profile && (profile.role === 'admin' || (profile.role === 'organizer' && profile.organizer_status === 'approved'))) {
        defaultTarget = '/dashboard';
      } else if (data.user.user_metadata?.request_organizer) {
        defaultTarget = '/player?tab=settings';
      }

      // If user requested organizer access during registration, ensure application exists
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
  }

  const next = requestUrl.searchParams.get('next');
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : defaultTarget;

  const response = NextResponse.redirect(`${origin}${target}`);
  if (newSessionToken) {
    response.cookies.set('dartify_session_token', newSessionToken, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  return response;
}
