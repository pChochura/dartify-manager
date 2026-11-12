import { describe, it, expect } from 'vitest';
import {
  createInitialCricketLegState,
  processCricketTurn,
  hasPlayerClosedAll,
  getCricketTargetStatus,
  calculateMPR,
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
});
