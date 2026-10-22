import { describe, expect, it } from 'vitest';
import { slugifyClubName, validateClubInput } from './validation';

describe('Club Validation Domain Logic', () => {
  describe('slugifyClubName', () => {
    it('converts basic text to url slug', () => {
      expect(slugifyClubName('Warsaw Darts Club')).toBe('warsaw-darts-club');
    });

    it('correctly handles Polish diacritics', () => {
      expect(slugifyClubName('Kraków Darts Żółw Śląsk')).toBe('krakow-darts-zolw-slask');
    });

    it('strips punctuation and special characters', () => {
      expect(slugifyClubName('Dart & Friends (100% Precision!)')).toBe('dart-friends-100-precision');
    });

    it('removes leading and trailing hyphens', () => {
      expect(slugifyClubName('---Dart Club---')).toBe('dart-club');
    });
  });

  describe('validateClubInput', () => {
    it('passes on valid input', () => {
      const res = validateClubInput({
        name: 'Royal Darts Club',
        slug: 'royal-darts-club',
        website: 'https://royaldarts.com',
      });
      expect(res.ok).toBe(true);
    });

    it('rejects too short name', () => {
      const res = validateClubInput({ name: ' ' });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('nameTooShort');
      }
    });

    it('rejects invalid slug format', () => {
      const res = validateClubInput({
        name: 'Valid Name',
        slug: 'Invalid Slug!',
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('slugInvalidFormat');
      }
    });

    it('rejects invalid website url', () => {
      const res = validateClubInput({
        name: 'Valid Name',
        website: 'not-a-valid-url',
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toBe('websiteInvalidFormat');
      }
    });
  });
});
