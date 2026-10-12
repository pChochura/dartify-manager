export interface BracketMetrics {
  bracketSize: number;
  byes: number;
  firstRoundMatches: number;
}

/** Size of the smallest power-of-two bracket that fits the players, with resulting byes. */
export function computeBracketMetrics(playerCount: number): BracketMetrics {
  const bracketSize = Math.max(2, Math.pow(2, Math.ceil(Math.log2(Math.max(2, playerCount)))));
  const byes = Math.max(0, bracketSize - playerCount);
  const firstRoundMatches = Math.max(0, (playerCount - byes) / 2);
  return { bracketSize, byes, firstRoundMatches };
}
