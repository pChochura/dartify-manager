import { createBrowserClient } from '@supabase/ssr';
import { Database } from '@/types/database';

let browserClient: ReturnType<typeof createBrowserClient<Database>> | undefined;

function getSupabaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  if (typeof window === 'undefined' || !envUrl) return envUrl;

  try {
    const parsed = new URL(envUrl);
    const isLoopback = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    const clientHostname = window.location.hostname;
    const clientIsLoopback = clientHostname === 'localhost' || clientHostname === '127.0.0.1';

    // If Supabase is configured on loopback, but the browser client is accessing
    // the app from a remote LAN IP (such as Chromecast or a phone on the venue Wi-Fi),
    // replace loopback with the host's actual LAN IP so WebSockets and DB queries succeed.
    if (isLoopback && !clientIsLoopback && clientHostname) {
      parsed.hostname = clientHostname;
      return parsed.toString().replace(/\/$/, '');
    }
  } catch {
    // Keep envUrl as-is on parse error
  }

  return envUrl;
}

export function createClient() {
  if (typeof window === 'undefined') {
    return createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }

  if (!browserClient) {
    browserClient = createBrowserClient<Database>(
      getSupabaseUrl(),
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }

  return browserClient;
}
