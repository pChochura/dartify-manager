import { describe, expect, it } from 'vitest';
import { resolveTabFromQuery, buildTabUrl } from './useTabQueryState';

describe('useTabQueryState helpers', () => {
  describe('resolveTabFromQuery', () => {
    it('returns defaultValue when searchString is empty or null', () => {
      expect(resolveTabFromQuery('', 'tab', 'tournaments')).toBe('tournaments');
      expect(resolveTabFromQuery(null, 'tab', 'tournaments')).toBe('tournaments');
      expect(resolveTabFromQuery(undefined, 'tab', 'tournaments')).toBe('tournaments');
    });

    it('returns param value from search string when present', () => {
      expect(resolveTabFromQuery('?tab=clubs', 'tab', 'tournaments')).toBe('clubs');
      expect(resolveTabFromQuery('tab=clubs', 'tab', 'tournaments')).toBe('clubs');
      expect(resolveTabFromQuery('?foo=bar&tab=venue', 'tab', 'tournaments')).toBe('venue');
    });

    it('validates against validTabs whitelist if provided', () => {
      const valid = ['tournaments', 'clubs', 'venue'] as const;
      expect(resolveTabFromQuery('?tab=clubs', 'tab', 'tournaments', valid)).toBe('clubs');
      expect(resolveTabFromQuery('?tab=invalidTab', 'tab', 'tournaments', valid)).toBe('tournaments');
    });

    it('works with custom parameter names', () => {
      expect(resolveTabFromQuery('?view=roster', 'view', 'viewer')).toBe('roster');
      expect(resolveTabFromQuery('?tab=roster', 'view', 'viewer')).toBe('viewer');
    });
  });

  describe('buildTabUrl', () => {
    it('appends tab parameter to a pathname', () => {
      expect(buildTabUrl('/dashboard', 'tab', 'clubs')).toBe('/dashboard?tab=clubs');
    });

    it('updates existing tab parameter while preserving other query parameters', () => {
      expect(buildTabUrl('/dashboard?tab=tournaments&filter=active', 'tab', 'clubs')).toBe(
        '/dashboard?tab=clubs&filter=active'
      );
    });

    it('preserves hash in URL', () => {
      expect(buildTabUrl('/dashboard#section', 'tab', 'venue')).toBe('/dashboard?tab=venue#section');
    });

    it('works with full absolute URLs', () => {
      expect(buildTabUrl('https://dartify.app/player?role=player', 'tab', 'stats')).toBe(
        'https://dartify.app/player?role=player&tab=stats'
      );
    });
  });
});
