import { describe, it, expect } from 'vitest';
import {
  parseDartToken,
  evaluateScoreExpression,
  appendScoreInput,
} from './scorer-expression';

describe('parseDartToken', () => {
  it('parses valid single darts', () => {
    expect(parseDartToken('20')).toMatchObject({ isValid: true, points: 20, multiplier: 1 });
    expect(parseDartToken('S20')).toMatchObject({ isValid: true, points: 20, multiplier: 1 });
    expect(parseDartToken('s5')).toMatchObject({ isValid: true, points: 5, multiplier: 1 });
    expect(parseDartToken('0')).toMatchObject({ isValid: true, points: 0 });
    expect(parseDartToken('MISS')).toMatchObject({ isValid: true, points: 0 });
  });

  it('parses valid doubles and triples', () => {
    expect(parseDartToken('D10')).toMatchObject({ isValid: true, points: 20, multiplier: 2 });
    expect(parseDartToken('d20')).toMatchObject({ isValid: true, points: 40, multiplier: 2 });
    expect(parseDartToken('T20')).toMatchObject({ isValid: true, points: 60, multiplier: 3 });
    expect(parseDartToken('t19')).toMatchObject({ isValid: true, points: 57, multiplier: 3 });
  });

  it('parses bulls and numeric equivalents', () => {
    expect(parseDartToken('BULL')).toMatchObject({ isValid: true, points: 50, multiplier: 2 });
    expect(parseDartToken('50')).toMatchObject({ isValid: true, points: 50 });
    expect(parseDartToken('25')).toMatchObject({ isValid: true, points: 25 });
    expect(parseDartToken('SBULL')).toMatchObject({ isValid: true, points: 25 });
  });

  it('rejects invalid single-dart hits', () => {
    expect(parseDartToken('T25').isValid).toBe(false);
    expect(parseDartToken('D21').isValid).toBe(false);
    expect(parseDartToken('65').isValid).toBe(false);
    expect(parseDartToken('23').isValid).toBe(false); // 23 is mathematically impossible in 1 dart
    expect(parseDartToken('XYZ').isValid).toBe(false);
  });
});

describe('evaluateScoreExpression', () => {
  describe('Direct Turn Score (No =)', () => {
    it('evaluates valid plain turn scores', () => {
      const res = evaluateScoreExpression('60', 501);
      expect(res.isValid).toBe(true);
      expect(res.isComplete).toBe(true);
      expect(res.pointsScored).toBe(60);
      expect(res.scoreAfter).toBe(441);
    });

    it('evaluates 180 and checkouts', () => {
      const res180 = evaluateScoreExpression('180', 501);
      expect(res180.isValid).toBe(true);
      expect(res180.scoreAfter).toBe(321);

      const resCo = evaluateScoreExpression('40', 40);
      expect(resCo.isValid).toBe(true);
      expect(resCo.isWinningCheckout).toBe(true);
      expect(resCo.scoreAfter).toBe(0);
    });
  });

  describe('Remaining Score Mode (=)', () => {
    it('evaluates remaining score from = prefix', () => {
      // Starting from 301, remaining score is 241 -> 60 thrown
      const res = evaluateScoreExpression('=241', 301);
      expect(res.mode).toBe('toGo');
      expect(res.isValid).toBe(true);
      expect(res.pointsScored).toBe(60);
      expect(res.scoreAfter).toBe(241);
      expect(res.targetRemaining).toBe(241);
    });

    it('evaluates remaining score using mode: "toGo" without =', () => {
      const res = evaluateScoreExpression('241', 301, { mode: 'toGo' });
      expect(res.mode).toBe('toGo');
      expect(res.isValid).toBe(true);
      expect(res.pointsScored).toBe(60);
      expect(res.scoreAfter).toBe(241);
    });

    it('handles checkout (=0) and bust (=1 in double-out)', () => {
      const resCo = evaluateScoreExpression('=0', 40);
      expect(resCo.isValid).toBe(true);
      expect(resCo.isWinningCheckout).toBe(true);
      expect(resCo.pointsScored).toBe(40);
      expect(resCo.scoreAfter).toBe(0);

      const resBust = evaluateScoreExpression('=1', 40);
      expect(resBust.isBust).toBe(true);
      expect(resBust.scoreAfter).toBe(40);
    });

    it('rejects invalid remaining score formats or higher scores', () => {
      // Remaining score higher than current
      const resHigher = evaluateScoreExpression('=350', 301);
      expect(resHigher.isValid).toBe(false);

      // Remaining score requiring > 180 points
      const resImpossible = evaluateScoreExpression('=100', 501);
      expect(resImpossible.isValid).toBe(false);

      // Non-numeric after =
      const resNonNumeric = evaluateScoreExpression('=T20', 301);
      expect(resNonNumeric.isValid).toBe(false);
      expect(resNonNumeric.errorMessage).toContain('plain number');
    });
  });

  describe('Multi-Throw and Keyword Combinations (+)', () => {
    it('evaluates dart sums: 20+20+20', () => {
      const res = evaluateScoreExpression('20+20+20', 501);
      expect(res.isValid).toBe(true);
      expect(res.isComplete).toBe(true);
      expect(res.pointsScored).toBe(60);
      expect(res.scoreAfter).toBe(441);
      expect(res.segments).toHaveLength(3);
    });

    it('evaluates keywords: T20+36+D10', () => {
      // T20 (60) + 36 + D10 (20) = 116 points
      const res = evaluateScoreExpression('T20+36+D10', 301);
      expect(res.isValid).toBe(true);
      expect(res.pointsScored).toBe(116);
      expect(res.scoreAfter).toBe(185);
    });

    it('evaluates Bull and singles: BULL+25+18', () => {
      // BULL (50) + 25 + 18 = 93 points
      const res = evaluateScoreExpression('BULL+25+18', 501);
      expect(res.isValid).toBe(true);
      expect(res.pointsScored).toBe(93);
      expect(res.scoreAfter).toBe(408);
    });

    it('marks trailing plus as incomplete', () => {
      const res = evaluateScoreExpression('T20+', 501);
      expect(res.isComplete).toBe(false);
      expect(res.isValid).toBe(false);
      expect(res.pointsScored).toBe(60);
    });

    it('rejects more than 3 darts (more than 2 pluses)', () => {
      const res = evaluateScoreExpression('20+20+20+20', 501);
      expect(res.isValid).toBe(false);
      expect(res.errorMessage).toContain('Maximum 3 darts');
    });
  });
});

describe('appendScoreInput', () => {
  it('allows starting with =', () => {
    expect(appendScoreInput('', '=')).toBe('=');
    expect(appendScoreInput('=', '2')).toBe('=2');
    expect(appendScoreInput('=2', '4')).toBe('=24');
    expect(appendScoreInput('=24', '1')).toBe('=241');
    expect(appendScoreInput('=241', '0')).toBe('=2410');
    // Rejects 5th digit in remaining mode
    expect(appendScoreInput('=2410', '5')).toBe('=2410');
    // Rejects + or modifiers after =
    expect(appendScoreInput('=24', '+')).toBe('=24');
    expect(appendScoreInput('=24', 'T')).toBe('=24');
  });

  it('rejects = when input is not empty', () => {
    expect(appendScoreInput('6', '=')).toBe('6');
    expect(appendScoreInput('T20', '=')).toBe('T20');
  });

  it('handles + with max 2 pluses and no consecutive pluses', () => {
    expect(appendScoreInput('', '+')).toBe(''); // Cannot start with +
    expect(appendScoreInput('60', '+')).toBe('60+');
    expect(appendScoreInput('60+', '+')).toBe('60+'); // No consecutive +
    expect(appendScoreInput('60+40', '+')).toBe('60+40+');
    expect(appendScoreInput('60+40+20', '+')).toBe('60+40+20'); // Max 2 pluses
  });

  it('handles T, D, S prefixes and digits', () => {
    expect(appendScoreInput('', 'T')).toBe('T');
    expect(appendScoreInput('T', '2')).toBe('T2');
    expect(appendScoreInput('T2', '0')).toBe('T20');
    // Cannot exceed sector 20
    expect(appendScoreInput('T20', '1')).toBe('T20');
    // After +, can start next modifier
    expect(appendScoreInput('T20+', 'D')).toBe('T20+D');
    expect(appendScoreInput('T20+D', '1')).toBe('T20+D1');
    expect(appendScoreInput('T20+D1', '6')).toBe('T20+D16');
  });

  it('handles BULL toggling', () => {
    expect(appendScoreInput('', 'BULL')).toBe('BULL');
    expect(appendScoreInput('BULL', 'BULL')).toBe('25');
    expect(appendScoreInput('25', 'BULL')).toBe('50');
    expect(appendScoreInput('50', 'BULL')).toBe('BULL');
  });
});
