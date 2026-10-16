import { describe, expect, it } from 'vitest';
import { generateTournamentPassword, isValidTournamentPassword } from './password';
import { verifyTournamentPassword } from './join';

describe('tournament password domain logic', () => {
  it('generates a password matching DART-XXXX format', () => {
    const password = generateTournamentPassword();
    expect(password).toMatch(/^DART-[1-9][0-9]{3}$/);
  });

  it('validates password length bounds correctly', () => {
    expect(isValidTournamentPassword('DART-1234')).toBe(true);
    expect(isValidTournamentPassword('a')).toBe(false);
    expect(isValidTournamentPassword('')).toBe(false);
    expect(isValidTournamentPassword(null)).toBe(false);
    expect(isValidTournamentPassword('x'.repeat(65))).toBe(false);
  });

  it('verifies passwords case-insensitively and handles whitespace', () => {
    // Exact match
    expect(verifyTournamentPassword('DART-1234', 'DART-1234')).toMatchObject({ ok: true });
    // Lowercase match
    expect(verifyTournamentPassword('DART-1234', 'dart-1234')).toMatchObject({ ok: true });
    // Mixed case match
    expect(verifyTournamentPassword('DART-1234', 'dArT-1234')).toMatchObject({ ok: true });
    // Surrounding whitespace
    expect(verifyTournamentPassword('DART-1234', '  dart-1234  ')).toMatchObject({ ok: true });
    // Incorrect password
    expect(verifyTournamentPassword('DART-1234', 'DART-9999')).toMatchObject({
      ok: false,
      error: { message: 'Incorrect tournament password.' },
    });
    // Missing password
    expect(verifyTournamentPassword('DART-1234', '')).toMatchObject({ ok: false });
    expect(verifyTournamentPassword('DART-1234', null)).toMatchObject({ ok: false });
    // Tournament with no password configured allows access
    expect(verifyTournamentPassword(null, 'anything')).toMatchObject({ ok: true });
    expect(verifyTournamentPassword('', 'anything')).toMatchObject({ ok: true });
  });
});
