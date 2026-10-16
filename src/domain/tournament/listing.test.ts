import { describe, expect, it } from 'vitest';
import { filterTournaments, sortTournamentsForDisplay } from './listing';

describe('sortTournamentsForDisplay', () => {
  it('orders by status priority then recency without mutating input', () => {
    const input = [
      { id: 'old-open', status: 'open', created_at: '2024-01-01T00:00:00Z' },
      { id: 'done', status: 'completed', created_at: '2024-03-01T00:00:00Z' },
      { id: 'live', status: 'in_progress', created_at: '2024-01-01T00:00:00Z' },
      { id: 'new-open', status: 'open', created_at: '2024-02-01T00:00:00Z' },
    ];
    const sorted = sortTournamentsForDisplay(input).map((t) => t.id);
    expect(sorted).toEqual(['live', 'new-open', 'old-open', 'done']);
    expect(input[0].id).toBe('old-open');
  });
});

describe('filterTournaments', () => {
  const sampleTournaments = [
    {
      id: '1',
      name: 'Mistrzostwa Pod Lasem',
      public_slug: 'pod-lasem-2026',
      venue_name: 'Pub Pod Lasem',
      status: 'open',
      game_mode: '501',
    },
    {
      id: '2',
      name: 'Turniej Piątkowy',
      public_slug: 'piatek-dart',
      venue_name: 'Dart Club Centrum',
      status: 'in_progress',
      game_mode: '301',
    },
    {
      id: '3',
      name: 'Puchar Miasta',
      public_slug: 'puchar-miasta-x',
      venue_name: null,
      status: 'completed',
      game_mode: 'cricket',
    },
  ];

  it('returns all items when criteria are empty or status set to all', () => {
    expect(filterTournaments(sampleTournaments, {})).toHaveLength(3);
    expect(filterTournaments(sampleTournaments, { status: 'all', gameMode: 'all', searchQuery: '' })).toHaveLength(3);
  });

  it('filters by status correctly (active, open, in_progress, completed)', () => {
    const active = filterTournaments(sampleTournaments, { status: 'active' });
    expect(active.map((t) => t.id)).toEqual(['1', '2']);

    const open = filterTournaments(sampleTournaments, { status: 'open' });
    expect(open.map((t) => t.id)).toEqual(['1']);

    const inProgress = filterTournaments(sampleTournaments, { status: 'in_progress' });
    expect(inProgress.map((t) => t.id)).toEqual(['2']);

    const completed = filterTournaments(sampleTournaments, { status: 'completed' });
    expect(completed.map((t) => t.id)).toEqual(['3']);
  });

  it('filters by game mode correctly', () => {
    const fiveOhOne = filterTournaments(sampleTournaments, { gameMode: '501' });
    expect(fiveOhOne.map((t) => t.id)).toEqual(['1']);

    const cricket = filterTournaments(sampleTournaments, { gameMode: 'cricket' });
    expect(cricket.map((t) => t.id)).toEqual(['3']);
  });

  it('filters by search query matching tournament name, venue, or slug (case-insensitive)', () => {
    // Matching tournament name
    expect(filterTournaments(sampleTournaments, { searchQuery: 'Mistrzostwa' })).toHaveLength(1);
    expect(filterTournaments(sampleTournaments, { searchQuery: 'mistrzostwa' })[0].id).toBe('1');

    // Matching venue
    expect(filterTournaments(sampleTournaments, { searchQuery: 'Centrum' })[0].id).toBe('2');

    // Matching slug
    expect(filterTournaments(sampleTournaments, { searchQuery: 'puchar-miasta' })[0].id).toBe('3');

    // No match
    expect(filterTournaments(sampleTournaments, { searchQuery: 'nonexistent' })).toHaveLength(0);
  });

  it('combines search and selectable filters using AND logic', () => {
    const results = filterTournaments(sampleTournaments, {
      status: 'open',
      gameMode: '501',
      searchQuery: 'Lasem',
    });
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('1');

    const mismatch = filterTournaments(sampleTournaments, {
      status: 'in_progress',
      gameMode: '501', // id: 1 is 501 but open; id: 2 is in_progress but 301
    });
    expect(mismatch).toHaveLength(0);
  });
});
