/**
 * Generates an automatic, human-friendly tournament password.
 * Format: "DART-XXXX" where XXXX is 4 random digits (1000-9999).
 */
export function generateTournamentPassword(): string {
  const code = Math.floor(1000 + Math.random() * 9000);
  return `DART-${code}`;
}

export function isValidTournamentPassword(password: string | null | undefined): boolean {
  return typeof password === 'string' && password.trim().length >= 2 && password.trim().length <= 64;
}
