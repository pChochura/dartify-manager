import type { MatchSessionState } from '../session-engine';
import { reconstructCricketLegState, type CricketDart, type CricketVariant } from '../cricket-engine';
import {
  type BotProfile,
  getBotProfile,
  isBotPlayerId,
  parseBotLevelFromId,
} from './bot-profile';
import { generateX01BotVisit } from './x01-bot';
import { generateCricketBotTurn } from './cricket-bot';

export type BotTurnComputation =
  | {
      kind: 'x01';
      points: number;
      isBust: boolean;
      isCheckout: boolean;
      dartsUsed: 1 | 2 | 3;
    }
  | {
      kind: 'cricket';
      darts: [CricketDart, CricketDart, CricketDart];
    };

export function isCurrentTurnBot(
  state: MatchSessionState,
  botPlayerId?: string | null
): boolean {
  if (state.status === 'completed' || state.status === 'walkover') return false;
  if (botPlayerId && state.currentTurnPlayerId === botPlayerId) return true;
  return isBotPlayerId(state.currentTurnPlayerId);
}

export function computeBotTurnAction(
  state: MatchSessionState,
  options?: {
    customProfile?: BotProfile;
    botPlayerId?: string | null;
    botLevel?: number;
    randomFn?: () => number;
  }
): BotTurnComputation | null {
  if (!isCurrentTurnBot(state, options?.botPlayerId)) return null;

  const botPlayerId = state.currentTurnPlayerId;
  const isP1 = botPlayerId === state.player1Id;
  const botLevel = options?.botLevel ?? parseBotLevelFromId(botPlayerId);
  const botProfile = options?.customProfile || getBotProfile(botLevel);
  const randomFn = options?.randomFn ?? Math.random;

  const isCricket =
    state.gameMode?.startsWith('cricket') ||
    state.gameMode === 'cricket_cutthroat' ||
    state.gameMode === 'cricket_standard';

  if (isCricket) {
    const currentLegThrows = state.throws.filter((th) => th.legNumber === state.currentLeg);
    const chronologicalThrows = [...currentLegThrows].reverse();
    const variant: CricketVariant =
      state.gameMode === 'cricket_cutthroat' ? 'cut-throat' : 'standard';

    const legState = reconstructCricketLegState(
      chronologicalThrows,
      state.player1Id,
      variant
    );

    const darts = generateCricketBotTurn(
      legState,
      isP1 ? 1 : 2,
      botProfile,
      randomFn
    );

    return {
      kind: 'cricket',
      darts,
    };
  }

  // X01 Mode
  const remainingScore = isP1 ? state.player1Score : state.player2Score;
  const isDoubleOut = true; // standard X01 in Dartify uses Double Out

  const visit = generateX01BotVisit(remainingScore, botProfile, {
    isDoubleOut,
    randomFn,
  });

  return {
    kind: 'x01',
    points: visit.points,
    isBust: visit.isBust,
    isCheckout: visit.isCheckout,
    dartsUsed: visit.dartsUsed,
  };
}
