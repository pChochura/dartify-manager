import { describe, it, expect } from 'vitest';
import { buildGroupMatrix } from './group-matrix';
import type { MatchRow } from '@/types/rows';
import type { GroupStanding } from './phase-engine';
import { playerRow, matchRow } from './test-fixtures';

function mockPlayer(id: string, nickname: string, seed?: number) {
  return playerRow(id, { nickname, seed_number: seed ?? null });
}

function mockMatch(
  id: string,
  p1Id: string,
  p2Id: string,
  p1Legs: number,
  p2Legs: number,
  status: MatchRow['status'],
  winnerId: string | null = null,
  boardId: string | null = null,
  p1Avg: number | null = null,
  p2Avg: number | null = null
): MatchRow {
  return matchRow({
    id,
    group_number: 1,
    player1_id: p1Id,
    player2_id: p2Id,
    player1_legs_won: p1Legs,
    player2_legs_won: p2Legs,
    status,
    winner_id: winnerId,
    board_id: boardId,
    player1_average: p1Avg,
    player2_average: p2Avg,
  });
}

describe('buildGroupMatrix', () => {
  it('correctly builds a 4-player round-robin crosstable matrix with diagonal shading and scores', () => {
    const p1 = mockPlayer('p1', 'Alice', 1);
    const p2 = mockPlayer('p2', 'Bob', 2);
    const p3 = mockPlayer('p3', 'Charlie', 3);
    const p4 = mockPlayer('p4', 'Dave', 4);

    const standings: GroupStanding[] = [
      { groupNumber: 1, player: p1, played: 2, wins: 2, legsFor: 6, legsAgainst: 1 },
      { groupNumber: 1, player: p2, played: 2, wins: 1, legsFor: 4, legsAgainst: 4 },
      { groupNumber: 1, player: p3, played: 2, wins: 1, legsFor: 3, legsAgainst: 5 },
      { groupNumber: 1, player: p4, played: 2, wins: 0, legsFor: 2, legsAgainst: 6 },
    ];

    const matches: MatchRow[] = [
      mockMatch('m1', 'p1', 'p2', 3, 1, 'completed', 'p1'),
      mockMatch('m2', 'p1', 'p3', 3, 0, 'completed', 'p1'),
      mockMatch('m3', 'p2', 'p4', 3, 1, 'completed', 'p2'),
      mockMatch('m4', 'p3', 'p4', 3, 2, 'completed', 'p3'),
    ];

    const matrix = buildGroupMatrix(standings, matches, 2);

    expect(matrix.players).toHaveLength(4);
    expect(matrix.rows).toHaveLength(4);

    // Alice (Rank 1, Qualifying)
    const aliceRow = matrix.rows[0];
    expect(aliceRow.player.nickname).toBe('Alice');
    expect(aliceRow.rank).toBe(1);
    expect(aliceRow.isQualifying).toBe(true);
    expect(aliceRow.played).toBe(2);
    expect(aliceRow.wins).toBe(2);
    expect(aliceRow.losses).toBe(0);
    expect(aliceRow.legDifference).toBe(5);

    // Alice cells:
    // Cell 0: Alice vs Alice (Diagonal)
    expect(aliceRow.cells[0].isDiagonal).toBe(true);
    // Cell 1: Alice vs Bob (Alice won 3 - 1)
    expect(aliceRow.cells[1].isDiagonal).toBe(false);
    expect(aliceRow.cells[1].myLegsWon).toBe(3);
    expect(aliceRow.cells[1].opponentLegsWon).toBe(1);
    expect(aliceRow.cells[1].isWinner).toBe(true);
    // Cell 2: Alice vs Charlie (Alice won 3 - 0)
    expect(aliceRow.cells[2].myLegsWon).toBe(3);
    expect(aliceRow.cells[2].opponentLegsWon).toBe(0);
    expect(aliceRow.cells[2].isWinner).toBe(true);
    // Cell 3: Alice vs Dave (Not played yet)
    expect(aliceRow.cells[3].status).toBeNull();

    // Bob (Rank 2, Qualifying)
    const bobRow = matrix.rows[1];
    expect(bobRow.player.nickname).toBe('Bob');
    expect(bobRow.isQualifying).toBe(true);
    // Bob vs Alice: Bob lost 1 - 3
    expect(bobRow.cells[0].myLegsWon).toBe(1);
    expect(bobRow.cells[0].opponentLegsWon).toBe(3);
    expect(bobRow.cells[0].isWinner).toBe(false);
    // Bob vs Bob (Diagonal)
    expect(bobRow.cells[1].isDiagonal).toBe(true);

    // Dave (Rank 4, Non-qualifying)
    const daveRow = matrix.rows[3];
    expect(daveRow.rank).toBe(4);
    expect(daveRow.isQualifying).toBe(false);
  });

  it('correctly handles in-progress matches with live leg scores', () => {
    const p1 = mockPlayer('p1', 'Alice');
    const p2 = mockPlayer('p2', 'Bob');

    const standings: GroupStanding[] = [
      { groupNumber: 1, player: p1, played: 0, wins: 0, legsFor: 0, legsAgainst: 0 },
      { groupNumber: 1, player: p2, played: 0, wins: 0, legsFor: 0, legsAgainst: 0 },
    ];

    const matches: MatchRow[] = [
      mockMatch('m1', 'p1', 'p2', 2, 1, 'in_progress', null, 'board-2'),
    ];

    const matrix = buildGroupMatrix(standings, matches, 1);
    const p1Row = matrix.rows[0];

    expect(p1Row.cells[1].status).toBe('in_progress');
    expect(p1Row.cells[1].myLegsWon).toBe(2);
    expect(p1Row.cells[1].opponentLegsWon).toBe(1);
    expect(p1Row.cells[1].boardId).toBe('board-2');
  });

  it('marks non-qualifiers as isWildcardZone when their ID is in wildcardPlayerIds', () => {
    const p1 = mockPlayer('p1', 'Alice', 1);
    const p2 = mockPlayer('p2', 'Bob', 2);
    const p3 = mockPlayer('p3', 'Charlie', 3);

    const standings: GroupStanding[] = [
      { groupNumber: 1, player: p1, played: 2, wins: 2, legsFor: 4, legsAgainst: 0 },
      { groupNumber: 1, player: p2, played: 2, wins: 1, legsFor: 2, legsAgainst: 2 },
      { groupNumber: 1, player: p3, played: 2, wins: 0, legsFor: 0, legsAgainst: 4 },
    ];

    const wildcardIds = new Set(['p3']);
    // qualifiersPerGroup = 2 (p1 and p2 qualify). p3 is 3rd, not qualifying, but in wildcardIds
    const matrix = buildGroupMatrix(standings, [], 2, wildcardIds);

    expect(matrix.rows[0].isQualifying).toBe(true);
    expect(matrix.rows[0].isWildcardZone).toBe(false);

    expect(matrix.rows[1].isQualifying).toBe(true);
    expect(matrix.rows[1].isWildcardZone).toBe(false);

    expect(matrix.rows[2].isQualifying).toBe(false);
    expect(matrix.rows[2].isWildcardZone).toBe(true);
  });

  it('assigns deterministic summoning order numbers to incoming group matches in matrix cells', () => {
    const p1 = mockPlayer('p1', 'Alice', 1);
    const p2 = mockPlayer('p2', 'Bob', 2);
    const p3 = mockPlayer('p3', 'Charlie', 3);
    const p4 = mockPlayer('p4', 'Dave', 4);

    const standings: GroupStanding[] = [
      { groupNumber: 1, player: p1, played: 0, wins: 0, legsFor: 0, legsAgainst: 0 },
      { groupNumber: 1, player: p2, played: 0, wins: 0, legsFor: 0, legsAgainst: 0 },
      { groupNumber: 1, player: p3, played: 0, wins: 0, legsFor: 0, legsAgainst: 0 },
      { groupNumber: 1, player: p4, played: 0, wins: 0, legsFor: 0, legsAgainst: 0 },
    ];

    // Standard 6 matches in a 4-player group
    const matches: MatchRow[] = [
      matchRow({ id: 'm1', group_number: 1, round: 1, match_order: 1, player1_id: 'p1', player2_id: 'p4', status: 'pending' }),
      matchRow({ id: 'm2', group_number: 1, round: 1, match_order: 2, player1_id: 'p2', player2_id: 'p3', status: 'pending' }),
      matchRow({ id: 'm3', group_number: 1, round: 2, match_order: 3, player1_id: 'p1', player2_id: 'p3', status: 'pending' }),
      matchRow({ id: 'm4', group_number: 1, round: 2, match_order: 4, player1_id: 'p2', player2_id: 'p4', status: 'pending' }),
      matchRow({ id: 'm5', group_number: 1, round: 3, match_order: 5, player1_id: 'p1', player2_id: 'p2', status: 'pending' }),
      matchRow({ id: 'm6', group_number: 1, round: 3, match_order: 6, player1_id: 'p3', player2_id: 'p4', status: 'pending' }),
    ];

    const matrix = buildGroupMatrix(standings, matches, 2);

    // Players are Alice (0), Bob (1), Charlie (2), Dave (3)
    const aliceRow = matrix.rows[0];
    const bobRow = matrix.rows[1];
    const charlieRow = matrix.rows[2];
    const daveRow = matrix.rows[3];

    // Alice vs Dave is match #1
    expect(aliceRow.cells[3].matchOrder).toBe(1);
    expect(daveRow.cells[0].matchOrder).toBe(1);

    // Bob vs Charlie is match #2
    expect(bobRow.cells[2].matchOrder).toBe(2);
    expect(charlieRow.cells[1].matchOrder).toBe(2);

    // Alice vs Charlie is match #3
    expect(aliceRow.cells[2].matchOrder).toBe(3);
    expect(charlieRow.cells[0].matchOrder).toBe(3);

    // Bob vs Dave is match #4
    expect(bobRow.cells[3].matchOrder).toBe(4);
    expect(daveRow.cells[1].matchOrder).toBe(4);

    // Alice vs Bob is match #5
    expect(aliceRow.cells[1].matchOrder).toBe(5);
    expect(bobRow.cells[0].matchOrder).toBe(5);

    // Charlie vs Dave is match #6
    expect(charlieRow.cells[3].matchOrder).toBe(6);
    expect(daveRow.cells[2].matchOrder).toBe(6);

    // Diagonal self-match is always null
    expect(aliceRow.cells[0].matchOrder).toBeNull();
    expect(bobRow.cells[1].matchOrder).toBeNull();
    expect(charlieRow.cells[2].matchOrder).toBeNull();
    expect(daveRow.cells[3].matchOrder).toBeNull();
  });

  it('scopes group match order to 1..M for each group independently', () => {
    const p1 = mockPlayer('p1', 'Alice', 1);
    const p2 = mockPlayer('p2', 'Bob', 2);

    const standingsGroup2: GroupStanding[] = [
      { groupNumber: 2, player: p1, played: 0, wins: 0, legsFor: 0, legsAgainst: 0 },
      { groupNumber: 2, player: p2, played: 0, wins: 0, legsFor: 0, legsAgainst: 0 },
    ];

    // Matches with global match_order starting from 7 (e.g. Group B matches)
    const matches: MatchRow[] = [
      matchRow({ id: 'm7', group_number: 2, round: 1, match_order: 7, player1_id: 'p1', player2_id: 'p2', status: 'pending' }),
    ];

    const matrix = buildGroupMatrix(standingsGroup2, matches, 1);
    // Should be match #1 within Group 2
    expect(matrix.rows[0].cells[1].matchOrder).toBe(1);
    expect(matrix.rows[1].cells[0].matchOrder).toBe(1);
  });

  it('correctly populates walkover cells with official shutout score and isWalkover flag', () => {
    const p1 = mockPlayer('p1', 'Alice', 1);
    const p2 = mockPlayer('p2', 'Bob', 2);

    const standings: GroupStanding[] = [
      { groupNumber: 1, player: p1, played: 1, wins: 1, legsFor: 3, legsAgainst: 0, points: 1 },
      { groupNumber: 1, player: p2, played: 1, wins: 0, legsFor: 0, legsAgainst: 3, points: 0 },
    ];

    // In DB walkover might have been recorded as 0:0, but legs_to_win was 3
    const matches: MatchRow[] = [
      matchRow({
        id: 'm1',
        group_number: 1,
        player1_id: 'p1',
        player2_id: 'p2',
        player1_legs_won: 0,
        player2_legs_won: 0,
        status: 'walkover',
        winner_id: 'p1',
        legs_to_win: 3,
      }),
    ];

    const matrix = buildGroupMatrix(standings, matches, 1);
    const aliceRow = matrix.rows[0];
    const bobRow = matrix.rows[1];

    // Alice vs Bob cell
    const aliceVsBob = aliceRow.cells[1];
    expect(aliceVsBob.isDiagonal).toBe(false);
    expect(aliceVsBob.isWinner).toBe(true);
    expect(aliceVsBob.isWalkover).toBe(true);
    expect(aliceVsBob.myLegsWon).toBe(3);
    expect(aliceVsBob.opponentLegsWon).toBe(0);

    // Bob vs Alice cell
    const bobVsAlice = bobRow.cells[0];
    expect(bobVsAlice.isDiagonal).toBe(false);
    expect(bobVsAlice.isWinner).toBe(false);
    expect(bobVsAlice.isWalkover).toBe(true);
    expect(bobVsAlice.myLegsWon).toBe(0);
    expect(bobVsAlice.opponentLegsWon).toBe(3);

    // Points and standings stats
    expect(aliceRow.points).toBe(1);
    expect(aliceRow.legDifference).toBe(3);
    expect(bobRow.points).toBe(0);
    expect(bobRow.legDifference).toBe(-3);
  });

  it('correctly associates 3-dart averages to cells and computes aggregate group averages', () => {
    const p1 = mockPlayer('p1', 'Alice', 1);
    const p2 = mockPlayer('p2', 'Bob', 2);
    const p3 = mockPlayer('p3', 'Charlie', 3);

    const standings: GroupStanding[] = [
      { groupNumber: 1, player: p1, played: 2, wins: 2, legsFor: 6, legsAgainst: 1 },
      { groupNumber: 1, player: p2, played: 2, wins: 1, legsFor: 4, legsAgainst: 4 },
      { groupNumber: 1, player: p3, played: 2, wins: 0, legsFor: 1, legsAgainst: 6 },
    ];

    const matches: MatchRow[] = [
      // Alice vs Bob (completed): Alice 65.4, Bob 58.2
      mockMatch('m1', 'p1', 'p2', 3, 1, 'completed', 'p1', null, 65.4, 58.2),
      // Alice vs Charlie (completed): Alice 70.0, Charlie 50.0
      mockMatch('m2', 'p1', 'p3', 3, 0, 'completed', 'p1', null, 70.0, 50.0),
      // Bob vs Charlie (in_progress): Bob 61.0, Charlie 55.4
      mockMatch('m3', 'p2', 'p3', 2, 1, 'in_progress', null, 'b1', 61.0, 55.4),
    ];

    const matrix = buildGroupMatrix(standings, matches, 2);

    const aliceRow = matrix.rows.find((r) => r.player.id === 'p1')!;
    const bobRow = matrix.rows.find((r) => r.player.id === 'p2')!;
    const charlieRow = matrix.rows.find((r) => r.player.id === 'p3')!;

    // Alice row cell averages (row player gets their own average)
    // Alice vs Bob (cell 1)
    expect(aliceRow.cells[1].myAverage).toBe(65.4);
    expect(aliceRow.cells[1].opponentAverage).toBe(58.2);
    // Alice vs Charlie (cell 2)
    expect(aliceRow.cells[2].myAverage).toBe(70.0);
    expect(aliceRow.cells[2].opponentAverage).toBe(50.0);

    // Bob row cell averages
    // Bob vs Alice (cell 0)
    expect(bobRow.cells[0].myAverage).toBe(58.2);
    expect(bobRow.cells[0].opponentAverage).toBe(65.4);
    // Bob vs Charlie (in_progress cell 2)
    expect(bobRow.cells[2].myAverage).toBe(61.0);
    expect(bobRow.cells[2].opponentAverage).toBe(55.4);

    // Charlie row cell averages
    // Charlie vs Alice (cell 0)
    expect(charlieRow.cells[0].myAverage).toBe(50.0);
    expect(charlieRow.cells[0].opponentAverage).toBe(70.0);
    // Charlie vs Bob (in_progress cell 1)
    expect(charlieRow.cells[1].myAverage).toBe(55.4);
    expect(charlieRow.cells[1].opponentAverage).toBe(61.0);

    // Aggregate whole group 3-dart averages
    // Alice: (65.4 + 70.0) / 2 = 67.7
    expect(aliceRow.threeDartAvg).toBe(67.7);
    // Bob: (58.2 + 61.0) / 2 = 59.6
    expect(bobRow.threeDartAvg).toBe(59.6);
    // Charlie: (50.0 + 55.4) / 2 = 52.7
    expect(charlieRow.threeDartAvg).toBe(52.7);
  });

  it('omits group average when no match averages are recorded', () => {
    const p1 = mockPlayer('p1', 'Alice', 1);
    const p2 = mockPlayer('p2', 'Bob', 2);

    const standings: GroupStanding[] = [
      { groupNumber: 1, player: p1, played: 1, wins: 1, legsFor: 3, legsAgainst: 0 },
      { groupNumber: 1, player: p2, played: 1, wins: 0, legsFor: 0, legsAgainst: 3 },
    ];

    const matches: MatchRow[] = [
      mockMatch('m1', 'p1', 'p2', 3, 0, 'completed', 'p1', null, null, null),
    ];

    const matrix = buildGroupMatrix(standings, matches, 1);
    expect(matrix.rows[0].threeDartAvg).toBeNull();
    expect(matrix.rows[0].cells[1].myAverage).toBeNull();
  });

  it('ranks tiebreaker winner higher in crosstable when regular group stats are tied', () => {
    const p1 = mockPlayer('p1', 'Alice', 1);
    const p2 = mockPlayer('p2', 'Bob', 2);

    const standings: GroupStanding[] = [
      { groupNumber: 1, player: p1, played: 2, wins: 1, legsFor: 3, legsAgainst: 3 },
      { groupNumber: 1, player: p2, played: 2, wins: 1, legsFor: 2, legsAgainst: 2 },
    ];

    const tiebreakMatch = {
      ...mockMatch('tb1', 'p1', 'p2', 0, 1, 'completed', 'p2', null, null, null),
      is_tiebreaker: true,
      group_number: 1,
    };

    const matrix = buildGroupMatrix(standings, [tiebreakMatch], 1);
    expect(matrix.rows[0].player.id).toBe('p2');
    expect(matrix.rows[1].player.id).toBe('p1');
  });
});
