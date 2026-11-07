import { describe, it, expect } from 'vitest';
import { calculateSeasonStandings } from './standings';
import type { LeagueParticipant, TournamentRoundInput } from './types';

describe('Season Standings Engine', () => {
  const participants: LeagueParticipant[] = [
    {
      id: 'p1',
      seasonId: 'season-1',
      userId: 'u1',
      displayName: 'Alice Arrow',
      avatarUrl: null,
      clubId: null,
      createdAt: '2026-01-01',
    },
    {
      id: 'p2',
      seasonId: 'season-1',
      userId: 'u2',
      displayName: 'Bob Bullseye',
      avatarUrl: null,
      clubId: null,
      createdAt: '2026-01-01',
    },
    {
      id: 'p3',
      seasonId: 'season-1',
      userId: 'u3',
      displayName: 'Charlie Checkout',
      avatarUrl: null,
      clubId: null,
      createdAt: '2026-01-01',
    },
  ];

  it('aggregates tournament results and sorts by effective points', () => {
    const rounds: TournamentRoundInput[] = [
      {
        roundNumber: 1,
        tournamentId: 't1',
        tournamentName: 'Round 1',
        results: [
          {
            participantId: 'p1',
            placementKey: 'winner',
            legsWon: 10,
            legsLost: 2,
            threeDartAvg: 65.5,
            highestCheckout: 120,
            count180: 2,
          },
          {
            participantId: 'p2',
            placementKey: 'runner_up',
            legsWon: 8,
            legsLost: 4,
            threeDartAvg: 58.0,
            highestCheckout: 80,
            count180: 1,
          },
          {
            participantId: 'p3',
            placementKey: 'semifinals',
            legsWon: 4,
            legsLost: 5,
            threeDartAvg: 50.0,
          },
        ],
      },
    ];

    const standings = calculateSeasonStandings(participants, rounds, {
      qualificationCutoff: 2,
    });

    expect(standings).toHaveLength(3);

    // Alice: winner (25) + 2x180 (2) + 120 CO (1) + highest CO overall (0 in default) + best avg (2) + attendance (1) = 31 pts
    expect(standings[0].participantId).toBe('p1');
    expect(standings[0].rank).toBe(1);
    expect(standings[0].tournamentsWon).toBe(1);
    expect(standings[0].isInQualificationZone).toBe(true);

    // Bob: runner-up (18) + 1x180 (1) + attendance (1) = 20 pts
    expect(standings[1].participantId).toBe('p2');
    expect(standings[1].rank).toBe(2);
    expect(standings[1].isInQualificationZone).toBe(true);

    // Charlie: semifinals (15) + attendance (1) = 16 pts
    expect(standings[2].participantId).toBe('p3');
    expect(standings[2].rank).toBe(3);
    expect(standings[2].isInQualificationZone).toBe(false);
  });

  it('applies drop rules when round count exceeds bestNRounds', () => {
    const rounds: TournamentRoundInput[] = [
      {
        roundNumber: 1,
        tournamentId: 't1',
        tournamentName: 'Round 1',
        results: [{ participantId: 'p1', placementKey: 'winner', legsWon: 5, legsLost: 1 }],
      },
      {
        roundNumber: 2,
        tournamentId: 't2',
        tournamentName: 'Round 2',
        results: [{ participantId: 'p1', placementKey: 'group_stage', legsWon: 1, legsLost: 3 }], // Low score: 1 base + 1 att = 2
      },
      {
        roundNumber: 3,
        tournamentId: 't3',
        tournamentName: 'Round 3',
        results: [{ participantId: 'p1', placementKey: 'runner_up', legsWon: 4, legsLost: 2 }],
      },
    ];

    // Best 2 count (Round 2 dropped)
    const standings = calculateSeasonStandings(participants, rounds, {
      bestNRounds: 2,
    });

    const alice = standings.find((s) => s.participantId === 'p1')!;
    expect(alice.roundsPlayed).toBe(3);
    // Round 1 (26) + Round 3 (19) = 45 effective
    // Round 2 (2) dropped
    expect(alice.grossPoints).toBe(47);
    expect(alice.effectivePoints).toBe(45);
    expect(alice.roundScores.find((r) => r.roundNumber === 2)?.isDropped).toBe(true);
  });

  it('resolves tiebreakers using tournaments won, leg diff, and 3-dart average', () => {
    // Both Alice and Bob have equal effective points (20 pts), but Bob has more legs won
    const rounds: TournamentRoundInput[] = [
      {
        roundNumber: 1,
        tournamentId: 't1',
        tournamentName: 'Round 1',
        results: [
          {
            participantId: 'p1',
            placementKey: 'runner_up', // 18 + 1 attendance = 19
            legsWon: 4,
            legsLost: 4, // diff = 0
            threeDartAvg: 55.0,
          },
          {
            participantId: 'p2',
            placementKey: 'runner_up', // 18 + 1 attendance = 19
            legsWon: 8,
            legsLost: 2, // diff = +6 -> Bob wins tiebreaker
            threeDartAvg: 55.0,
          },
        ],
      },
    ];

    const standings = calculateSeasonStandings(participants, rounds);
    expect(standings[0].participantId).toBe('p2');
    expect(standings[1].participantId).toBe('p1');
  });

  it('aggregates double percentage across league rounds', () => {
    const participants = [
      { id: 'p1', displayName: 'Alice', userId: 'u1', avatarUrl: null, seasonId: 's1', clubId: null, createdAt: '2026-01-01' },
      { id: 'p2', displayName: 'Bob', userId: 'u2', avatarUrl: null, seasonId: 's1', clubId: null, createdAt: '2026-01-01' },
    ];
    const rounds: TournamentRoundInput[] = [
      {
        roundNumber: 1,
        tournamentId: 't1',
        tournamentName: 'Round 1',
        results: [
          {
            participantId: 'p1',
            placementKey: 'winner',
            legsWon: 4,
            legsLost: 1,
            doublesHit: 4,
            doublesAttempts: 8, // 50%
          },
          {
            participantId: 'p2',
            placementKey: 'runner_up',
            legsWon: 1,
            legsLost: 4,
            doublesHit: 1,
            doublesAttempts: 5, // 20%
          },
        ],
      },
      {
        roundNumber: 2,
        tournamentId: 't2',
        tournamentName: 'Round 2',
        results: [
          {
            participantId: 'p1',
            placementKey: 'winner',
            legsWon: 4,
            legsLost: 2,
            doublesHit: 4,
            doublesAttempts: 12, // 33.3% -> Total Alice: (4+4)/(8+12) = 8/20 = 40%
          },
        ],
      },
    ];

    const standings = calculateSeasonStandings(participants, rounds);
    const alice = standings.find((s) => s.participantId === 'p1');
    const bob = standings.find((s) => s.participantId === 'p2');

    expect(alice?.overallDoublePercentage).toBe(40.0);
    expect(alice?.totalDoublesHit).toBe(8);
    expect(alice?.totalDoublesAttempts).toBe(20);

    expect(bob?.overallDoublePercentage).toBe(20.0);
  });
});
