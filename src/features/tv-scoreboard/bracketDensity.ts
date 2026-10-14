export interface BracketDensity {
  cardPadding: string;
  nameFontSize: string;
  scoreFontSize: string;
}

/** Shrinks bracket cards as the busiest round gets more matches so everything stays on screen. */
export function getBracketDensity(maxMatchesInRound: number): BracketDensity {
  if (maxMatchesInRound <= 2) {
    return { cardPadding: 'py-2 sm:py-2.5', nameFontSize: 'text-sm sm:text-base font-black', scoreFontSize: 'text-base sm:text-lg font-black' };
  }
  if (maxMatchesInRound <= 4) {
    return { cardPadding: 'py-1.5 sm:py-2', nameFontSize: 'text-xs sm:text-sm font-black', scoreFontSize: 'text-sm font-black' };
  }
  if (maxMatchesInRound <= 8) {
    return { cardPadding: 'py-1 sm:py-1.5', nameFontSize: 'text-xs font-bold', scoreFontSize: 'text-sm font-black' };
  }
  return { cardPadding: 'py-0.5 sm:py-1', nameFontSize: 'text-[10px] sm:text-xs font-bold', scoreFontSize: 'text-[11px] sm:text-xs font-black' };
}

