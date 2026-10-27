export interface PlayerIdentity {
  firstName: string;
  lastName: string;
  nickname: string;
}

const collapse = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();

export function mergePlayerName(firstName: string, lastName: string): string {
  return [collapse(firstName), collapse(lastName)].filter(Boolean).join(' ');
}

/** Splits a stored full name at the first space; the remainder is treated as the surname. */
export function splitFullName(fullName: string | null | undefined): { firstName: string; lastName: string } {
  const clean = collapse(fullName);
  const index = clean.indexOf(' ');
  if (index === -1) return { firstName: clean, lastName: '' };
  return { firstName: clean.slice(0, index), lastName: clean.slice(index + 1) };
}

/** A profile nickname equal to the full name is a legacy default, not a real nickname. */
export function resolveProfileIdentity(
  profile: { fullName?: string | null; nickname?: string | null } | null | undefined
): PlayerIdentity {
  const fullName = collapse(profile?.fullName);
  const nickname = collapse(profile?.nickname);
  if (fullName) {
    return { ...splitFullName(fullName), nickname: nickname && nickname !== fullName ? nickname : '' };
  }
  return { firstName: '', lastName: '', nickname };
}

export function normalizeNickname(nickname: string | null | undefined): string {
  return collapse(nickname).replace(/^@+/, '');
}
