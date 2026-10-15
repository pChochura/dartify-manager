import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const origin = requestUrl.origin;

  let defaultTarget = '/dashboard';
  if (code) {
    const supabase = createClient();
    const { data } = await supabase.auth.exchangeCodeForSession(code);
    if (data?.user?.user_metadata?.role === 'player') {
      defaultTarget = '/player';
    }
  }

  const next = requestUrl.searchParams.get('next');
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : defaultTarget;

  // URL to redirect to after sign in process completes
  return NextResponse.redirect(`${origin}${target}`);
}
