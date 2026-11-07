import { describe, expect, it } from 'vitest';
import { createInitialMatchSession } from '../session-engine';
import { computeBotTurnAction, isCurrentTurnBot } from './bot-engine';

describe('bot-engine', () => {
  it('identifies when it is not a bot turn', () => {
    const session = createInitialMatchSession({
      matchId: 'adhoc_1',
      tournamentId: 'adhoc',
      stationSessionId: 'sess_1',
      player1Id: 'human_1',
      player2Id: 'human_2',
      gameMode: '501',
    });
    expect(isCurrentTurnBot(session)).toBe(false);
    expect(computeBotTurnAction(session)).toBeNull();
  });

  it('computes X01 turn when current turn is a bot', () => {
    const session = createInitialMatchSession({
      matchId: 'adhoc_1',
      tournamentId: 'adhoc',
      stationSessionId: 'sess_1',
      player1Id: 'human_1',
      player2Id: 'bot:3',
      initialTurnPlayerId: 'bot:3',
      gameMode: '501',
    });
    expect(isCurrentTurnBot(session)).toBe(true);

    const action = computeBotTurnAction(session);
    expect(action).not.toBeNull();
    expect(action?.kind).toBe('x01');
    if (action?.kind === 'x01') {
      expect(action.points).toBeGreaterThanOrEqual(0);
      expect(action.points).toBeLessThanOrEqual(180);
    }
  });

  it('computes Cricket turn when game mode is Cricket and turn is bot', () => {
    const session = createInitialMatchSession({
      matchId: 'adhoc_1',
      tournamentId: 'adhoc',
      stationSessionId: 'sess_1',
      player1Id: 'human_1',
      player2Id: 'bot:4',
      initialTurnPlayerId: 'bot:4',
      gameMode: 'cricket_standard',
    });
    expect(isCurrentTurnBot(session)).toBe(true);

    const action = computeBotTurnAction(session);
    expect(action).not.toBeNull();
    expect(action?.kind).toBe('cricket');
    if (action?.kind === 'cricket') {
      expect(action.darts).toHaveLength(3);
    }
  });

  it('supports database UUID bot player id when explicitly provided in options', () => {
    const botUuid = '11111111-2222-3333-4444-555555555555';
    const session = createInitialMatchSession({
      matchId: 'adhoc_uuid',
      tournamentId: 'adhoc_tourn',
      stationSessionId: 'sess_1',
      player1Id: 'human_uuid',
      player2Id: botUuid,
      initialTurnPlayerId: botUuid,
      gameMode: '501',
    });

    expect(isCurrentTurnBot(session, botUuid)).toBe(true);
    const action = computeBotTurnAction(session, {
      botPlayerId: botUuid,
      botLevel: 3,
    });
    expect(action).not.toBeNull();
    expect(action?.kind).toBe('x01');
  });
});
