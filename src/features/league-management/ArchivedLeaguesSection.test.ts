import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ArchivedLeaguesSection } from './ArchivedLeaguesSection';
import type { League } from '@/domain/league/types';

// Mock next-intl
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, unknown>) => {
    if (key === 'trash.daysRemaining' && params?.count != null) {
      return `${params.count} days remaining`;
    }
    if (key === 'trash.confirmDeleteDesc' && params?.name != null) {
      return `Are you sure you want to permanently delete "${params.name}"?`;
    }
    return key;
  },
}));

// Mock actions
vi.mock('@/app/leagues/actions', () => ({
  restoreLeagueAction: vi.fn().mockResolvedValue({ ok: true }),
  permanentDeleteLeagueAction: vi.fn().mockResolvedValue({ ok: true }),
}));

describe('ArchivedLeaguesSection', () => {
  const mockLeague: League = {
    id: 'league-1',
    organizerId: 'org-1',
    clubId: null,
    name: 'Archived Dart League',
    slug: 'archived-dart-league',
    description: 'A friendly league now in trash',
    logoUrl: null,
    format: 'circuit',
    isPrivate: false,
    allowGuests: true,
    requiresApproval: false,
    createdAt: '2026-10-01T12:00:00Z',
    updatedAt: '2026-11-01T12:00:00Z',
    deletedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago -> 25 days remaining
  };

  it('renders empty state when there are no archived leagues', () => {
    const html = renderToString(
      React.createElement(ArchivedLeaguesSection, {
        archivedLeagues: [],
      })
    );

    expect(html).toContain('trash.emptyTitle');
    expect(html).toContain('trash.emptyDesc');
  });

  it('renders archived league card with in-trash badge and calculated days remaining', () => {
    const html = renderToString(
      React.createElement(
        TooltipProvider,
        null,
        React.createElement(ArchivedLeaguesSection, {
          archivedLeagues: [mockLeague],
        })
      )
    );

    expect(html).toContain('Archived Dart League');
    expect(html).toContain('trash.deletedBadge');
    expect(html).toContain('25 days remaining');
    expect(html).toContain('trash.restoreBtn');
    expect(html).toContain('trash.deletePermanentlyBtn');
  });
});
