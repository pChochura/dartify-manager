import { describe, expect, it } from 'vitest';
import { appendDigit, isPinComplete, isPinVersionRevoked, removeLastDigit } from './pin-entry';

describe('pin entry', () => {
  it('appends up to four digits and ignores non-digits', () => {
    let pin = '';
    for (const d of ['1', '2', 'x', '3', '4', '5']) pin = appendDigit(pin, d);
    expect(pin).toBe('1234');
    expect(isPinComplete(pin)).toBe(true);
  });

  it('removes the last digit', () => {
    expect(removeLastDigit('12')).toBe('1');
    expect(removeLastDigit('')).toBe('');
  });

  it('detects PIN regeneration', () => {
    expect(isPinVersionRevoked(2, 1)).toBe(true);
    expect(isPinVersionRevoked(1, 1)).toBe(false);
    expect(isPinVersionRevoked(null, 1)).toBe(false);
    expect(isPinVersionRevoked(0, 1)).toBe(false);
  });
});
