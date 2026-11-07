import { describe, expect, it } from 'vitest';
import { getCheckoutGuide, getPossibleCheckoutDarts, getDartsAtDoubleOptions, validateDartThrow } from './checkouts';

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

describe('getPossibleCheckoutDarts', () => {
  it('identifies 1, 2, and 3 dart checkouts for double scores', () => {
    expect(getPossibleCheckoutDarts(40)).toEqual([1, 2, 3]);
    expect(getPossibleCheckoutDarts(50)).toEqual([1, 2, 3]);
    expect(getPossibleCheckoutDarts(32)).toEqual([1, 2, 3]);
  });

  it('identifies 2 and 3 dart checkouts for odd or 2-dart scores', () => {
    expect(getPossibleCheckoutDarts(41)).toEqual([2, 3]);
    expect(getPossibleCheckoutDarts(76)).toEqual([2, 3]);
    expect(getPossibleCheckoutDarts(101)).toEqual([2, 3]);
    expect(getPossibleCheckoutDarts(110)).toEqual([2, 3]);
  });

  it('identifies 3 dart only checkouts for scores over 110 or impossible 2-dart checkouts', () => {
    expect(getPossibleCheckoutDarts(111)).toEqual([3]);
    expect(getPossibleCheckoutDarts(120)).toEqual([3]);
    expect(getPossibleCheckoutDarts(170)).toEqual([3]);
    expect(getPossibleCheckoutDarts(102)).toEqual([3]);
  });

  it('returns [3] fallback for out of range or bogey numbers', () => {
    expect(getPossibleCheckoutDarts(159)).toEqual([3]);
    expect(getPossibleCheckoutDarts(180)).toEqual([3]);
  });
});

describe('getDartsAtDoubleOptions', () => {
  it('calculates options for checkout: cannot finish 59 with 1 dart', () => {
    expect(getDartsAtDoubleOptions(59, true)).toEqual([2, 3]);
    expect(getDartsAtDoubleOptions(40, true)).toEqual([1, 2, 3]);
    expect(getDartsAtDoubleOptions(50, true)).toEqual([1, 2, 3]);
    expect(getDartsAtDoubleOptions(120, true)).toEqual([3]);
  });

  it('calculates options for non-checkout with score <= 50', () => {
    // Even scores <= 40 or Bull 50: can throw dart 1, 2, and 3 at double
    expect(getDartsAtDoubleOptions(40, false)).toEqual([0, 1, 2, 3]);
    expect(getDartsAtDoubleOptions(50, false)).toEqual([0, 1, 2, 3]);
    expect(getDartsAtDoubleOptions(32, false)).toEqual([0, 1, 2, 3]);
    expect(getDartsAtDoubleOptions(2, false)).toEqual([0, 1, 2, 3]);

    // Odd scores <= 50: dart 1 had to be setup single, max 2 darts at double
    expect(getDartsAtDoubleOptions(41, false)).toEqual([0, 1, 2]);
    expect(getDartsAtDoubleOptions(35, false)).toEqual([0, 1, 2]);
    expect(getDartsAtDoubleOptions(17, false)).toEqual([0, 1, 2]);
    expect(getDartsAtDoubleOptions(3, false)).toEqual([0, 1, 2]);
  });

  it('returns [0] for non-checkout when score > 50', () => {
    expect(getDartsAtDoubleOptions(60, false)).toEqual([0]);
    expect(getDartsAtDoubleOptions(100, false)).toEqual([0]);
  });
});
