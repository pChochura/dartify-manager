import { describe, it, expect } from 'vitest';
import {
  addCricketDart,
  removeCricketDart,
  resolveCricketKeyAction,
  type CricketKeyboardState,
} from './cricket-turn-handler';

describe('cricket-turn-handler', () => {
  it('adds darts in order and increments active slot up to 2', () => {
    const darts: import('@/domain/match/cricket-engine').CricketDart[] = [];
    const slot = 0;

    const res1 = addCricketDart(darts, { target: 20, multiplier: 3 }, slot);
    expect(res1.nextDarts).toHaveLength(1);
    expect(res1.nextSlotIndex).toBe(1);

    const res2 = addCricketDart(res1.nextDarts, { target: 19, multiplier: 1 }, res1.nextSlotIndex);
    expect(res2.nextDarts).toHaveLength(2);
    expect(res2.nextSlotIndex).toBe(2);

    const res3 = addCricketDart(res2.nextDarts, 'miss', res2.nextSlotIndex);
    expect(res3.nextDarts).toHaveLength(3);
    expect(res3.nextSlotIndex).toBe(2); // Caps at slot 2 (3rd dart)
  });

  it('removes darts on backspace', () => {
    const darts = [
      { target: 20 as const, multiplier: 3 as const },
      { target: 19 as const, multiplier: 1 as const },
    ];
    const res = removeCricketDart(darts, 1);
    expect(res.nextDarts).toHaveLength(1);
    expect(res.nextSlotIndex).toBe(1);
  });

  it('resolves keyboard shortcuts for multipliers and targets', () => {
    const state: CricketKeyboardState = {
      activeDarts: [{ target: 20, multiplier: 3 }],
      selectedSlotIndex: 1,
      selectedMultiplier: 1,
    };

    expect(resolveCricketKeyAction({ key: 'b' }, state)).toEqual({
      type: 'record_target',
      target: 25,
    });

    expect(resolveCricketKeyAction({ key: 'm' }, state)).toEqual({
      type: 'record_miss',
    });

    expect(resolveCricketKeyAction({ key: 't' }, state)).toEqual({
      type: 'set_multiplier',
      multiplier: 3,
    });

    expect(resolveCricketKeyAction({ key: 'Enter' }, state)).toEqual({
      type: 'submit',
    });

    expect(resolveCricketKeyAction({ key: 'Backspace' }, state)).toEqual({
      type: 'backspace',
    });
  });

  it('ignores keys when modal is open or submitting', () => {
    const state: CricketKeyboardState = {
      activeDarts: [{ target: 20, multiplier: 3 }],
      selectedSlotIndex: 1,
      selectedMultiplier: 1,
      isModalOpen: true,
    };

    expect(resolveCricketKeyAction({ key: 'b' }, state)).toBeNull();
    expect(resolveCricketKeyAction({ key: 'Enter' }, state)).toBeNull();
  });
});
