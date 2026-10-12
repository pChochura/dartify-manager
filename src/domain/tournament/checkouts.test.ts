import { describe, expect, it } from 'vitest';
import { getCheckoutGuide, validateDartThrow } from './checkouts';

describe('getCheckoutGuide', () => {
  it('returns null outside the checkout range and for bogey numbers', () => {
    expect(getCheckoutGuide(1)).toBeNull();
    expect(getCheckoutGuide(171)).toBeNull();
    expect(getCheckoutGuide(169)).toBeNull();
  });

  it('returns a guide for 170', () => {
    expect(getCheckoutGuide(170)).toBeTruthy();
  });
});

describe('validateDartThrow', () => {
  it('rejects out of range scores', () => {
    expect(validateDartThrow(501, 181).isValid).toBe(false);
    expect(validateDartThrow(501, -1).isValid).toBe(false);
  });

  it('rejects impossible 3-dart scores', () => {
    expect(validateDartThrow(501, 179).isValid).toBe(false);
  });

  it('accepts a normal throw', () => {
    expect(validateDartThrow(501, 100)).toMatchObject({ isValid: true, isBust: false, scoreAfter: 401 });
  });

  it('busts when going below zero or to one', () => {
    expect(validateDartThrow(40, 60)).toMatchObject({ isBust: true, scoreAfter: 40 });
    expect(validateDartThrow(41, 40)).toMatchObject({ isBust: true, scoreAfter: 41 });
  });

  it('detects a winning checkout', () => {
    expect(validateDartThrow(40, 40)).toMatchObject({ isWinningCheckout: true, scoreAfter: 0 });
  });

  it('busts on checkout from a bogey number', () => {
    expect(validateDartThrow(159, 159).isBust).toBe(true);
  });

  it('honours manual bust', () => {
    expect(validateDartThrow(100, 0, true)).toMatchObject({ isBust: true, scoreAfter: 100 });
  });
});
