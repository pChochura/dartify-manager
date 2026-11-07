import { describe, expect, it } from 'vitest';
import { createInitialCricketLegState } from '../cricket-engine';
import { getBotProfile } from './bot-profile';
import {
  selectNextCricketTarget,
  generateCricketBotTurn,
} from './cricket-bot';

describe('cricket-bot', () => {
  it('targets 20 initially when all targets are unclosed', () => {
    const state = createInitialCricketLegState('standard');
    const target = selectNextCricketTarget(state, 1);
    expect(target).toBe(20);
  });

  it('moves down to 19 after 20 is closed', () => {
    const state = createInitialCricketLegState('standard');
    state.player1Marks[20] = 3;
    state.player2Marks[20] = 3; // 20 dead
    const target = selectNextCricketTarget(state, 1);
    expect(target).toBe(19);
  });

  it('prioritizes scoring when bot has open target and is behind in points', () => {
    const state = createInitialCricketLegState('standard');
    state.player1Marks[20] = 3;
    state.player2Marks[20] = 0; // P1 can score on 20!
    state.player1Score = 0;
    state.player2Score = 40; // P2 is leading
    const target = selectNextCricketTarget(state, 1);
    expect(target).toBe(20);
  });

  it('prioritizes defense when opponent is scoring on a target', () => {
    const state = createInitialCricketLegState('standard');
    state.player1Marks[20] = 0;
    state.player2Marks[20] = 3; // Opponent can score on 20
    const target = selectNextCricketTarget(state, 1);
    expect(target).toBe(20); // Bot should defend by closing 20
  });

  it('generates 3 darts per turn', () => {
    const state = createInitialCricketLegState('standard');
    const profile = getBotProfile(4);
    const darts = generateCricketBotTurn(state, 2, profile);
    expect(darts).toHaveLength(3);
    for (const dart of darts) {
      if (dart !== 'miss') {
        expect([20, 19, 18, 17, 16, 15, 25]).toContain(dart.target);
        expect([1, 2, 3]).toContain(dart.multiplier);
      }
    }
  });
});
