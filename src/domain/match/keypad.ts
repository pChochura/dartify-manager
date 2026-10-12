const MAX_TURN_SCORE = 180;

/** Appends a digit to the score being typed, ignoring input that could never be a valid 3-dart turn. */
export function appendScoreDigit(current: string, digit: string): string {
  if (current.length >= 3) return current;
  const next = current + digit;
  return parseInt(next, 10) > MAX_TURN_SCORE ? current : next;
}
