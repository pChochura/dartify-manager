import {
  CRICKET_TARGETS,
  type CricketDart,
  type CricketLegState,
  type CricketTarget,
  type CricketMultiplier,
  processCricketTurn,
} from '../cricket-engine';
import type { BotProfile } from './bot-profile';

export function selectNextCricketTarget(
  legState: CricketLegState,
  botPlayerNumber: 1 | 2
): CricketTarget {
  const isP1 = botPlayerNumber === 1;
  const botMarks = isP1 ? legState.player1Marks : legState.player2Marks;
  const oppMarks = isP1 ? legState.player2Marks : legState.player1Marks;
  const botScore = isP1 ? legState.player1Score : legState.player2Score;
  const oppScore = isP1 ? legState.player2Score : legState.player1Score;
  const isCutThroat = legState.variant === 'cut-throat';

  // Helper: is target open for scoring?
  // In standard: bot has 3 marks and opp < 3
  const botCanScoreOn = (t: CricketTarget) => botMarks[t] >= 3 && oppMarks[t] < 3;
  // Opponent can score points on bot
  const oppCanScoreOn = (t: CricketTarget) => oppMarks[t] >= 3 && botMarks[t] < 3;

  // 1. In standard cricket: if bot is behind in score, prioritize scoring points or stopping opponent
  if (!isCutThroat) {
    // If bot has open number with high value and needs points, score!
    if (botScore < oppScore) {
      for (const t of CRICKET_TARGETS) {
        if (botCanScoreOn(t)) {
          return t;
        }
      }
    }

    // Defensive priority: close opponent's scoring target if opponent has opened it
    for (const t of CRICKET_TARGETS) {
      if (oppCanScoreOn(t)) {
        return t;
      }
    }
  } else {
    // Cut-throat: lower score wins!
    // If bot has higher score, prioritize giving points to opponent
    if (botScore > oppScore) {
      for (const t of CRICKET_TARGETS) {
        if (botCanScoreOn(t)) {
          return t;
        }
      }
    }

    // Defensive: close target opponent can give points on
    for (const t of CRICKET_TARGETS) {
      if (oppCanScoreOn(t)) {
        return t;
      }
    }
  }

  // 2. Normal progression: close highest unclosed target (20 down to 15, then 25)
  for (const t of CRICKET_TARGETS) {
    if (botMarks[t] < 3) {
      return t;
    }
  }

  // 3. All bot targets closed: if still needing score / points, hit any open scoring target
  for (const t of CRICKET_TARGETS) {
    if (oppMarks[t] < 3) {
      return t;
    }
  }

  return 20;
}

export function simulateSingleCricketDart(
  target: CricketTarget,
  botProfile: BotProfile,
  randomFn = Math.random
): CricketDart {
  const mpr = botProfile.cricketMpr;

  // Calibrate hit probability based on MPR:
  // e.g. MPR 1.2 -> 45% hit rate; MPR 3.0 -> 80% hit rate; MPR 4.4 -> 95% hit rate
  const isBull = target === 25;
  const baseHitRate = isBull
    ? Math.min(0.85, 0.15 + (mpr - 1.0) * 0.18)
    : Math.min(0.96, 0.40 + (mpr - 1.0) * 0.16);

  if (randomFn() > baseHitRate) {
    return 'miss';
  }

  if (isBull) {
    // Bullseye: Single Bull (25, multiplier 1) or Double Bull (50, multiplier 2)
    const doubleBullRate = Math.min(0.5, 0.08 + (mpr - 1.5) * 0.12);
    const multiplier: CricketMultiplier = randomFn() < doubleBullRate ? 2 : 1;
    return { target: 25, multiplier };
  }

  // Standard numbers 15-20: single, double, triple
  const tripleRate = Math.max(0.02, Math.min(0.48, (mpr - 1.8) * 0.18));
  const doubleRate = Math.max(0.05, Math.min(0.20, 0.08 + (mpr - 1.5) * 0.04));

  const roll = randomFn();
  if (roll < tripleRate) {
    return { target, multiplier: 3 };
  }
  if (roll < tripleRate + doubleRate) {
    return { target, multiplier: 2 };
  }
  return { target, multiplier: 1 };
}

export function generateCricketBotTurn(
  legState: CricketLegState,
  botPlayerNumber: 1 | 2,
  botProfile: BotProfile,
  randomFn = Math.random
): [CricketDart, CricketDart, CricketDart] {
  let simulatedState = { ...legState };
  const darts: CricketDart[] = [];

  for (let i = 0; i < 3; i++) {
    const target = selectNextCricketTarget(simulatedState, botPlayerNumber);
    const dart = simulateSingleCricketDart(target, botProfile, randomFn);
    darts.push(dart);

    // Apply dart to simulated state so subsequent darts in the same turn react to closed targets
    const turnResult = processCricketTurn(simulatedState, botPlayerNumber, [dart]);
    simulatedState = turnResult.updatedState;
    if (turnResult.isLegWon) {
      break;
    }
  }

  while (darts.length < 3) {
    darts.push('miss');
  }

  return [darts[0], darts[1], darts[2]];
}
