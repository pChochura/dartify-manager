import { describe, it, expect } from 'vitest';
import { deriveScoreFromThrows } from './score-derivation';

describe('deriveScoreFromThrows', () => {
  it('returns default initial values for empty throws list', () => {
    const res = deriveScoreFromThrows([], {
      player1Id: 'p1',
      player2Id: 'p2',
      legsToWin: 3,
      startScore: 501,
    });

    expect(res.player1Legs).toBe(0);
    expect(res.player2Legs).toBe(0);
    expect(res.currentLeg).toBe(1);
    expect(res.currentLegScoreP1).toBe(501);
    expect(res.currentLegScoreP2).toBe(501);
    expect(res.status).toBe('pending');
    expect(res.winnerId).toBeNull();
    expect(res.isComplete).toBe(false);
  });

  it('correctly calculates current leg remaining scores and in_progress status', () => {
    const throws = [
      {
        leg_number: 1,
        thrower_slot: 1,
        player_id: 'p1',
        points_scored: 100,
        score_before: 501,
        score_after: 401,
        is_bust: false,
      },
      {
        leg_number: 1,
        thrower_slot: 2,
        player_id: 'p2',
        points_scored: 140,
        score_before: 501,
        score_after: 361,
        is_bust: false,
      },
    ];

    const res = deriveScoreFromThrows(throws, {
      player1Id: 'p1',
      player2Id: 'p2',
      legsToWin: 2,
      startScore: 501,
    });

    expect(res.player1Legs).toBe(0);
    expect(res.player2Legs).toBe(0);
    expect(res.currentLeg).toBe(1);
    expect(res.currentLegScoreP1).toBe(401);
    expect(res.currentLegScoreP2).toBe(361);
    expect(res.status).toBe('in_progress');
    expect(res.winnerId).toBeNull();
    expect(res.isComplete).toBe(false);
    expect(res.player1Average).toBe(100);
    expect(res.player2Average).toBe(140);
  });

  it('detects leg completion when score_after reaches 0', () => {
    const throws = [
      // Leg 1: P1 wins
      {
        leg_number: 1,
        thrower_slot: 1,
        player_id: 'p1',
        points_scored: 140,
        score_before: 140,
        score_after: 0,
      },
      // Leg 2: In progress
      {
        leg_number: 2,
        thrower_slot: 1,
        player_id: 'p1',
        points_scored: 60,
        score_before: 501,
        score_after: 441,
      },
      {
        leg_number: 2,
        thrower_slot: 2,
        player_id: 'p2',
        points_scored: 100,
        score_before: 501,
        score_after: 401,
      },
    ];

    const res = deriveScoreFromThrows(throws, {
      player1Id: 'p1',
      player2Id: 'p2',
      legsToWin: 2,
    });

    expect(res.player1Legs).toBe(1);
    expect(res.player2Legs).toBe(0);
    expect(res.currentLeg).toBe(2);
    expect(res.currentLegScoreP1).toBe(441);
    expect(res.currentLegScoreP2).toBe(401);
    expect(res.status).toBe('in_progress');
    expect(res.winnerId).toBeNull();
    expect(res.isComplete).toBe(false);
  });

  it('marks match completed and declares winner when legsToWin is reached', () => {
    const throws = [
      // Leg 1: P2 wins
      { leg_number: 1, thrower_slot: 2, player_id: 'p2', points_scored: 80, score_before: 80, score_after: 0 },
      // Leg 2: P1 wins
      { leg_number: 2, thrower_slot: 1, player_id: 'p1', points_scored: 100, score_before: 100, score_after: 0 },
      // Leg 3: P2 wins (reaching 2 legs to win)
      { leg_number: 3, thrower_slot: 2, player_id: 'p2', points_scored: 40, score_before: 40, score_after: 0 },
    ];

    const res = deriveScoreFromThrows(throws, {
      player1Id: 'p1',
      player2Id: 'p2',
      legsToWin: 2,
    });

    expect(res.player1Legs).toBe(1);
    expect(res.player2Legs).toBe(2);
    expect(res.status).toBe('completed');
    expect(res.winnerSlot).toBe(2);
    expect(res.winnerId).toBe('p2');
    expect(res.isComplete).toBe(true);
  });
});
