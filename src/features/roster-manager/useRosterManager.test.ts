import { describe, it, expect } from 'vitest';
import { compareRosterPlayers } from './useRosterManager';
import type { RosterPlayer } from './model';

function makePlayer(partial: Partial<RosterPlayer> & { id: string; nickname: string }): RosterPlayer {
  return {
    seed_number: null,
    check_in_status: 'registered',
    fee_paid: false,
    tournament_id: 't-1',
    user_id: null,
    created_at: '2026-10-19T10:00:00Z',
    registration_data: null,
    deleted_at: null,
    ...partial,
  };
}

describe('compareRosterPlayers', () => {
  it('orders seeded players ahead of unseeded players by seed number', () => {
    const p1 = makePlayer({ id: 'p1', nickname: 'Alice', seed_number: 2 });
    const p2 = makePlayer({ id: 'p2', nickname: 'Bob', seed_number: 1 });
    const p3 = makePlayer({ id: 'p3', nickname: 'Charlie', seed_number: null });

    const list = [p1, p3, p2];
    list.sort(compareRosterPlayers);

    expect(list.map((p) => p.nickname)).toEqual(['Bob', 'Alice', 'Charlie']);
  });

  it('orders unseeded players by created_at chronologically', () => {
    const p1 = makePlayer({ id: 'p1', nickname: 'Alice', created_at: '2026-10-19T10:05:00Z' });
    const p2 = makePlayer({ id: 'p2', nickname: 'Bob', created_at: '2026-10-19T10:01:00Z' });
    const p3 = makePlayer({ id: 'p3', nickname: 'Charlie', created_at: '2026-10-19T10:10:00Z' });

    const list = [p1, p3, p2];
    list.sort(compareRosterPlayers);

    expect(list.map((p) => p.nickname)).toEqual(['Bob', 'Alice', 'Charlie']);
  });

  it('deterministically breaks ties with player id for identical created_at', () => {
    const time = '2026-10-19T10:00:00Z';
    const pA = makePlayer({ id: 'uuid-1', nickname: 'Player 1', created_at: time });
    const pB = makePlayer({ id: 'uuid-2', nickname: 'Player 2', created_at: time });
    const pC = makePlayer({ id: 'uuid-3', nickname: 'Player 3', created_at: time });

    const list = [pC, pA, pB];
    list.sort(compareRosterPlayers);

    expect(list.map((p) => p.id)).toEqual(['uuid-1', 'uuid-2', 'uuid-3']);
  });

  it('preserves player order when badge states (check_in_status, fee_paid) are updated', () => {
    const p1 = makePlayer({ id: 'uuid-1', nickname: 'Alice', created_at: '2026-10-19T10:01:00Z' });
    const p2 = makePlayer({ id: 'uuid-2', nickname: 'Bob', created_at: '2026-10-19T10:02:00Z' });
    const p3 = makePlayer({ id: 'uuid-3', nickname: 'Charlie', created_at: '2026-10-19T10:03:00Z' });

    // Simulate updating p2's check_in_status and fee_paid
    const updatedP2: RosterPlayer = { ...p2, check_in_status: 'checked_in', fee_paid: true };
    const updatedList = [p1, updatedP2, p3];
    updatedList.sort(compareRosterPlayers);

    expect(updatedList.map((p) => p.id)).toEqual(['uuid-1', 'uuid-2', 'uuid-3']);
  });

  it('restores a removed player back into their exact original position', () => {
    const p1 = makePlayer({ id: 'uuid-1', nickname: 'Alice', created_at: '2026-10-19T10:01:00Z' });
    const p2 = makePlayer({ id: 'uuid-2', nickname: 'Bob', created_at: '2026-10-19T10:02:00Z' });
    const p3 = makePlayer({ id: 'uuid-3', nickname: 'Charlie', created_at: '2026-10-19T10:03:00Z' });

    // p2 is removed
    const withoutP2 = [p1, p3];

    // p2 is restored
    const restored = [...withoutP2, p2];
    restored.sort(compareRosterPlayers);

    expect(restored.map((p) => p.id)).toEqual(['uuid-1', 'uuid-2', 'uuid-3']);
  });
});
