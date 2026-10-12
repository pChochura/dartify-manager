import { describe, expect, it } from 'vitest';
import { appendScoreDigit } from './keypad';

describe('appendScoreDigit', () => {
  it('appends digits', () => {
    expect(appendScoreDigit('', '6')).toBe('6');
    expect(appendScoreDigit('6', '0')).toBe('60');
  });

  it('rejects values above 180 and more than three digits', () => {
    expect(appendScoreDigit('18', '1')).toBe('18');
    expect(appendScoreDigit('180', '0')).toBe('180');
  });
});
