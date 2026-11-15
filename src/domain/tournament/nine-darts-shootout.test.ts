import { describe, it, expect } from 'vitest';
import {
  evaluateNineDartsShootout,
  isValidDartScore,
} from './nine-darts-shootout';

describe('nine-darts-shootout domain', () => {
  const p1 = 'player-1';
  const p2 = 'player-2';

  it('validates dart turn scores', () => {
    expect(isValidDartScore(0)).toBe(true);
    expect(isValidDartScore(60)).toBe(true);
    expect(isValidDartScore(180)).toBe(true);
    expect(isValidDartScore(-1)).toBe(false);
    expect(isValidDartScore(181)).toBe(false);
    expect(isValidDartScore(45.5)).toBe(false);
  });

  it('starts at round 1 with player 1 to throw', () => {
    const state = evaluateNineDartsShootout([], [], p1, p2);
    expect(state.p1Total).toBe(0);
    expect(state.p2Total).toBe(0);
    expect(state.currentRound).toBe(1);
    expect(state.isComplete).toBe(false);
    expect(state.winnerPlayerId).toBeNull();
    expect(state.nextThrowerPlayerId).toBe(p1);
    expect(state.isSuddenDeath).toBe(false);
  });

  it('alternates to player 2 after player 1 throws', () => {
    const state = evaluateNineDartsShootout([100], [], p1, p2);
    expect(state.p1Total).toBe(100);
    expect(state.p2Total).toBe(0);
    expect(state.nextThrowerPlayerId).toBe(p2);
    expect(state.isComplete).toBe(false);
  });

  it('declares winner after 3 throws each when scores differ', () => {
    // 3 throws each = 9 darts each
    const p1Throws = [100, 60, 140]; // 300
    const p2Throws = [85, 80, 100];  // 265
    const state = evaluateNineDartsShootout(p1Throws, p2Throws, p1, p2);

    expect(state.p1Total).toBe(300);
    expect(state.p2Total).toBe(265);
    expect(state.isComplete).toBe(true);
    expect(state.winnerPlayerId).toBe(p1);
    expect(state.isSuddenDeath).toBe(false);
    expect(state.nextThrowerPlayerId).toBeNull();
  });

  it('enters sudden death if tied after 3 throws each', () => {
    const p1Throws = [60, 100, 100]; // 260
    const p2Throws = [80, 80, 100];  // 260
    const state = evaluateNineDartsShootout(p1Throws, p2Throws, p1, p2);

    expect(state.p1Total).toBe(260);
    expect(state.p2Total).toBe(260);
    expect(state.isComplete).toBe(false);
    expect(state.isSuddenDeath).toBe(true);
    expect(state.nextThrowerPlayerId).toBe(p1);
  });

  it('resolves in sudden death when one player scores higher after equal extra throws', () => {
    // 4 throws each: tied after 3, p2 scores higher in round 4
    const p1Throws = [60, 100, 100, 45];  // 305
    const p2Throws = [80, 80, 100, 60];   // 320
    const state = evaluateNineDartsShootout(p1Throws, p2Throws, p1, p2);

    expect(state.p1Total).toBe(305);
    expect(state.p2Total).toBe(320);
    expect(state.isComplete).toBe(true);
    expect(state.winnerPlayerId).toBe(p2);
    expect(state.isSuddenDeath).toBe(true);
  });
});
