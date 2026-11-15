import { describe, expect, it } from 'vitest';
import { getGroupAdvancementHint, detectGroupTieBreaks } from './group-advancement';
import { matchRow, playerRow } from './test-fixtures';
import type { GroupStanding } from './phase-engine';

describe('getGroupAdvancementHint', () => {
  const p1 = playerRow('p1', { nickname: 'Alice' });
  const p2 = playerRow('p2', { nickname: 'Bob' });
  const p3 = playerRow('p3', { nickname: 'Charlie' });
  const p4 = playerRow('p4', { nickname: 'Dave' });

  const createStanding = (
    player: typeof p1,
    wins: number,
    legsFor: number,
    legsAgainst: number
  ): GroupStanding => ({
    groupNumber: 1,
    player,
    played: 3,
    wins,
    legsFor,
    legsAgainst,
    points: wins * 2,
    doublePercentage: 40,
  });

  it('reports qualified when all matches finished and player is within cutline', () => {
    const standings: GroupStanding[] = [
      createStanding(p1, 3, 9, 1),
      createStanding(p2, 2, 7, 4),
      createStanding(p3, 1, 4, 7),
      createStanding(p4, 0, 1, 9),
    ];
    const matches = [
      matchRow({ id: 'm1', status: 'completed' }),
      matchRow({ id: 'm2', status: 'completed' }),
    ];

    const hintP1 = getGroupAdvancementHint('p1', standings, 2, matches);
    expect(hintP1).toEqual({
      status: 'qualified',
      rank: 1,
      totalPlayers: 4,
      qualifiersCount: 2,
      remainingMatchesCount: 0,
    });

    const hintP3 = getGroupAdvancementHint('p3', standings, 2, matches);
    expect(hintP3).toEqual({
      status: 'eliminated',
      rank: 3,
      totalPlayers: 4,
      qualifiersCount: 2,
      remainingMatchesCount: 0,
    });
  });

  it('reports guaranteed when player cannot be overtaken', () => {
    const standings: GroupStanding[] = [
      createStanding(p1, 3, 9, 1),
      createStanding(p2, 1, 5, 5),
      createStanding(p3, 0, 2, 7),
    ];
    // p3 only has 1 match remaining so max wins = 1 < p1.wins (3)
    const matches = [
      matchRow({ id: 'm1', player1_id: 'p2', player2_id: 'p3', status: 'pending' }),
    ];

    const hint = getGroupAdvancementHint('p1', standings, 2, matches);
    expect(hint?.status).toBe('guaranteed');
  });

  it('reports in_qualifying_spot when player is in top 2 while matches remain', () => {
    const standings: GroupStanding[] = [
      createStanding(p1, 1, 3, 1),
      createStanding(p2, 1, 3, 2),
      createStanding(p3, 0, 1, 3),
    ];
    const matches = [
      matchRow({ id: 'm1', player1_id: 'p2', player2_id: 'p3', status: 'pending' }),
    ];

    const hint = getGroupAdvancementHint('p2', standings, 2, matches);
    expect(hint?.status).toBe('in_qualifying_spot');
  });

  it('reports needs_wins when player is below cutline', () => {
    const standings: GroupStanding[] = [
      createStanding(p1, 2, 6, 1),
      createStanding(p2, 2, 6, 2),
      createStanding(p3, 0, 1, 6),
    ];
    const matches = [
      matchRow({ id: 'm1', player1_id: 'p3', player2_id: 'p1', status: 'pending' }),
      matchRow({ id: 'm2', player1_id: 'p3', player2_id: 'p2', status: 'pending' }),
    ];

    const hint = getGroupAdvancementHint('p3', standings, 2, matches);
    expect(hint?.status).toBe('needs_wins');
    expect(hint?.winsNeeded).toBe(2);
  });
});

describe('detectGroupTieBreaks', () => {
  const p1 = playerRow('p1', { nickname: 'Alice' });
  const p2 = playerRow('p2', { nickname: 'Bob' });
  const p3 = playerRow('p3', { nickname: 'Charlie' });

  const createStanding = (
    player: typeof p1,
    wins: number,
    legsFor: number,
    legsAgainst: number
  ): GroupStanding => ({
    groupNumber: 1,
    player,
    played: 2,
    wins,
    legsFor,
    legsAgainst,
    points: wins * 2,
    doublePercentage: 40,
  });

  it('detects a tie at the qualification cutline requiring a golden leg', () => {
    // p2 and p3 are tied for 2nd place (cutline is 2 qualifiers)
    const standings: GroupStanding[] = [
      createStanding(p1, 2, 6, 1),
      createStanding(p2, 1, 4, 4),
      createStanding(p3, 1, 4, 4),
    ];
    const matches = [
      matchRow({ id: 'm1', legs_to_win: 3, status: 'completed' }),
      matchRow({ id: 'm2', legs_to_win: 3, status: 'completed' }),
      matchRow({ id: 'm3', legs_to_win: 3, status: 'completed' }),
    ];

    const tie = detectGroupTieBreaks(1, standings, 2, matches);
    expect(tie).not.toBeNull();
    expect(tie?.tiedPlayers).toHaveLength(2);
    expect(tie?.hasPendingGoldenLeg).toBe(false);
    expect(tie?.status).toBe('needed');
    expect(tie?.allowedForms).toEqual(['nine_darts', 'bull_off', 'golden_leg']);
    expect(tie?.selectedForm).toBeNull();
  });

  it('recognizes when a tiebreak is pending with organizer allowed forms and player choice', () => {
    const standings: GroupStanding[] = [
      createStanding(p1, 2, 6, 1),
      createStanding(p2, 1, 4, 4),
      createStanding(p3, 1, 4, 4),
    ];
    const matches = [
      matchRow({ id: 'm1', legs_to_win: 3, status: 'completed' }),
      matchRow({ id: 'm2', legs_to_win: 3, status: 'completed' }),
      matchRow({ id: 'm3', legs_to_win: 3, status: 'completed' }),
      matchRow({
        id: 'tb1',
        is_tiebreaker: true,
        legs_to_win: 1,
        player1_id: 'p2',
        player2_id: 'p3',
        status: 'pending',
        tiebreaker_forms: ['nine_darts', 'bull_off'],
        selected_tiebreaker_form: 'nine_darts',
      }),
    ];

    const tie = detectGroupTieBreaks(1, standings, 2, matches);
    expect(tie).not.toBeNull();
    expect(tie?.status).toBe('pending');
    expect(tie?.hasPendingGoldenLeg).toBe(true);
    expect(tie?.allowedForms).toEqual(['nine_darts', 'bull_off']);
    expect(tie?.selectedForm).toBe('nine_darts');
    expect(tie?.completedGoldenLegWinnerId).toBeNull();
  });

  it('recognizes when a golden leg tiebreak is already pending or completed', () => {
    const standings: GroupStanding[] = [
      createStanding(p1, 2, 6, 1),
      createStanding(p2, 1, 4, 4),
      createStanding(p3, 1, 4, 4),
    ];
    const matches = [
      matchRow({ id: 'm1', legs_to_win: 3, status: 'completed' }),
      matchRow({ id: 'm2', legs_to_win: 3, status: 'completed' }),
      matchRow({ id: 'm3', legs_to_win: 3, status: 'completed' }),
      matchRow({
        id: 'golden1',
        legs_to_win: 1,
        player1_id: 'p2',
        player2_id: 'p3',
        status: 'completed',
        winner_id: 'p2',
      }),
    ];

    const tie = detectGroupTieBreaks(1, standings, 2, matches);
    expect(tie).not.toBeNull();
    expect(tie?.status).toBe('resolved');
    expect(tie?.completedGoldenLegWinnerId).toBe('p2');
    expect(tie?.winnerId).toBe('p2');
  });
});
