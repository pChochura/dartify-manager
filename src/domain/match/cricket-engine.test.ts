import { describe, it, expect } from 'vitest';
import {
  createInitialCricketLegState,
  processCricketTurn,
  hasPlayerClosedAll,
  getCricketTargetStatus,
  calculateMPR,
  calculatePlayerMPR,
  calculateMinimumDartsForCricketHits,
  getDistinctCricketSectors,
  canAddCricketDart,
  MAX_CRICKET_DARTS_PER_TURN,
  isCricketMode,
  resolveCricketVariant,
  type CricketDart,
} from './cricket-engine';

describe('cricket-engine', () => {
  it('initializes with 0 marks and 0 scores', () => {
    const state = createInitialCricketLegState('standard');
    expect(state.player1Score).toBe(0);
    expect(state.player2Score).toBe(0);
    expect(state.player1Marks[20]).toBe(0);
    expect(hasPlayerClosedAll(state.player1Marks)).toBe(false);
  });

  it('marks a target without points when opening with less than 3 marks', () => {
    const state = createInitialCricketLegState('standard');
    const darts: CricketDart[] = [
      { target: 20, multiplier: 1 },
      { target: 20, multiplier: 1 },
    ];
    const result = processCricketTurn(state, 1, darts);

    expect(result.updatedState.player1Marks[20]).toBe(2);
    expect(result.updatedState.player1Score).toBe(0);
    expect(result.pointsScoredByThrower).toBe(0);
    expect(result.isLegWon).toBe(false);
  });

  it('closes a target and scores points on overflow if opponent has not closed', () => {
    const state = createInitialCricketLegState('standard');
    // Player 1 throws Triple 20 twice
    // First T20: 3 marks, closes 20, 0 overflow
    // Second T20: 3 overflow marks, 3 * 20 = 60 points
    const darts: CricketDart[] = [
      { target: 20, multiplier: 3 },
      { target: 20, multiplier: 3 },
    ];
    const result = processCricketTurn(state, 1, darts);

    expect(result.updatedState.player1Marks[20]).toBe(3);
    expect(result.updatedState.player1Score).toBe(60);
    expect(result.pointsScoredByThrower).toBe(60);
  });

  it('does NOT score points if the opponent has already closed the target (dead)', () => {
    const state = createInitialCricketLegState('standard');
    state.player2Marks[20] = 3; // P2 already closed 20

    const darts: CricketDart[] = [
      { target: 20, multiplier: 3 }, // Closes 20 for P1
      { target: 20, multiplier: 3 }, // 20 is dead now!
    ];
    const result = processCricketTurn(state, 1, darts);

    expect(result.updatedState.player1Marks[20]).toBe(3);
    expect(result.updatedState.player1Score).toBe(0);
    expect(getCricketTargetStatus(20, result.updatedState.player1Marks, result.updatedState.player2Marks)).toBe('dead');
  });

  it('awards points to opponent in cut-throat mode', () => {
    const state = createInitialCricketLegState('cut-throat');
    state.player1Marks[19] = 3; // P1 already closed 19

    const darts: CricketDart[] = [
      { target: 19, multiplier: 2 }, // 2 overflow marks on 19
    ];
    const result = processCricketTurn(state, 1, darts);

    expect(result.updatedState.player1Score).toBe(0);
    expect(result.updatedState.player2Score).toBe(38); // 2 * 19 added to opponent
    expect(result.pointsGivenToOpponent).toBe(38);
  });

  it('supports Bullseye with max multiplier 2 (25 / 50)', () => {
    const state = createInitialCricketLegState('standard');
    // Try to pass multiplier 3 on Bull - should cap at 2
    const darts: CricketDart[] = [
      { target: 25, multiplier: 3 },
      { target: 25, multiplier: 2 },
    ];
    const result = processCricketTurn(state, 1, darts);

    // First Bull capped at 2 marks.
    // Second Bull: 1 mark to close (total 3), 1 overflow mark = 25 pts
    expect(result.updatedState.player1Marks[25]).toBe(3);
    expect(result.updatedState.player1Score).toBe(25);
  });

  it('detects a leg win when all 7 targets are closed and score is >= opponent', () => {
    const state = createInitialCricketLegState('standard');
    // Close 19, 18, 17, 16, 15, 25 for P1
    state.player1Marks[19] = 3;
    state.player1Marks[18] = 3;
    state.player1Marks[17] = 3;
    state.player1Marks[16] = 3;
    state.player1Marks[15] = 3;
    state.player1Marks[25] = 3;
    state.player1Score = 100;
    state.player2Score = 50;

    // Last dart closes 20
    const darts: CricketDart[] = [{ target: 20, multiplier: 3 }];
    const result = processCricketTurn(state, 1, darts);

    expect(result.isLegWon).toBe(true);
  });

  it('does NOT award win if all targets are closed but score is less than opponent', () => {
    const state = createInitialCricketLegState('standard');
    state.player1Marks[19] = 3;
    state.player1Marks[18] = 3;
    state.player1Marks[17] = 3;
    state.player1Marks[16] = 3;
    state.player1Marks[15] = 3;
    state.player1Marks[25] = 3;
    state.player1Score = 20;
    state.player2Score = 80; // Opponent is ahead!

    const darts: CricketDart[] = [{ target: 20, multiplier: 3 }];
    const result = processCricketTurn(state, 1, darts);

    // Closed all, but behind on points -> cannot win yet!
    expect(result.isLegWon).toBe(false);
  });

  it('correctly calculates MPR', () => {
    // 9 marks in 3 darts = 9.0 MPR
    expect(calculateMPR(9, 3)).toBe(9);
    // 5 marks in 6 darts = (5 / 6) * 3 = 2.5 MPR
    expect(calculateMPR(5, 6)).toBe(2.5);
    // 0 darts = 0 MPR
    expect(calculateMPR(0, 0)).toBe(0);
  });

  describe('isCricketMode', () => {
    it('identifies all cricket game mode variants', () => {
      expect(isCricketMode('cricket')).toBe(true);
      expect(isCricketMode('Cricket')).toBe(true);
      expect(isCricketMode('cricket_standard')).toBe(true);
      expect(isCricketMode('cricket_cutthroat')).toBe(true);
      expect(isCricketMode('cricket-cutthroat')).toBe(true);
      expect(isCricketMode(' cricket ')).toBe(true);
    });

    it('returns false for non-cricket game modes', () => {
      expect(isCricketMode('501')).toBe(false);
      expect(isCricketMode('301')).toBe(false);
      expect(isCricketMode('701')).toBe(false);
      expect(isCricketMode(null)).toBe(false);
      expect(isCricketMode(undefined)).toBe(false);
      expect(isCricketMode('')).toBe(false);
    });
  });

  describe('resolveCricketVariant', () => {
    it('resolves standard cricket by default and for standard modes', () => {
      expect(resolveCricketVariant('cricket')).toBe('standard');
      expect(resolveCricketVariant('cricket_standard')).toBe('standard');
      expect(resolveCricketVariant(null)).toBe('standard');
    });

    it('resolves cut-throat variant correctly', () => {
      expect(resolveCricketVariant('cricket_cutthroat')).toBe('cut-throat');
      expect(resolveCricketVariant('cricket-cutthroat')).toBe('cut-throat');
    });

    it('resolves no-score variant correctly', () => {
      expect(resolveCricketVariant('cricket_no-score')).toBe('no-score');
      expect(resolveCricketVariant('cricket_noscore')).toBe('no-score');
    });
  });

  describe('click-based scoring and MPR calculation', () => {
    it('processes 9 clicks in a turn correctly', () => {
      const state = createInitialCricketLegState('standard');
      // Player clicks 20 four times, 19 three times, 18 two times = 9 clicks
      const darts: CricketDart[] = [
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
        { target: 19, multiplier: 1 },
        { target: 19, multiplier: 1 },
        { target: 19, multiplier: 1 },
        { target: 18, multiplier: 1 },
        { target: 18, multiplier: 1 },
      ];
      expect(darts).toHaveLength(MAX_CRICKET_DARTS_PER_TURN);

      const result = processCricketTurn(state, 1, darts);
      expect(result.updatedState.player1Marks[20]).toBe(3);
      expect(result.updatedState.player1Marks[19]).toBe(3);
      expect(result.updatedState.player1Marks[18]).toBe(2);
      expect(result.updatedState.player1Score).toBe(20); // 4th click on 20 scored 20 pts
      expect(result.pointsScoredByThrower).toBe(20);
      expect(result.marksAddedThisTurn).toBe(9);
    });

    it('calculates player MPR correctly for 1 round of 9 clicks (9.0 MPR)', () => {
      const throws = [
        {
          playerId: 'p1',
          cricketDarts: [
            { target: 20 as const, multiplier: 1 as const },
            { target: 20 as const, multiplier: 1 as const },
            { target: 20 as const, multiplier: 1 as const },
            { target: 19 as const, multiplier: 1 as const },
            { target: 19 as const, multiplier: 1 as const },
            { target: 19 as const, multiplier: 1 as const },
            { target: 18 as const, multiplier: 1 as const },
            { target: 18 as const, multiplier: 1 as const },
            { target: 18 as const, multiplier: 1 as const },
          ],
        },
      ];

      // 9 marks scored in 1 round = 9.0 MPR
      expect(calculatePlayerMPR(throws, 'p1')).toBe(9.0);
    });

    it('calculates player MPR correctly across multiple turns', () => {
      const throws = [
        {
          playerId: 'p1',
          cricketDarts: [
            { target: 20 as const, multiplier: 1 as const },
            { target: 20 as const, multiplier: 1 as const },
            { target: 20 as const, multiplier: 1 as const },
          ], // 3 marks in round 1
        },
        {
          playerId: 'p1',
          cricketDarts: [
            { target: 19 as const, multiplier: 1 as const },
            { target: 19 as const, multiplier: 1 as const },
            { target: 19 as const, multiplier: 1 as const },
            { target: 18 as const, multiplier: 1 as const },
            { target: 18 as const, multiplier: 1 as const },
            { target: 18 as const, multiplier: 1 as const },
          ], // 6 marks in round 2
        },
      ];

      // Total marks = 9, total rounds = 2 (6 darts) => MPR = (9 / 6) * 3 = 4.5
      expect(calculatePlayerMPR(throws, 'p1')).toBe(4.5);
    });
  });

  describe('physical throw conditions and multiplier constraints', () => {
    it('calculates minimum physical darts required assuming multipliers', () => {
      // 0 darts
      expect(calculateMinimumDartsForCricketHits([])).toBe(0);

      // Single sector 20: 1 to 3 clicks = 1 dart (S, D, T)
      expect(calculateMinimumDartsForCricketHits([{ target: 20, multiplier: 1 }])).toBe(1);
      expect(
        calculateMinimumDartsForCricketHits([
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
        ])
      ).toBe(1);

      // 4 to 6 clicks on 20 = 2 darts (e.g. T20 + S20, T20 + T20)
      expect(
        calculateMinimumDartsForCricketHits([
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
        ])
      ).toBe(2);

      // 7 to 9 clicks on 20 = 3 darts (e.g. 3 triples)
      expect(
        calculateMinimumDartsForCricketHits([
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
          { target: 20, multiplier: 1 },
        ])
      ).toBe(3);

      // Bull: max 2 marks per dart (Double Bull)
      // 1-2 clicks = 1 dart
      expect(calculateMinimumDartsForCricketHits([{ target: 25, multiplier: 1 }])).toBe(1);
      expect(
        calculateMinimumDartsForCricketHits([
          { target: 25, multiplier: 1 },
          { target: 25, multiplier: 1 },
        ])
      ).toBe(1);
      // 3-4 clicks = 2 darts
      expect(
        calculateMinimumDartsForCricketHits([
          { target: 25, multiplier: 1 },
          { target: 25, multiplier: 1 },
          { target: 25, multiplier: 1 },
        ])
      ).toBe(2);
      // 5-6 clicks = 3 darts
      expect(
        calculateMinimumDartsForCricketHits([
          { target: 25, multiplier: 1 },
          { target: 25, multiplier: 1 },
          { target: 25, multiplier: 1 },
          { target: 25, multiplier: 1 },
          { target: 25, multiplier: 1 },
          { target: 25, multiplier: 1 },
        ])
      ).toBe(3);

      // Misses: each miss consumes 1 dart
      expect(calculateMinimumDartsForCricketHits(['miss', 'miss'])).toBe(2);
    });

    it('identifies distinct non-miss sectors hit in a turn', () => {
      const darts: CricketDart[] = [
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
        'miss',
        { target: 19, multiplier: 1 },
      ];
      const sectors = getDistinctCricketSectors(darts);
      expect(sectors.size).toBe(2);
      expect(sectors.has(20)).toBe(true);
      expect(sectors.has(19)).toBe(true);
    });

    it('prevents throwing on more than 3 distinct sectors physically', () => {
      const threeSectors: CricketDart[] = [
        { target: 20, multiplier: 1 },
        { target: 19, multiplier: 1 },
        { target: 18, multiplier: 1 },
      ];

      // A 4th distinct sector (17) is physically impossible with 3 darts
      expect(canAddCricketDart(threeSectors, { target: 17, multiplier: 1 })).toBe(false);

      // But adding another mark to an already hit sector (20, 19, or 18) is allowed (up to Triple)
      expect(canAddCricketDart(threeSectors, { target: 20, multiplier: 1 })).toBe(true);
      expect(canAddCricketDart(threeSectors, { target: 19, multiplier: 1 })).toBe(true);
    });

    it('enforces physical dart budget when 1 sector consumes multiple darts', () => {
      // 4 clicks on 20 requires 2 darts (e.g. T20 + S20)
      const fourClicksOn20: CricketDart[] = [
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
      ];

      // Player has 1 dart remaining. They can hit a 2nd sector (up to 3 marks)
      expect(canAddCricketDart(fourClicksOn20, { target: 19, multiplier: 1 })).toBe(true);

      const fiveHits: CricketDart[] = [...fourClicksOn20, { target: 19, multiplier: 1 }];
      // Now all 3 darts are used: 2 darts on 20, 1 dart on 19
      // A 3rd sector is physically impossible!
      expect(canAddCricketDart(fiveHits, { target: 18, multiplier: 1 })).toBe(false);

      // But sector 19 can still absorb up to 3 marks (Double or Triple on that 3rd dart)
      expect(canAddCricketDart(fiveHits, { target: 19, multiplier: 1 })).toBe(true);

      const sixHits: CricketDart[] = [...fiveHits, { target: 19, multiplier: 1 }]; // 2 marks on 19
      expect(canAddCricketDart(sixHits, { target: 19, multiplier: 1 })).toBe(true); // 3 marks on 19

      const sevenHits: CricketDart[] = [...sixHits, { target: 19, multiplier: 1 }]; // 3 marks on 19
      // Now 19 has 3 marks (Triple = 1 dart). A 4th mark on 19 would require another dart, exceeding 3!
      expect(canAddCricketDart(sevenHits, { target: 19, multiplier: 1 })).toBe(false);
    });

    it('enforces maximum 9 clicks in a turn (3 triples)', () => {
      // 3 triples: 3 on 20, 3 on 19, 3 on 18 = 9 clicks total
      const nineClicks: CricketDart[] = [
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
        { target: 20, multiplier: 1 },
        { target: 19, multiplier: 1 },
        { target: 19, multiplier: 1 },
        { target: 19, multiplier: 1 },
        { target: 18, multiplier: 1 },
        { target: 18, multiplier: 1 },
        { target: 18, multiplier: 1 },
      ];

      expect(nineClicks).toHaveLength(9);
      expect(canAddCricketDart(nineClicks, { target: 20, multiplier: 1 })).toBe(false);
      expect(canAddCricketDart(nineClicks, { target: 17, multiplier: 1 })).toBe(false);
      expect(canAddCricketDart(nineClicks, 'miss')).toBe(false);
    });

    it('enforces maximum 6 clicks on Bull (3 double bulls)', () => {
      const sixBulls: CricketDart[] = [
        { target: 25, multiplier: 1 },
        { target: 25, multiplier: 1 },
        { target: 25, multiplier: 1 },
        { target: 25, multiplier: 1 },
        { target: 25, multiplier: 1 },
        { target: 25, multiplier: 1 },
      ];
      // 7th click on Bull is impossible with 3 darts
      expect(canAddCricketDart(sixBulls, { target: 25, multiplier: 1 })).toBe(false);
      // Hitting any other target is also impossible because all 3 darts were used on Bull
      expect(canAddCricketDart(sixBulls, { target: 20, multiplier: 1 })).toBe(false);
    });
  });
});
