import { describe, expect, it } from 'vitest';
import {
  BOT_DIFFICULTY_LEVELS,
  getBotProfile,
  isBotPlayerId,
  createBotPlayerId,
  parseBotLevelFromId,
} from './bot-profile';

describe('bot-profile', () => {
  it('exposes 7 difficulty tiers with ascending target averages', () => {
    expect(BOT_DIFFICULTY_LEVELS).toHaveLength(7);
    for (let i = 1; i < BOT_DIFFICULTY_LEVELS.length; i++) {
      expect(BOT_DIFFICULTY_LEVELS[i].targetAverage).toBeGreaterThan(
        BOT_DIFFICULTY_LEVELS[i - 1].targetAverage
      );
      expect(BOT_DIFFICULTY_LEVELS[i].cricketMpr).toBeGreaterThan(
        BOT_DIFFICULTY_LEVELS[i - 1].cricketMpr
      );
      expect(BOT_DIFFICULTY_LEVELS[i].doubleRate).toBeGreaterThan(
        BOT_DIFFICULTY_LEVELS[i - 1].doubleRate
      );
    }
  });

  it('clamps invalid bot levels gracefully', () => {
    expect(getBotProfile(0).level).toBe(1);
    expect(getBotProfile(99).level).toBe(7);
    expect(getBotProfile(4).level).toBe(4);
  });

  it('correctly identifies bot player IDs', () => {
    expect(isBotPlayerId('bot:3')).toBe(true);
    expect(isBotPlayerId('dartbot')).toBe(true);
    expect(isBotPlayerId('player-123')).toBe(false);
    expect(isBotPlayerId(null)).toBe(false);
  });

  it('creates and parses bot player ID', () => {
    const id = createBotPlayerId(5);
    expect(id).toBe('bot:5');
    expect(parseBotLevelFromId(id)).toBe(5);
    expect(parseBotLevelFromId('invalid')).toBe(3);
  });
});
