import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isTournamentDeviceAuthorized,
  rememberTournamentDevice,
  forgetTournamentDevice,
  isMatchConfirmedInSession,
  rememberMatchConfirmedInSession,
  forgetMatchConfirmedInSession,
} from './tournament-auth-storage';

describe('tournament-auth-storage', () => {
  const tournamentId = 'tourn-123';
  const token = 'dartify_tok_tourn-123_hashxyz';
  const matchId = 'match-456';

  const mockStorage = new Map<string, string>();
  const mockSessionStorage = new Map<string, string>();

  const originalWindow = global.window;

  beforeEach(() => {
    mockStorage.clear();
    mockSessionStorage.clear();

    const localStorageMock = {
      getItem: (k: string) => mockStorage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mockStorage.set(k, v);
      },
      removeItem: (k: string) => {
        mockStorage.delete(k);
      },
      clear: () => mockStorage.clear(),
    };

    const sessionStorageMock = {
      getItem: (k: string) => mockSessionStorage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mockSessionStorage.set(k, v);
      },
      removeItem: (k: string) => {
        mockSessionStorage.delete(k);
      },
      clear: () => mockSessionStorage.clear(),
    };

    (global as unknown as { window: unknown }).window = {
      localStorage: localStorageMock,
      sessionStorage: sessionStorageMock,
    };
    (global as unknown as { localStorage: unknown }).localStorage = localStorageMock;
    (global as unknown as { sessionStorage: unknown }).sessionStorage = sessionStorageMock;
  });

  afterEach(() => {
    (global as unknown as { window: unknown }).window = originalWindow;
  });

  it('remembers tournament authorization in localStorage', () => {
    rememberTournamentDevice(tournamentId, token);

    expect(mockStorage.get(`dartify_tourn_auth_${tournamentId}`)).toBe(token);
    expect(isTournamentDeviceAuthorized(tournamentId, token)).toBe(true);
  });

  it('verifies tournament device is authorized', () => {
    mockStorage.set(`dartify_tourn_auth_${tournamentId}`, token);

    const isAuth = isTournamentDeviceAuthorized(tournamentId, token);
    expect(isAuth).toBe(true);
  });

  it('returns false and rejects invalid expectedToken', () => {
    mockStorage.set(`dartify_tourn_auth_${tournamentId}`, token);
    const isAuth = isTournamentDeviceAuthorized(tournamentId, 'different_token');
    expect(isAuth).toBe(false);
  });

  it('forgets tournament authorization from localStorage', () => {
    rememberTournamentDevice(tournamentId, token);
    forgetTournamentDevice(tournamentId);

    expect(mockStorage.get(`dartify_tourn_auth_${tournamentId}`)).toBeUndefined();
    expect(isTournamentDeviceAuthorized(tournamentId, token)).toBe(false);
  });

  it('remembers match confirmation in sessionStorage', () => {
    rememberMatchConfirmedInSession(matchId);

    expect(mockSessionStorage.get(`dartify_intent_confirmed_${matchId}`)).toBe('true');
    expect(isMatchConfirmedInSession(matchId)).toBe(true);
  });

  it('forgets match confirmation from sessionStorage', () => {
    rememberMatchConfirmedInSession(matchId);
    forgetMatchConfirmedInSession(matchId);

    expect(mockSessionStorage.get(`dartify_intent_confirmed_${matchId}`)).toBeUndefined();
    expect(isMatchConfirmedInSession(matchId)).toBe(false);
  });
});
