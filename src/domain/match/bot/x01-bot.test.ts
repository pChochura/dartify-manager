import { describe, expect, it } from 'vitest';
import { getBotProfile } from './bot-profile';
import { generateX01BotVisit } from './x01-bot';

describe('x01-bot', () => {
  it('generates visits within valid dart range [0, 180]', () => {
    const profile = getBotProfile(4); // avg 62
    for (let i = 0; i < 100; i++) {
      const result = generateX01BotVisit(501, profile);
      expect(result.points).toBeGreaterThanOrEqual(0);
      expect(result.points).toBeLessThanOrEqual(180);
      expect(result.isCheckout).toBe(false);
    }
  });

  it('never leaves 1 remaining on double-out', () => {
    const profile = getBotProfile(5);
    for (let remaining = 2; remaining <= 170; remaining++) {
      const result = generateX01BotVisit(remaining, profile, { isDoubleOut: true });
      if (!result.isBust && !result.isCheckout) {
        const left = remaining - result.points;
        expect(left).not.toBe(1);
      }
    }
  });

  it('correctly executes checkouts when within finish range', () => {
    const proProfile = getBotProfile(7); // high double rate
    // Deterministic randomFn: returns 0.01 (always succeeds checkout)
    const result = generateX01BotVisit(40, proProfile, {
      isDoubleOut: true,
      randomFn: () => 0.01,
    });
    expect(result.isCheckout).toBe(true);
    expect(result.points).toBe(40);
    expect(result.isBust).toBe(false);
  });

  it('treats bogey numbers (169, 168, etc.) as non-checkoutable', () => {
    const proProfile = getBotProfile(7);
    const result = generateX01BotVisit(169, proProfile, {
      isDoubleOut: true,
      randomFn: () => 0.001,
    });
    expect(result.isCheckout).toBe(false);
  });

  it('converges roughly to target average over many visits', () => {
    const profile = getBotProfile(3); // target 52
    let totalPoints = 0;
    const visits = 500;
    for (let i = 0; i < visits; i++) {
      const res = generateX01BotVisit(501, profile);
      totalPoints += res.points;
    }
    const average = totalPoints / visits;
    // With 500 visits, average should be within ±6 pts of target 52
    expect(average).toBeGreaterThan(44);
    expect(average).toBeLessThan(60);
  });
});
