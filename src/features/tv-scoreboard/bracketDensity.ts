export interface BracketDensity {
  cardPadding: string;
  nameFontSize: string;
  scoreFontSize: string;
}

/** Shrinks bracket cards as the busiest round gets more matches so everything stays on screen. */
export function getBracketDensity(maxMatchesInRound: number): BracketDensity {
  if (maxMatchesInRound <= 2) {
    return { cardPadding: 'p-2.5 sm:p-3', nameFontSize: 'text-sm sm:text-base font-black', scoreFontSize: 'text-base sm:text-lg font-black' };
  }
  if (maxMatchesInRound <= 4) {
    return { cardPadding: 'p-2 sm:p-2.5', nameFontSize: 'text-xs sm:text-sm font-black', scoreFontSize: 'text-sm font-black' };
  }
  if (maxMatchesInRound <= 8) {
    return { cardPadding: 'p-1.5 sm:p-2', nameFontSize: 'text-xs font-bold', scoreFontSize: 'text-sm font-black' };
  }
  return { cardPadding: 'p-1 sm:p-1.5', nameFontSize: 'text-[10px] sm:text-xs font-bold', scoreFontSize: 'text-[11px] sm:text-xs font-black' };
}
