import { appendScoreInput, type ScoreInputMode } from './scorer-expression';

const MAX_TURN_SCORE = 180;

/** Appends a digit to the score being typed, ignoring input that could never be a valid 3-dart turn. */
export function appendScoreDigit(
  current: string,
  digit: string,
  options?: { mode?: ScoreInputMode }
): string {
  // If in standard plain numeric mode without plus or modifiers, preserve original lightweight logic
  if (!options?.mode && !current.startsWith('=') && !current.includes('+') && !/[TDSB]/i.test(current)) {
    if (current.length >= 3) return current;
    const next = current + digit;
    return parseInt(next, 10) > MAX_TURN_SCORE ? current : next;
  }
  return appendScoreInput(current, digit, options);
}

export { appendScoreInput };
