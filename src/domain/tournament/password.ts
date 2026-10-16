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

/**
 * Deterministic fast 32-bit FNV-1a/Murmur-like hash for string tokens across environments.
 */
function hashString(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c64e6d;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/**
 * Creates a deterministic authorization token tied to a specific tournament and password.
 * Changing the password changes the expected token, immediately invalidating previously issued tokens.
 */
export function createTournamentAuthToken(
  tournamentId: string,
  password: string | null | undefined
): string {
  if (!password || !password.trim()) {
    return `dartify_open_${tournamentId}`;
  }
  const normalized = password.trim().toUpperCase();
  const hash = hashString(`auth_${tournamentId}_${normalized}`);
  return `dartify_tok_${tournamentId}_${hash}`;
}
