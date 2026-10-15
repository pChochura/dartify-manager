import { describe, expect, it } from 'vitest';
import { generateTournamentPassword, isValidTournamentPassword } from './password';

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
});
