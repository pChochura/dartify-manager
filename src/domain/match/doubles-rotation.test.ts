import { describe, expect, it } from 'vitest';
import {
  generateDefaultTeamName,
  getDoublesActiveTurn,
  getDoublesPreviousTurn,
  getLegStartingTeamId,
  resolveTeamDisplayName,
} from './doubles-rotation';

describe('doubles-rotation', () => {
  const pair1 = { player1Name: 'Alice', player2Name: 'Alan' };
  const pair2 = { player1Name: 'Bob', player2Name: 'Betty' };

  describe('getLegStartingTeamId', () => {
    it('alternates starting teams across odd and even legs', () => {
      expect(getLegStartingTeamId('team-1', 'team-2', 'team-1', 1)).toBe('team-1');
      expect(getLegStartingTeamId('team-1', 'team-2', 'team-1', 2)).toBe('team-2');
      expect(getLegStartingTeamId('team-1', 'team-2', 'team-1', 3)).toBe('team-1');
      expect(getLegStartingTeamId('team-1', 'team-2', 'team-1', 4)).toBe('team-2');
    });

    it('honors custom starter team if team-2 started the match', () => {
      expect(getLegStartingTeamId('team-1', 'team-2', 'team-2', 1)).toBe('team-2');
      expect(getLegStartingTeamId('team-1', 'team-2', 'team-2', 2)).toBe('team-1');
    });
  });

  describe('WDF / DRA Standard (leg_reset)', () => {
    it('progresses through A1 -> B1 -> A2 -> B2 in Leg 1', () => {
      const baseInput = {
        team1Id: 't1',
        team2Id: 't2',
        starterTeamId: 't1',
        legNumber: 1,
        pair1,
        pair2,
        rotationMode: 'leg_reset' as const,
      };

      // Turn 0: Team 1, Slot 1 (Alice)
      const turn0 = getDoublesActiveTurn({ ...baseInput, throwsInCurrentLeg: 0 });
      expect(turn0.activeTeamId).toBe('t1');
      expect(turn0.activeSlot).toBe(1);
      expect(turn0.activePlayerName).toBe('Alice');
      expect(turn0.nextTeamId).toBe('t2');
      expect(turn0.nextSlot).toBe(1);
      expect(turn0.nextPlayerName).toBe('Bob');
      expect(turn0.roundNumber).toBe(1);

      // Turn 1: Team 2, Slot 1 (Bob)
      const turn1 = getDoublesActiveTurn({ ...baseInput, throwsInCurrentLeg: 1 });
      expect(turn1.activeTeamId).toBe('t2');
      expect(turn1.activeSlot).toBe(1);
      expect(turn1.activePlayerName).toBe('Bob');
      expect(turn1.nextTeamId).toBe('t1');
      expect(turn1.nextSlot).toBe(2);
      expect(turn1.nextPlayerName).toBe('Alan');

      // Turn 2: Team 1, Slot 2 (Alan)
      const turn2 = getDoublesActiveTurn({ ...baseInput, throwsInCurrentLeg: 2 });
      expect(turn2.activeTeamId).toBe('t1');
      expect(turn2.activeSlot).toBe(2);
      expect(turn2.activePlayerName).toBe('Alan');
      expect(turn2.nextTeamId).toBe('t2');
      expect(turn2.nextSlot).toBe(2);
      expect(turn2.nextPlayerName).toBe('Betty');

      // Turn 3: Team 2, Slot 2 (Betty)
      const turn3 = getDoublesActiveTurn({ ...baseInput, throwsInCurrentLeg: 3 });
      expect(turn3.activeTeamId).toBe('t2');
      expect(turn3.activeSlot).toBe(2);
      expect(turn3.activePlayerName).toBe('Betty');
      expect(turn3.nextTeamId).toBe('t1');
      expect(turn3.nextSlot).toBe(1);
      expect(turn3.nextPlayerName).toBe('Alice');

      // Turn 4: Repeats Team 1, Slot 1 (Alice)
      const turn4 = getDoublesActiveTurn({ ...baseInput, throwsInCurrentLeg: 4 });
      expect(turn4.activeTeamId).toBe('t1');
      expect(turn4.activeSlot).toBe(1);
      expect(turn4.activePlayerName).toBe('Alice');
      expect(turn4.roundNumber).toBe(3);
    });

    it('resets throwing order to Slot 1 in Leg 2 when Team 2 starts', () => {
      const baseInput = {
        team1Id: 't1',
        team2Id: 't2',
        starterTeamId: 't1',
        legNumber: 2, // Leg 2: Team 2 starts
        pair1,
        pair2,
        rotationMode: 'leg_reset' as const,
      };

      // Turn 0 of Leg 2: Team 2, Slot 1 (Bob) starts
      const turn0 = getDoublesActiveTurn({ ...baseInput, throwsInCurrentLeg: 0 });
      expect(turn0.activeTeamId).toBe('t2');
      expect(turn0.activeSlot).toBe(1);
      expect(turn0.activePlayerName).toBe('Bob');

      // Turn 1 of Leg 2: Team 1, Slot 1 (Alice)
      const turn1 = getDoublesActiveTurn({ ...baseInput, throwsInCurrentLeg: 1 });
      expect(turn1.activeTeamId).toBe('t1');
      expect(turn1.activeSlot).toBe(1);
      expect(turn1.activePlayerName).toBe('Alice');

      // Turn 2 of Leg 2: Team 2, Slot 2 (Betty)
      const turn2 = getDoublesActiveTurn({ ...baseInput, throwsInCurrentLeg: 2 });
      expect(turn2.activeTeamId).toBe('t2');
      expect(turn2.activeSlot).toBe(2);
      expect(turn2.activePlayerName).toBe('Betty');
    });
  });

  describe('Continuous Rotation mode', () => {
    it('continues rotation seamlessly across legs based on cumulative match throws', () => {
      const input = {
        team1Id: 't1',
        team2Id: 't2',
        starterTeamId: 't1',
        legNumber: 2,
        throwsInCurrentLeg: 0,
        cumulativeMatchThrows: 5, // Leg 1 ended on 5 throws
        pair1,
        pair2,
        rotationMode: 'continuous' as const,
      };

      const turn = getDoublesActiveTurn(input);
      expect(turn.activeTeamId).toBe('t2');
      // Cumulative visit count for team 2 after 5 throws is Math.floor(5/2) = 2 -> 2 % 2 === 0 -> Slot 1
      expect(turn.activeSlot).toBe(1);
    });
  });

  describe('Undo calculation', () => {
    it('correctly reverts active turn to previous thrower', () => {
      const input = {
        team1Id: 't1',
        team2Id: 't2',
        starterTeamId: 't1',
        legNumber: 1,
        throwsInCurrentLeg: 3, // Currently on Turn 3 (Betty)
        pair1,
        pair2,
      };

      const prev = getDoublesPreviousTurn(input);
      expect(prev.activeTeamId).toBe('t1');
      expect(prev.activeSlot).toBe(2);
      expect(prev.activePlayerName).toBe('Alan');
    });
  });

  describe('Team Naming & Display Name Resolution', () => {
    it('generates default team name if custom name is absent', () => {
      expect(generateDefaultTeamName('John', 'Jane')).toBe('John / Jane');
      expect(resolveTeamDisplayName(null, 'John', 'Jane')).toBe('John / Jane');
      expect(resolveTeamDisplayName('', 'John', 'Jane')).toBe('John / Jane');
    });

    it('uses custom team name when present', () => {
      expect(resolveTeamDisplayName('The Bullseyes', 'John', 'Jane')).toBe('The Bullseyes');
    });

    it('handles unpaired solo players cleanly', () => {
      expect(resolveTeamDisplayName(null, 'John', null, true)).toBe('John');
      expect(resolveTeamDisplayName(null, null, null, true)).toBe('Free Agent');
    });
  });
});
