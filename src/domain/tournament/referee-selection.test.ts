import { describe, it, expect } from 'vitest';
import {
  getGroupedRefereeCandidates,
  type RefereeSelectionMatch,
  type RefereeSelectionPlayer,
  type RefereeSelectionBoard,
} from './referee-selection';

describe('getGroupedRefereeCandidates', () => {
  const players: RefereeSelectionPlayer[] = [
    { id: 'p1', nickname: 'Alice', seed_number: 1 },
    { id: 'p2', nickname: 'Bob', seed_number: 2 },
    { id: 'p3', nickname: 'Charlie', seed_number: 3 },
    { id: 'p4', nickname: 'Dave', seed_number: 4 },
    { id: 'p5', nickname: 'Eve', seed_number: 5 },
  ];

  const boards: RefereeSelectionBoard[] = [
    { id: 'b1', board_number: 1 },
    { id: 'b2', board_number: 2 },
  ];

  it('excludes match competitors from referee candidates', () => {
    const match: RefereeSelectionMatch = {
      id: 'm1',
      group_number: 1,
      round: 1,
      player1_id: 'p1',
      player2_id: 'p2',
    };

    const allMatches: RefereeSelectionMatch[] = [
      match,
      { id: 'm2', group_number: 1, round: 1, player1_id: 'p3', player2_id: 'p4' },
      { id: 'm3', group_number: 2, round: 1, player1_id: 'p5', player2_id: 'p6' },
    ];

    const result = getGroupedRefereeCandidates({ match, allMatches, players, boards });

    const allCandidateIds = [...result.recommended, ...result.others].map((c) => c.playerId);
    expect(allCandidateIds).not.toContain('p1');
    expect(allCandidateIds).not.toContain('p2');
    expect(allCandidateIds).toContain('p3');
    expect(allCandidateIds).toContain('p4');
    expect(allCandidateIds).toContain('p5');
  });

  it('groups candidates from the same group as recommended', () => {
    const match: RefereeSelectionMatch = {
      id: 'm1',
      group_number: 1,
      round: 1,
      player1_id: 'p1',
      player2_id: 'p2',
    };

    const allMatches: RefereeSelectionMatch[] = [
      match,
      { id: 'm2', group_number: 1, round: 1, player1_id: 'p3', player2_id: 'p4' },
      { id: 'm3', group_number: 2, round: 1, player1_id: 'p5', player2_id: 'p6' },
    ];

    const result = getGroupedRefereeCandidates({ match, allMatches, players, boards });

    expect(result.recommended.map((c) => c.playerId)).toEqual(['p3', 'p4']);
    expect(result.others.map((c) => c.playerId)).toEqual(['p5']);
  });

  it('prioritizes idle players over players in active matches', () => {
    const match: RefereeSelectionMatch = {
      id: 'm1',
      group_number: 1,
      round: 2,
      player1_id: 'p1',
      player2_id: 'p2',
    };

    // p3 is currently playing on board 1, p4 is idle
    const allMatches: RefereeSelectionMatch[] = [
      { id: 'm1', group_number: 1, round: 2, player1_id: 'p1', player2_id: 'p2' },
      { id: 'm2', group_number: 1, round: 1, player1_id: 'p1', player2_id: 'p3' },
      { id: 'm3', group_number: 1, round: 1, player1_id: 'p2', player2_id: 'p4' },
      { id: 'm_active', group_number: 1, round: 2, player1_id: 'p3', player2_id: 'p5', status: 'in_progress', board_id: 'b1' },
    ];

    const result = getGroupedRefereeCandidates({ match, allMatches, players, boards });

    expect(result.recommended[0].playerId).toBe('p4');
    expect(result.recommended[0].isCurrentlyPlaying).toBe(false);

    expect(result.recommended[1].playerId).toBe('p3');
    expect(result.recommended[1].isCurrentlyPlaying).toBe(true);
    expect(result.recommended[1].currentBoardNumber).toBe(1);
  });

  it('prioritizes players with byes in the current round', () => {
    const match: RefereeSelectionMatch = {
      id: 'm1',
      group_number: 1,
      round: 1,
      player1_id: 'p1',
      player2_id: 'p2',
    };

    // Group 1 has p1, p2, p3, p4. Round 1 has m1 (p1 vs p2) and m2 (p3 vs someone). p4 has a bye in round 1.
    const allMatches: RefereeSelectionMatch[] = [
      match,
      { id: 'm2', group_number: 1, round: 1, player1_id: 'p3', player2_id: 'px' },
      { id: 'm3', group_number: 1, round: 2, player1_id: 'p4', player2_id: 'p1' },
    ];

    const result = getGroupedRefereeCandidates({ match, allMatches, players, boards });

    // p4 has a bye in round 1, p3 plays in round 1
    expect(result.recommended[0].playerId).toBe('p4');
    expect(result.recommended[0].isByeInRound).toBe(true);
    expect(result.recommended[1].playerId).toBe('p3');
    expect(result.recommended[1].isByeInRound).toBe(false);
  });

  it('prioritizes players with lower cumulative referee duty count', () => {
    const match: RefereeSelectionMatch = {
      id: 'm1',
      group_number: 1,
      round: 2,
      player1_id: 'p1',
      player2_id: 'p2',
    };

    // p3 already refereed 2 matches, p4 refereed 0 matches
    const allMatches: RefereeSelectionMatch[] = [
      match,
      { id: 'm_old1', group_number: 1, round: 1, player1_id: 'p1', player2_id: 'p4', referee_id: 'p3' },
      { id: 'm_old2', group_number: 1, round: 1, player1_id: 'p2', player2_id: 'p3', referee_id: 'p3' },
    ];

    const result = getGroupedRefereeCandidates({ match, allMatches, players, boards });

    expect(result.recommended[0].playerId).toBe('p4');
    expect(result.recommended[0].dutyCount).toBe(0);
    expect(result.recommended[1].playerId).toBe('p3');
    expect(result.recommended[1].dutyCount).toBe(2);
  });

  it('recommends players from origin groups for knockout matches', () => {
    // Knockout match (group_number === null) between p1 (from group 1) and p5 (from group 2)
    const match: RefereeSelectionMatch = {
      id: 'ko1',
      group_number: null,
      round: 1,
      player1_id: 'p1',
      player2_id: 'p5',
    };

    const allMatches: RefereeSelectionMatch[] = [
      match,
      { id: 'g1_1', group_number: 1, round: 1, player1_id: 'p1', player2_id: 'p3' },
      { id: 'g2_1', group_number: 2, round: 1, player1_id: 'p5', player2_id: 'p4' },
      // p2 is unassigned to group
    ];

    const result = getGroupedRefereeCandidates({ match, allMatches, players, boards });

    // p3 and p4 are from origin groups 1 & 2
    expect(result.recommended.map((c) => c.playerId).sort()).toEqual(['p3', 'p4']);
    // p2 was not in either group
    expect(result.others.map((c) => c.playerId)).toEqual(['p2']);
  });
});
