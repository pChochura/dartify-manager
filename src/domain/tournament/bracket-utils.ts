export interface BracketDimensions {
  playerCount: number;
  bracketSize: number;
  totalRounds: number;
  byes: number;
  competingInR1: number;
  matchesInR1: number;
}

export function getStartingScore(gameMode: string): number {
  switch (gameMode) {
    case '301':
      return 301;
    case '701':
      return 701;
    case 'cricket':
      return 0;
    case '501':
    default:
      return 501;
  }
}

export function calculateBracketDimensions(playerCount: number): BracketDimensions {
  if (playerCount < 2) {
    throw new Error('At least 2 players are required to calculate a tournament bracket.');
  }

  const bracketSize = Math.pow(2, Math.ceil(Math.log2(playerCount)));
  const totalRounds = Math.log2(bracketSize);
  const byes = bracketSize - playerCount;
  const competingInR1 = playerCount - byes;
  const matchesInR1 = bracketSize / 2;

  return {
    playerCount,
    bracketSize,
    totalRounds,
    byes,
    competingInR1,
    matchesInR1,
  };
}

export function getBracketSeedOrder(size: number): number[] {
  if (size <= 1) return [1];
  const rounds = Math.log2(size) - 1;
  let seeds = [1, 2];

  for (let i = 0; i < rounds; i++) {
    const next: number[] = [];
    const sum = seeds.length * 2 + 1;
    for (const seed of seeds) {
      next.push(seed);
      next.push(sum - seed);
    }
    seeds = next;
  }

  return seeds;
}
