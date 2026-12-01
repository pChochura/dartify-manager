import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { CookieOptions } from '@supabase/ssr';
import { updateSession } from './middleware';

type CookieBatch = { name: string; value: string; options: CookieOptions }[];
type CookieMethods = {
  getAll: () => { name: string; value: string }[];
  setAll: (cookies: CookieBatch, headers: Record<string, string>) => void;
};

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  signOut: vi.fn(),
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
  createServerClient: vi.fn(),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: mocks.createServerClient,
}));

describe('updateSession cookie propagation', () => {
  let cookies: CookieMethods;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    mocks.refreshSession.mockResolvedValue({ data: { session: null, user: null }, error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.maybeSingle.mockResolvedValue({ data: null });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.createServerClient.mockImplementation((_url, _key, options) => {
      cookies = options.cookies;
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: mocks.maybeSingle,
      };
      return {
        auth: {
          getUser: mocks.getUser,
          getSession: mocks.getSession,
          refreshSession: mocks.refreshSession,
          signOut: mocks.signOut,
        },
        from: () => query,
        rpc: mocks.rpc,
      };
    });
  });

  it('preserves multiple cookie batches and forwards refreshed cookies to the request', async () => {
    mocks.getUser.mockImplementation(async () => {
      cookies.setAll([
        { name: 'auth.0', value: 'first', options: { path: '/' } },
        { name: 'auth.1', value: 'second', options: { path: '/' } },
      ], { 'cache-control': 'private, no-store' });
      cookies.setAll([{ name: 'auth.2', value: 'third', options: { path: '/' } }], {});
      return { data: { user: null } };
    });
    const response = await updateSession(new NextRequest('https://example.com/?lang=en&theme=dark'));

    expect(response.cookies.getAll().map(({ name }) => name)).toEqual(
      expect.arrayContaining(['NEXT_LOCALE', 'theme', 'auth.0', 'auth.1', 'auth.2'])
    );
    expect(response.headers.get('x-middleware-request-cookie')).toContain('auth.0=first');
    expect(response.headers.get('x-middleware-request-cookie')).toContain('auth.2=third');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(cookies.getAll()).toEqual(expect.arrayContaining([{ name: 'auth.1', value: 'second' }]));
  });

  it('preserves refreshed cookies on a protected-page redirect', async () => {
    mocks.getUser.mockImplementation(async () => {
      cookies.setAll([{ name: 'auth', value: '', options: { path: '/', maxAge: 0 } }], {
        'cache-control': 'private, no-store',
      });
      return { data: { user: null } };
    });
    const response = await updateSession(new NextRequest('https://example.com/dashboard?lang=en'));

    expect(response.headers.get('location')).toBe('https://example.com/auth/login?redirect=%2Fdashboard');
    expect(response.cookies.get('auth')?.value).toBe('');
    expect(response.cookies.get('NEXT_LOCALE')?.value).toBe('en');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('preserves auth cookie deletions when a device session is revoked', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-id' } } });
    mocks.maybeSingle.mockResolvedValue({ data: { is_active: false } });
    mocks.signOut.mockImplementation(async () => {
      cookies.setAll([
        { name: 'auth.0', value: '', options: { path: '/', maxAge: 0 } },
        { name: 'auth.1', value: '', options: { path: '/', maxAge: 0 } },
      ], { 'cache-control': 'private, no-store' });
      return { error: null };
    });
    const response = await updateSession(new NextRequest('https://example.com/dashboard', {
      headers: { cookie: 'dartify_session_token=device; auth.0=old; auth.1=old' },
    }));

    expect(response.headers.get('location')).toBe('https://example.com/auth/login?reason=session_revoked');
    expect(response.cookies.get('auth.0')?.value).toBe('');
    expect(response.cookies.get('auth.1')?.value).toBe('');
    expect(response.cookies.get('dartify_session_token')?.value).toBe('');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('proactively refreshes near-expiry sessions in middleware', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-id' } } });
    mocks.getSession.mockResolvedValue({
      data: { session: { expires_at: Math.floor(Date.now() / 1000) + 60 } },
    });
    mocks.refreshSession.mockImplementation(async () => {
      cookies.setAll([{ name: 'sb-auth', value: 'refreshed', options: { path: '/' } }], {});
      return { data: { session: null, user: null }, error: null };
    });

    const response = await updateSession(new NextRequest('https://example.com/dashboard'));

    expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
    expect(response.cookies.get('sb-auth')?.value).toBe('refreshed');
  });
});
