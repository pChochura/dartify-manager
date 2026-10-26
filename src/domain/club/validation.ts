import type { CreateClubInput, UpdateClubInput } from './types';
import { err, ok, type Result } from '@/lib/result';

export type ClubErrorKey =
  | 'unauthenticated'
  | 'clubNotFound'
  | 'notClubOwner'
  | 'alreadyHasActiveMembership'
  | 'membershipNotFound'
  | 'nameTooShort'
  | 'nameTooLong'
  | 'slugTooShort'
  | 'slugTooLong'
  | 'slugInvalidFormat'
  | 'slugAlreadyTaken'
  | 'websiteInvalidFormat'
  | 'file_too_large'
  | 'invalid_file_type';

export const KNOWN_CLUB_ERRORS: Set<string> = new Set<ClubErrorKey>([
  'unauthenticated',
  'clubNotFound',
  'notClubOwner',
  'alreadyHasActiveMembership',
  'membershipNotFound',
  'nameTooShort',
  'nameTooLong',
  'slugTooShort',
  'slugTooLong',
  'slugInvalidFormat',
  'slugAlreadyTaken',
  'websiteInvalidFormat',
  'file_too_large',
  'invalid_file_type',
]);

export function isKnownClubError(error: string): error is ClubErrorKey {
  return KNOWN_CLUB_ERRORS.has(error);
}

export function slugifyClubName(name: string): string {
  const polishMap: Record<string, string> = {
    ą: 'a',
    ć: 'c',
    ę: 'e',
    ł: 'l',
    ń: 'n',
    ó: 'o',
    ś: 's',
    ź: 'z',
    ż: 'z',
  };

  const normalized = name
    .toLowerCase()
    .split('')
    .map((char) => polishMap[char] || char)
    .join('');

  return normalized
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function validateClubInput(input: CreateClubInput | UpdateClubInput, isUpdate = false): Result<void> {
  if (!isUpdate || input.name !== undefined) {
    const trimmedName = input.name?.trim() ?? '';
    if (trimmedName.length < 2) {
      return err('invalid_input', 'nameTooShort');
    }
    if (trimmedName.length > 80) {
      return err('invalid_input', 'nameTooLong');
    }
  }

  if (input.slug !== undefined && input.slug.trim().length > 0) {
    const trimmedSlug = input.slug.trim();
    if (trimmedSlug.length < 2) {
      return err('invalid_input', 'slugTooShort');
    }
    if (trimmedSlug.length > 80) {
      return err('invalid_input', 'slugTooLong');
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmedSlug)) {
      return err('invalid_input', 'slugInvalidFormat');
    }
  }

  if (input.website && input.website.trim().length > 0) {
    const trimmedWebsite = input.website.trim();
    try {
      const url = new URL(trimmedWebsite);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return err('invalid_input', 'websiteInvalidProtocol');
      }
    } catch {
      return err('invalid_input', 'websiteInvalidFormat');
    }
  }

  return ok(undefined);
}
