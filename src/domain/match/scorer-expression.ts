import { validateDartThrow, type ScoreValidationResult } from '@/domain/tournament/checkouts';

export type ScoreInputMode = 'scored' | 'toGo';

export interface ParsedDartSegment {
  raw: string;
  points: number;
  isValid: boolean;
  multiplier?: 1 | 2 | 3;
  error?: string;
}

export interface ParsedScoreExpression {
  rawInput: string;
  mode: ScoreInputMode;
  isValid: boolean;
  isComplete: boolean;
  pointsScored: number | null;
  scoreAfter: number | null;
  isBust: boolean;
  isWinningCheckout: boolean;
  errorMessage?: string;
  segments?: ParsedDartSegment[];
  targetRemaining?: number;
}

const VALID_SINGLE_DART_NUMBERS = new Set<number>([
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  // Doubles
  22, 24, 26, 28, 30, 32, 34, 36, 38, 40,
  // Triples
  21, 27, 33, 39, 42, 45, 48, 51, 54, 57, 60,
  // Bull
  25, 50,
]);

/**
 * Parses a single dart token (e.g., "T20", "D16", "S5", "BULL", "25", "50", "60").
 */
export function parseDartToken(token: string): ParsedDartSegment {
  const trimmed = token.trim().toUpperCase();

  if (!trimmed) {
    return { raw: token, points: 0, isValid: false, error: 'Empty throw' };
  }

  // Bull variations
  if (trimmed === 'BULL' || trimmed === 'DBULL' || trimmed === '50') {
    return { raw: token, points: 50, isValid: true, multiplier: 2 };
  }
  if (trimmed === 'SBULL' || trimmed === 'OBULL' || trimmed === '25') {
    return { raw: token, points: 25, isValid: true, multiplier: 1 };
  }
  if (trimmed === 'MISS' || trimmed === '0') {
    return { raw: token, points: 0, isValid: true, multiplier: 1 };
  }

  // Triple / Double / Single prefixes
  const prefixMatch = trimmed.match(/^([TDS])([0-9]{1,2})$/);
  if (prefixMatch) {
    const prefix = prefixMatch[1];
    const num = parseInt(prefixMatch[2], 10);

    if (num < 1 || num > 20) {
      return { raw: token, points: 0, isValid: false, error: `Invalid sector ${num}` };
    }

    if (prefix === 'T') {
      return { raw: token, points: num * 3, isValid: true, multiplier: 3 };
    }
    if (prefix === 'D') {
      return { raw: token, points: num * 2, isValid: true, multiplier: 2 };
    }
    return { raw: token, points: num, isValid: true, multiplier: 1 };
  }

  // Pure numeric value
  const num = parseInt(trimmed, 10);
  if (!isNaN(num) && /^[0-9]+$/.test(trimmed)) {
    if (num < 0 || num > 60 || !VALID_SINGLE_DART_NUMBERS.has(num)) {
      return {
        raw: token,
        points: num,
        isValid: false,
        error: `${num} is not a valid single dart hit`,
      };
    }
    return { raw: token, points: num, isValid: true, multiplier: 1 };
  }

  return { raw: token, points: 0, isValid: false, error: `Unknown dart: ${token}` };
}

/**
 * Evaluates an input score expression against the player's active score.
 * Handles both "points scored" (thrown) and "to go" (remaining) modes.
 */
export function evaluateScoreExpression(
  input: string,
  currentScore: number,
  options?: { mode?: ScoreInputMode }
): ParsedScoreExpression {
  const trimmed = input.trim();

  if (!trimmed) {
    return {
      rawInput: input,
      mode: options?.mode ?? 'scored',
      isValid: false,
      isComplete: false,
      pointsScored: null,
      scoreAfter: currentScore,
      isBust: false,
      isWinningCheckout: false,
    };
  }

  const isRemainingMode = options?.mode === 'toGo' || trimmed.startsWith('=');
  const cleanInput = trimmed.startsWith('=') ? trimmed.slice(1).trim() : trimmed;

  // -------------------------------------------------------------
  // 1. REMAINING SCORE MODE ("To Go")
  // -------------------------------------------------------------
  if (isRemainingMode) {
    // Must be plain digits only
    if (!/^[0-9]+$/.test(cleanInput)) {
      return {
        rawInput: input,
        mode: 'toGo',
        isValid: false,
        isComplete: false,
        pointsScored: null,
        scoreAfter: currentScore,
        isBust: false,
        isWinningCheckout: false,
        errorMessage: 'Remaining score must be a plain number',
      };
    }

    const targetRemaining = parseInt(cleanInput, 10);

    if (targetRemaining > currentScore) {
      return {
        rawInput: input,
        mode: 'toGo',
        isValid: false,
        isComplete: true,
        pointsScored: null,
        scoreAfter: currentScore,
        isBust: false,
        isWinningCheckout: false,
        targetRemaining,
        errorMessage: `Remaining score cannot be greater than ${currentScore}`,
      };
    }

    const pointsScored = currentScore - targetRemaining;

    // Validate using standard darts rules (max 180, bogey scores, double out)
    const validation: ScoreValidationResult = validateDartThrow(currentScore, pointsScored);

    return {
      rawInput: input,
      mode: 'toGo',
      isValid: validation.isValid,
      isComplete: true,
      pointsScored,
      scoreAfter: validation.scoreAfter,
      isBust: validation.isBust,
      isWinningCheckout: validation.isWinningCheckout,
      targetRemaining,
      errorMessage: validation.isValid ? undefined : validation.reason,
    };
  }

  // -------------------------------------------------------------
  // 2. THROWN POINTS MODE ("Scored")
  // -------------------------------------------------------------
  const containsPlus = cleanInput.includes('+');
  const containsKeywords = /[tdsb]/i.test(cleanInput);

  // Simple plain numeric turn score (no plus, no keywords)
  if (!containsPlus && !containsKeywords) {
    if (!/^[0-9]+$/.test(cleanInput)) {
      return {
        rawInput: input,
        mode: 'scored',
        isValid: false,
        isComplete: false,
        pointsScored: null,
        scoreAfter: currentScore,
        isBust: false,
        isWinningCheckout: false,
      };
    }

    const points = parseInt(cleanInput, 10);
    const validation = validateDartThrow(currentScore, points);

    return {
      rawInput: input,
      mode: 'scored',
      isValid: validation.isValid,
      isComplete: true,
      pointsScored: points,
      scoreAfter: validation.scoreAfter,
      isBust: validation.isBust,
      isWinningCheckout: validation.isWinningCheckout,
      errorMessage: validation.isValid ? undefined : validation.reason,
    };
  }

  // Multi-throw or keyword expression (e.g. T20+D16+1, 20+20+20)
  const segmentsRaw = cleanInput.split('+');
  const isTrailingPlus = cleanInput.endsWith('+');

  if (segmentsRaw.length > 3) {
    return {
      rawInput: input,
      mode: 'scored',
      isValid: false,
      isComplete: false,
      pointsScored: null,
      scoreAfter: currentScore,
      isBust: false,
      isWinningCheckout: false,
      errorMessage: 'Maximum 3 darts allowed per turn',
    };
  }

  const parsedSegments: ParsedDartSegment[] = [];
  let totalPoints = 0;
  let allValid = true;

  for (let i = 0; i < segmentsRaw.length; i++) {
    const rawSeg = segmentsRaw[i];
    // If trailing segment after '+' is empty, user is still typing
    if (rawSeg === '' && i === segmentsRaw.length - 1 && isTrailingPlus) {
      continue;
    }

    const seg = parseDartToken(rawSeg);
    parsedSegments.push(seg);

    if (!seg.isValid) {
      allValid = false;
    } else {
      totalPoints += seg.points;
    }
  }

  const isComplete = !isTrailingPlus && parsedSegments.length > 0 && allValid;
  const validation = allValid ? validateDartThrow(currentScore, totalPoints) : null;

  return {
    rawInput: input,
    mode: 'scored',
    isValid: isComplete && Boolean(validation?.isValid),
    isComplete,
    pointsScored: totalPoints,
    scoreAfter: validation ? validation.scoreAfter : currentScore,
    isBust: validation?.isBust ?? false,
    isWinningCheckout: validation?.isWinningCheckout ?? false,
    errorMessage: !allValid
      ? parsedSegments.find((s) => !s.isValid)?.error ?? 'Invalid dart'
      : validation && !validation.isValid
      ? validation.reason
      : undefined,
    segments: parsedSegments,
  };
}

/**
 * Appends a key (digit, operator, modifier) to the current input string,
 * enforcing valid dart expression syntax rules.
 */
export function appendScoreInput(
  current: string,
  key: string,
  options?: { mode?: ScoreInputMode }
): string {
  const upperKey = key.toUpperCase();
  const isRemainingMode = options?.mode === 'toGo' || current.startsWith('=');

  // 1. Equals sign (=)
  if (upperKey === '=') {
    // Only allowed at the very start when empty
    return current === '' ? '=' : current;
  }

  // 2. Remaining Mode: Only digits allowed, max 4 digits (supports up to 1001)
  if (isRemainingMode) {
    if (/^[0-9]$/.test(upperKey)) {
      const digitsOnly = current.startsWith('=') ? current.slice(1) : current;
      if (digitsOnly.length >= 4) return current;
      return current + upperKey;
    }
    // Any other key (+, T, D, BULL) is rejected in remaining mode
    return current;
  }

  // 3. Plus sign (+)
  if (upperKey === '+') {
    // Cannot start with +, cannot follow +, and max 2 pluses allowed (3 darts)
    if (current === '' || current.endsWith('+')) return current;
    const plusCount = (current.match(/\+/g) || []).length;
    if (plusCount >= 2) return current;
    return current + '+';
  }

  // 4. Modifiers (T, D, S)
  if (upperKey === 'T' || upperKey === 'D' || upperKey === 'S') {
    // Only allowed at the start of a dart segment (either start of input or right after +)
    if (current === '' || current.endsWith('+')) {
      return current + upperKey;
    }
    return current;
  }

  // 5. BULL token
  if (upperKey === 'BULL') {
    if (current === '' || current.endsWith('+')) {
      return current + 'BULL';
    }
    // If current segment is already BULL, toggle to 25 / 50
    if (current.endsWith('BULL')) {
      return current.slice(0, -4) + '25';
    }
    if (current.endsWith('25')) {
      return current.slice(0, -2) + '50';
    }
    if (current.endsWith('50')) {
      return current.slice(0, -2) + 'BULL';
    }
    return current;
  }

  // 6. Numeric digits (0-9)
  if (/^[0-9]$/.test(upperKey)) {
    // If not using plus: plain turn score (0-180, up to 3 chars)
    if (!current.includes('+') && !/[TDSB]/i.test(current)) {
      if (current.length >= 3) return current;
      const next = current + upperKey;
      return parseInt(next, 10) > 180 ? current : next;
    }

    // Inside a segment with modifiers or pluses:
    const segments = current.split('+');
    const activeSeg = segments[segments.length - 1];

    // If active segment starts with T/D/S (e.g. 'T', 'D', 'S')
    const prefixMatch = activeSeg.match(/^([TDS])([0-9]*)$/);
    if (prefixMatch) {
      const currentNumStr = prefixMatch[2];
      const nextNumStr = currentNumStr + upperKey;
      const nextNum = parseInt(nextNumStr, 10);
      if (nextNum > 20) return current; // Max sector 20
      return current + upperKey;
    }

    // If active segment is already BULL or word: ignore digits
    if (/^[A-Z]+$/.test(activeSeg)) {
      return current;
    }

    // If active segment is a plain number in a multi-dart expression
    const nextSegNum = parseInt(activeSeg + upperKey, 10);
    if (nextSegNum > 60) return current; // Max single dart is 60 (T20)

    return current + upperKey;
  }

  return current;
}
