import { describe, it, expect } from 'vitest';
import {
  createInitialMatchSession,
  reduceMatchSession,
  sessionThrowToRow,
} from '@/domain/match/session-engine';

describe('lastThrow resolution for scorer mobile view', () => {
  it('reflects the most recently recorded throw at index 0 after successive throws', () => {
    let state = createInitialMatchSession({
      matchId: 'm1',
      tournamentId: 't1',
      stationSessionId: 's1',
      player1Id: 'p1',
      player2Id: 'p2',
    });

    // 1st throw: 60
    state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 60 }).state;
    let throws = state.throws.map(sessionThrowToRow);
    let lastThrow = throws.length > 0 ? throws[0] : null;
    expect(lastThrow?.points_scored).toBe(60);

    // 2nd throw: 100
    state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 100 }).state;
    throws = state.throws.map(sessionThrowToRow);
    lastThrow = throws.length > 0 ? throws[0] : null;
    expect(lastThrow?.points_scored).toBe(100);

    // 3rd throw: 140
    state = reduceMatchSession(state, { type: 'RECORD_THROW', points: 140 }).state;
    throws = state.throws.map(sessionThrowToRow);
    lastThrow = throws.length > 0 ? throws[0] : null;
    expect(lastThrow?.points_scored).toBe(140);

    // After undoing 140, the previous throw (100) becomes lastThrow
    state = reduceMatchSession(state, { type: 'UNDO_LAST_THROW' }).state;
    throws = state.throws.map(sessionThrowToRow);
    lastThrow = throws.length > 0 ? throws[0] : null;
    expect(lastThrow?.points_scored).toBe(100);

    // After undoing 100, the first throw (60) becomes lastThrow
    state = reduceMatchSession(state, { type: 'UNDO_LAST_THROW' }).state;
    throws = state.throws.map(sessionThrowToRow);
    lastThrow = throws.length > 0 ? throws[0] : null;
    expect(lastThrow?.points_scored).toBe(60);

    // After undoing 60, no throws remain
    state = reduceMatchSession(state, { type: 'UNDO_LAST_THROW' }).state;
    throws = state.throws.map(sessionThrowToRow);
    lastThrow = throws.length > 0 ? throws[0] : null;
    expect(lastThrow).toBeNull();
  });
});
