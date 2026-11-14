/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { signUpAction } from './actions';
import * as serverClient from '@/lib/supabase/server';

vi.mock('@/lib/supabase/server');
vi.mock('next/headers', () => ({
  headers: () => ({
    get: (key: string) => (key === 'origin' ? 'http://localhost:3000' : null),
  }),
  cookies: () => ({
    set: vi.fn(),
    get: vi.fn(),
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT: ${url}`);
  }),
  RedirectType: { replace: 'replace', push: 'push' },
}));

describe('signUpAction', () => {
  let mockSupabase: any;

  beforeEach(() => {
    vi.clearAllMocks();

    mockSupabase = {
      auth: {
        signUp: vi.fn().mockResolvedValue({ data: { user: null, session: null }, error: null }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      }),
      rpc: vi.fn().mockResolvedValue({ data: { success: true }, error: null }),
    };

    vi.mocked(serverClient.createClient).mockReturnValue(mockSupabase);
  });

  it('rejects invalid email addresses', async () => {
    const formData = new FormData();
    formData.append('email', 'not-an-email');
    formData.append('password', 'Secret123!');
    formData.append('confirmPassword', 'Secret123!');

    const res = await signUpAction(formData);
    expect(res).toEqual({ error: 'emailInvalid' });
  });

  it('rejects passwords shorter than 8 characters', async () => {
    const formData = new FormData();
    formData.append('email', 'player@example.com');
    formData.append('password', 'short');
    formData.append('confirmPassword', 'short');

    const res = await signUpAction(formData);
    expect(res).toEqual({ error: 'passwordMinLength' });
  });

  it('rejects mismatched passwords', async () => {
    const formData = new FormData();
    formData.append('email', 'player@example.com');
    formData.append('password', 'Password123!');
    formData.append('confirmPassword', 'Mismatch123!');

    const res = await signUpAction(formData);
    expect(res).toEqual({ error: 'passwordsDoNotMatch' });
  });

  it('allows requesting organizer access without nickname (defaults to email handle)', async () => {
    const formData = new FormData();
    formData.append('email', 'organizer@example.com');
    formData.append('password', 'Password123!');
    formData.append('confirmPassword', 'Password123!');
    formData.append('role', 'organizer');
    formData.append('requestOrganizer', 'true');
    formData.append('fullName', ''); // Optional player nickname
    formData.append('venueName', 'Red Lion Pub');
    formData.append('city', 'London');

    await expect(signUpAction(formData)).rejects.toThrow('NEXT_REDIRECT: /auth/check-email');

    expect(mockSupabase.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'organizer@example.com',
        options: expect.objectContaining({
          data: expect.objectContaining({
            full_name: '',
            venue_name: 'Red Lion Pub',
            city: 'London',
          }),
        }),
      })
    );
  });

  it('requires venue name when requesting organizer access', async () => {
    const formData = new FormData();
    formData.append('email', 'organizer@example.com');
    formData.append('password', 'Password123!');
    formData.append('confirmPassword', 'Password123!');
    formData.append('role', 'organizer');
    formData.append('requestOrganizer', 'true');
    formData.append('fullName', 'John Dartmaster');
    formData.append('venueName', ''); // Missing venue name
    formData.append('city', 'London');

    const res = await signUpAction(formData);
    expect(res).toEqual({ error: 'venueNameRequired' });
  });

  it('requires city when requesting organizer access', async () => {
    const formData = new FormData();
    formData.append('email', 'organizer@example.com');
    formData.append('password', 'Password123!');
    formData.append('confirmPassword', 'Password123!');
    formData.append('role', 'organizer');
    formData.append('requestOrganizer', 'true');
    formData.append('fullName', 'John Dartmaster');
    formData.append('venueName', 'Red Lion Pub');
    formData.append('city', ''); // Missing city

    const res = await signUpAction(formData);
    expect(res).toEqual({ error: 'cityRequired' });
  });

  it('successfully registers standard player and redirects to check-email', async () => {
    const formData = new FormData();
    formData.append('fullName', 'Luke Darts');
    formData.append('email', 'luke@example.com');
    formData.append('password', 'Password123!');
    formData.append('confirmPassword', 'Password123!');
    formData.append('role', 'player');

    await expect(signUpAction(formData)).rejects.toThrow('NEXT_REDIRECT: /auth/check-email');

    expect(mockSupabase.auth.signUp).toHaveBeenCalledWith({
      email: 'luke@example.com',
      password: 'Password123!',
      options: {
        emailRedirectTo: 'http://localhost:3000/auth/callback?next=%2Fplayer',
        data: {
          full_name: 'Luke Darts',
          nickname: 'Luke Darts',
          role: 'player',
          request_organizer: false,
          venue_name: '',
          city: '',
          phone: '',
          notes: '',
        },
      },
    });
  });

  it('successfully registers with organizer request and passes application metadata', async () => {
    const formData = new FormData();
    formData.append('fullName', 'John Dartmaster');
    formData.append('email', 'john@redlion.co.uk');
    formData.append('password', 'Password123!');
    formData.append('confirmPassword', 'Password123!');
    formData.append('role', 'organizer');
    formData.append('requestOrganizer', 'true');
    formData.append('venueName', 'Red Lion Pub');
    formData.append('city', 'London');
    formData.append('phone', '+44 7123 456789');
    formData.append('notes', '4 physical boards, Friday night league');

    await expect(signUpAction(formData)).rejects.toThrow('NEXT_REDIRECT: /auth/check-email');

    expect(mockSupabase.auth.signUp).toHaveBeenCalledWith({
      email: 'john@redlion.co.uk',
      password: 'Password123!',
      options: {
        emailRedirectTo: 'http://localhost:3000/auth/callback?next=%2Fplayer%3Ftab%3Dsettings',
        data: {
          full_name: 'John Dartmaster',
          nickname: 'John Dartmaster',
          role: 'player',
          request_organizer: true,
          venue_name: 'Red Lion Pub',
          city: 'London',
          phone: '+44 7123 456789',
          notes: '4 physical boards, Friday night league',
        },
      },
    });
  });

  it('handles existing user error from Supabase auth', async () => {
    mockSupabase.auth.signUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'User already registered' },
    });

    const formData = new FormData();
    formData.append('fullName', 'Luke Darts');
    formData.append('email', 'existing@example.com');
    formData.append('password', 'Password123!');
    formData.append('confirmPassword', 'Password123!');

    const res = await signUpAction(formData);
    expect(res).toEqual({ error: 'userAlreadyExists' });
  });

  it('handles auto-confirmed session and guarantees organizer application is submitted', async () => {
    mockSupabase.auth.signUp.mockResolvedValueOnce({
      data: {
        user: { id: 'usr-123' },
        session: { access_token: 'token-abc' },
      },
      error: null,
    });

    const formData = new FormData();
    formData.append('fullName', 'Sarah Connor');
    formData.append('email', 'sarah@example.com');
    formData.append('password', 'Password123!');
    formData.append('confirmPassword', 'Password123!');
    formData.append('role', 'organizer');
    formData.append('requestOrganizer', 'true');
    formData.append('venueName', 'Club Bullseye');
    formData.append('city', 'Kraków');

    await expect(signUpAction(formData)).rejects.toThrow('NEXT_REDIRECT: /player?tab=settings');

    expect(mockSupabase.rpc).toHaveBeenCalledWith(
      'register_active_session',
      expect.objectContaining({ p_user_id: 'usr-123' })
    );

    expect(mockSupabase.rpc).toHaveBeenCalledWith(
      'submit_organizer_application',
      expect.objectContaining({
        p_venue_name: 'Club Bullseye',
        p_city: 'Kraków',
      })
    );
  });
});
