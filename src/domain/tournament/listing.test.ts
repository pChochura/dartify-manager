import { describe, expect, it } from 'vitest';
import { sortTournamentsForDisplay } from './listing';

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
