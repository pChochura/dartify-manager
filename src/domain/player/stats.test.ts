import { describe, expect, it } from 'vitest';
import {
  calculateTurnStats,
  calculatePlayerCareerStats,
  determineTournamentPlacement,
  sanitizePublicProfile,
  sanitizePublicTournamentSummary,
  type PlayerMatchRecord,
  type PlayerTournamentSummary,
} from './stats';

describe('Player Domain Stats', () => {
  describe('calculateTurnStats', () => {
    it('handles empty throws cleanly', () => {
      const stats = calculateTurnStats([]);
      expect(stats.threeDartAvg).toBe(0);
      expect(stats.highestCheckout).toBe(0);
      expect(stats.count180).toBe(0);
    });

    it('calculates average, milestones and checkout', () => {
      const throws = [
        { pointsScored: 180, isBust: false, scoreBefore: 501, scoreAfter: 321 },
        { pointsScored: 140, isBust: false, scoreBefore: 321, scoreAfter: 181 },
        { pointsScored: 100, isBust: false, scoreBefore: 181, scoreAfter: 81 },
        { pointsScored: 81, isBust: false, scoreBefore: 81, scoreAfter: 0 },
      ];

      const stats = calculateTurnStats(throws);
      expect(stats.count180).toBe(1);
      expect(stats.count140Plus).toBe(1);
      expect(stats.count100Plus).toBe(1);
      expect(stats.highestCheckout).toBe(81);
      // (180 + 140 + 100 + 81) / 4 = 501 / 4 = 125.25 -> 125.3
      expect(stats.threeDartAvg).toBe(125.3);
    });

    it('does not count bust as checkout even if score is zero', () => {
      const throws = [
        { pointsScored: 50, isBust: true, scoreBefore: 50, scoreAfter: 0 },
      ];
      const stats = calculateTurnStats(throws);
      expect(stats.highestCheckout).toBe(0);
    });
  });

  describe('calculatePlayerCareerStats', () => {
    it('aggregates career metrics correctly', () => {
      const tournaments: PlayerTournamentSummary[] = [
        {
          tournamentId: 't1',
          tournamentName: 'Summer Open',
          tournamentSlug: 'summer-open',
          tournamentStatus: 'completed',
          isPrivate: false,
          gameMode: '501',
          joinedAt: '2026-06-01',
          checkInStatus: 'confirmed',
          feePaid: true,
          placementKey: 'winner',
          matchesPlayed: 3,
          matchesWon: 3,
          legsWon: 9,
          legsLost: 2,
        },
        {
          tournamentId: 't2',
          tournamentName: 'Autumn Masters',
          tournamentSlug: 'autumn-masters',
          tournamentStatus: 'completed',
          isPrivate: false,
          gameMode: '501',
          joinedAt: '2026-09-01',
          checkInStatus: 'confirmed',
          feePaid: true,
          placementKey: 'runner_up',
          matchesPlayed: 4,
          matchesWon: 3,
          legsWon: 10,
          legsLost: 5,
        },
      ];

      const matches: PlayerMatchRecord[] = [
        {
          id: 'm1',
          tournamentId: 't1',
          tournamentName: 'Summer Open',
          tournamentStatus: 'completed',
          createdAt: '2026-06-01',
          isWinner: true,
          playerScore: 3,
          opponentScore: 0,
          opponentName: 'Jan',
          throwsCount: 15,
          threeDartAvg: 65.0,
          highestCheckout: 76,
          count100Plus: 3,
          count140Plus: 1,
          count180: 0,
        },
        {
          id: 'm2',
          tournamentId: 't2',
          tournamentName: 'Autumn Masters',
          tournamentStatus: 'completed',
          createdAt: '2026-09-01',
          isWinner: false,
          playerScore: 1,
          opponentScore: 3,
          opponentName: 'Piotr',
          throwsCount: 20,
          threeDartAvg: 55.0,
          highestCheckout: 40,
          count100Plus: 2,
          count140Plus: 0,
          count180: 1,
        },
      ];

      const career = calculatePlayerCareerStats(tournaments, matches);
      expect(career.totalTournaments).toBe(2);
      expect(career.tournamentsWon).toBe(1);
      expect(career.podiumsCount).toBe(2);
      expect(career.totalMatches).toBe(2);
      expect(career.matchesWon).toBe(1);
      expect(career.matchesLost).toBe(1);
      expect(career.matchWinRate).toBe(50.0);
      expect(career.totalLegsWon).toBe(4);
      expect(career.totalLegsLost).toBe(3);
      expect(career.total180s).toBe(1);
      expect(career.highestCheckout).toBe(76);
      // Weighted avg: (65 * 15 + 55 * 20) / (15 + 20) = (975 + 1100) / 35 = 2075 / 35 = 59.28 -> 59.3
      expect(career.overallThreeDartAvg).toBe(59.3);
    });
  });

  describe('determineTournamentPlacement', () => {
    it('returns participant when tournament is not completed', () => {
      const placement = determineTournamentPlacement(
        'in_progress',
        [{ id: 'm1', roundNumber: 1, winnerId: 'p1', player1Id: 'p1', player2Id: 'p2' }],
        'p1'
      );
      expect(placement).toBe('participant');
    });

    it('identifies tournament winner', () => {
      const placement = determineTournamentPlacement(
        'completed',
        [
          { id: 'm1', roundNumber: 1, winnerId: 'p1', player1Id: 'p1', player2Id: 'p2', nextMatchId: 'm3' },
          { id: 'm2', roundNumber: 1, winnerId: 'p3', player1Id: 'p3', player2Id: 'p4', nextMatchId: 'm3' },
          { id: 'm3', roundNumber: 2, winnerId: 'p1', player1Id: 'p1', player2Id: 'p3', nextMatchId: null },
        ],
        'p1'
      );
      expect(placement).toBe('winner');
    });

    it('identifies runner-up', () => {
      const placement = determineTournamentPlacement(
        'completed',
        [
          { id: 'm1', roundNumber: 1, winnerId: 'p1', player1Id: 'p1', player2Id: 'p2', nextMatchId: 'm3' },
          { id: 'm2', roundNumber: 1, winnerId: 'p3', player1Id: 'p3', player2Id: 'p4', nextMatchId: 'm3' },
          { id: 'm3', roundNumber: 2, winnerId: 'p1', player1Id: 'p1', player2Id: 'p3', nextMatchId: null },
        ],
        'p3'
      );
      expect(placement).toBe('runner_up');
    });

    it('identifies semifinalist', () => {
      const placement = determineTournamentPlacement(
        'completed',
        [
          { id: 'm1', roundNumber: 1, winnerId: 'p1', player1Id: 'p1', player2Id: 'p2', nextMatchId: 'm3' },
          { id: 'm2', roundNumber: 1, winnerId: 'p3', player1Id: 'p3', player2Id: 'p4', nextMatchId: 'm3' },
          { id: 'm3', roundNumber: 2, winnerId: 'p1', player1Id: 'p1', player2Id: 'p3', nextMatchId: null },
        ],
        'p2'
      );
      expect(placement).toBe('semifinals');
    });
  });

  describe('sanitizePublicProfile & sanitizePublicTournamentSummary', () => {
    it('strips private email and phone from profile', () => {
      const sanitized = sanitizePublicProfile({
        id: 'u-123',
        email: 'secret@example.com',
        fullName: 'Jane Doe',
        nickname: 'JDart',
        avatarUrl: 'https://example.com/avatar.jpg',
        phone: '+44 7123 456789',
        createdAt: '2026-01-01T00:00:00Z',
        clubAffiliation: {
          clubId: 'c-1',
          clubName: 'The Red Lion',
          clubSlug: 'the-red-lion',
          status: 'approved',
        },
      });

      expect(sanitized.email).toBe('');
      expect(sanitized.phone).toBeNull();
      expect(sanitized.nickname).toBe('JDart');
      expect(sanitized.clubAffiliation?.clubName).toBe('The Red Lion');
      expect(sanitized.id).toBe('u-123');
    });

    it('strips private feePaid flag from tournament summary', () => {
      const sanitized = sanitizePublicTournamentSummary({
        tournamentId: 't-1',
        tournamentName: 'Spring Open',
        tournamentSlug: 'spring-open',
        tournamentStatus: 'in_progress',
        isPrivate: false,
        gameMode: '501',
        joinedAt: '2026-03-01T00:00:00Z',
        checkInStatus: 'confirmed',
        feePaid: true,
        placementKey: 'winner',
        matchesPlayed: 4,
        matchesWon: 4,
        legsWon: 12,
        legsLost: 2,
      });

      expect(sanitized.feePaid).toBe(false);
      expect(sanitized.tournamentName).toBe('Spring Open');
      expect(sanitized.matchesWon).toBe(4);
    });
  });
});
