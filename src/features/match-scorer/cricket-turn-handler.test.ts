import { describe, it, expect } from 'vitest';
import {
  addCricketDart,
  removeCricketDart,
  resolveCricketKeyAction,
  type CricketKeyboardState,
  MAX_CRICKET_DARTS_PER_TURN,
} from './cricket-turn-handler';

describe('cricket-turn-handler', () => {
  it('allows adding up to 9 darts per turn and caps at 9', () => {
    let darts: import('@/domain/match/cricket-engine').CricketDart[] = [];

    for (let i = 0; i < MAX_CRICKET_DARTS_PER_TURN; i++) {
      const res = addCricketDart(darts, { target: 20, multiplier: 1 });
      expect(res.nextDarts).toHaveLength(i + 1);
      darts = res.nextDarts;
    }

    expect(darts).toHaveLength(9);

    // 10th click should not add more darts
    const overflow = addCricketDart(darts, { target: 19, multiplier: 1 });
    expect(overflow.nextDarts).toHaveLength(9);
  });

  it('removes darts on backspace and by index', () => {
    const darts = [
      { target: 20 as const, multiplier: 1 as const },
      { target: 19 as const, multiplier: 1 as const },
      { target: 18 as const, multiplier: 1 as const },
    ];
    // Remove last dart
    const res1 = removeCricketDart(darts);
    expect(res1.nextDarts).toHaveLength(2);
    expect(res1.nextDarts.map((d) => (d === 'miss' ? 'miss' : d.target))).toEqual([20, 19]);

    // Remove by index
    const res2 = removeCricketDart(darts, 0);
    expect(res2.nextDarts).toHaveLength(2);
    expect(res2.nextDarts.map((d) => (d === 'miss' ? 'miss' : d.target))).toEqual([19, 18]);
  });

  it('resolves keyboard shortcuts for targets, miss, submit and backspace', () => {
    const state: CricketKeyboardState = {
      activeDarts: [{ target: 20, multiplier: 1 }],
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

    expect(resolveCricketKeyAction({ key: '0' }, state)).toEqual({
      type: 'record_miss',
    });

    expect(resolveCricketKeyAction({ key: 'Enter' }, state)).toEqual({
      type: 'submit',
    });

    expect(resolveCricketKeyAction({ key: 'Backspace' }, state)).toEqual({
      type: 'backspace',
    });

    expect(resolveCricketKeyAction({ key: 'Escape' }, state)).toEqual({
      type: 'clear',
    });
  });

  it('rejects adding a 4th distinct sector', () => {
    const darts = [
      { target: 20 as const, multiplier: 1 as const },
      { target: 19 as const, multiplier: 1 as const },
      { target: 18 as const, multiplier: 1 as const },
    ];
    // Adding 17 (a 4th sector) must be rejected
    const res = addCricketDart(darts, { target: 17, multiplier: 1 });
    expect(res.nextDarts).toHaveLength(3);
    expect(res.nextDarts).toEqual(darts);
  });

  it('rejects keyboard shortcuts when dart budget is full', () => {
    const state: CricketKeyboardState = {
      activeDarts: [
        { target: 20, multiplier: 1 },
        { target: 19, multiplier: 1 },
        { target: 18, multiplier: 1 },
      ],
      selectedSlotIndex: 3,
      selectedMultiplier: 1,
    };

    // 'b' (Bullseye) would be a 4th sector -> blocked
    expect(resolveCricketKeyAction({ key: 'b' }, state)).toBeNull();

    // 'm' (Miss) would be a 4th dart -> blocked
    expect(resolveCricketKeyAction({ key: 'm' }, state)).toBeNull();
  });

  it('ignores keys when modal is open or submitting', () => {
    const state: CricketKeyboardState = {
      activeDarts: [{ target: 20, multiplier: 1 }],
      selectedSlotIndex: 1,
      selectedMultiplier: 1,
      isModalOpen: true,
    };

    expect(resolveCricketKeyAction({ key: 'b' }, state)).toBeNull();
    expect(resolveCricketKeyAction({ key: 'Enter' }, state)).toBeNull();
  });
});
