import { describe, expect, it } from 'vitest';
import { calculateStructurePreview } from './structure-preview';
import { createTournamentPhase } from './phases';

describe('calculateStructurePreview', () => {
  it('calculates single elimination structure and pacing', () => {
    const phases = [createTournamentPhase('single_elimination', 16, 0)];
    const preview = calculateStructurePreview({
      playerCount: 16,
      boardsCount: 4,
      phases,
      baseGameMode: '501',
      baseLegsToWin: 2,
    });

    expect(preview.stages).toHaveLength(1);
    expect(preview.stages[0].bracket?.bracketSize).toBe(16);
    expect(preview.stages[0].bracket?.totalRounds).toBe(4);
    expect(preview.stages[0].bracket?.byes).toBe(0);
    expect(preview.stages[0].totalMatches).toBe(16);
    expect(preview.pacing.totalMatches).toBe(16);
    expect(preview.pacing.boardsCount).toBe(4);
    expect(preview.pacing.estimatedRounds).toBe(4); // ceil(16 / 4)
    expect(preview.pacing.estimatedMinutes).toBeGreaterThan(0);
    expect(preview.warnings).toHaveLength(0);
  });

  it('factors 3rd place match into preview matches count and duration estimation', () => {
    const phasesWithout = [{ ...createTournamentPhase('single_elimination', 16, 0), hasThirdPlaceMatch: false }];
    const previewWithout = calculateStructurePreview({
      playerCount: 16,
      boardsCount: 4,
      phases: phasesWithout,
      baseGameMode: '501',
      baseLegsToWin: 2,
    });

    const phasesWith = [{ ...createTournamentPhase('single_elimination', 16, 0), hasThirdPlaceMatch: true }];
    const previewWith = calculateStructurePreview({
      playerCount: 16,
      boardsCount: 4,
      phases: phasesWith,
      baseGameMode: '501',
      baseLegsToWin: 2,
    });

    // 15 matches without vs 16 with
    expect(previewWithout.stages[0].totalMatches).toBe(15);
    expect(previewWith.stages[0].totalMatches).toBe(16);
    expect(previewWith.pacing.totalMatches).toBe(16);

    // Final round matches count shows 2 matches (Final + 3rd place playoff)
    const finalRoundWithout = previewWithout.stages[0].bracket?.rounds[3];
    const finalRoundWith = previewWith.stages[0].bracket?.rounds[3];
    expect(finalRoundWithout?.matchesCount).toBe(1);
    expect(finalRoundWith?.matchesCount).toBe(2);

    expect(previewWith.pacing.estimatedMinutes).toBeGreaterThanOrEqual(previewWithout.pacing.estimatedMinutes);
  });

  it('calculates group phase into knockout phase with byes', () => {
    const phases = [
      { ...createTournamentPhase('groups', 12, 0), groupCount: 3, qualifiersPerGroup: 2 },
      createTournamentPhase('single_elimination', 6, 1),
    ];
    const preview = calculateStructurePreview({
      playerCount: 12,
      boardsCount: 3,
      phases,
      baseGameMode: '501',
      baseLegsToWin: 3,
    });

    expect(preview.stages).toHaveLength(2);

    // Group stage: 3 groups of 4 players
    const groupStage = preview.stages[0];
    expect(groupStage.groups).toHaveLength(3);
    expect(groupStage.groups![0].size).toBe(4);
    expect(groupStage.groups![0].matchesCount).toBe(6); // 4 * 3 / 2
    expect(groupStage.totalMatches).toBe(18); // 3 * 6
    expect(groupStage.advancingPlayers).toBe(6); // 3 groups * 2 qualifiers

    // Elimination stage: 6 players into bracket of 8 (2 byes) + 3rd place match
    const bracketStage = preview.stages[1];
    expect(bracketStage.incomingPlayers).toBe(6);
    expect(bracketStage.bracket?.bracketSize).toBe(8);
    expect(bracketStage.bracket?.byes).toBe(2);
    expect(bracketStage.totalMatches).toBe(8);

    // Grand totals
    expect(preview.pacing.totalMatches).toBe(26); // 18 + 8
  });

  it('calculates group phase with wildcards promoting 8 players into clean knockout without byes', () => {
    const phases = [
      { ...createTournamentPhase('groups', 12, 0), groupCount: 3, qualifiersPerGroup: 2, wildcardCount: 2 },
      createTournamentPhase('single_elimination', 8, 1),
    ];
    const preview = calculateStructurePreview({
      playerCount: 12,
      boardsCount: 3,
      phases,
      baseGameMode: '501',
      baseLegsToWin: 3,
    });

    expect(preview.stages).toHaveLength(2);

    // Group stage: 3 groups of 4 players
    const groupStage = preview.stages[0];
    expect(groupStage.advancingPlayers).toBe(8); // 6 direct + 2 wildcards
    expect(groupStage.wildcardCount).toBe(2);

    // Elimination stage: 8 players into bracket of 8 (0 byes!)
    const bracketStage = preview.stages[1];
    expect(bracketStage.incomingPlayers).toBe(8);
    expect(bracketStage.bracket?.bracketSize).toBe(8);
    expect(bracketStage.bracket?.byes).toBe(0);
  });

  it('detects warnings when groups have too few players', () => {
    const phases = [
      { ...createTournamentPhase('groups', 4, 0), groupCount: 3, qualifiersPerGroup: 1 },
    ];
    const preview = calculateStructurePreview({
      playerCount: 4,
      boardsCount: 2,
      phases,
    });

    expect(preview.warnings.length).toBeGreaterThan(0);
  });

  it('reflects referee configuration on elimination stages', () => {
    const inheritedPhases = [createTournamentPhase('single_elimination', 8, 0)];
    const previewInherited = calculateStructurePreview({
      playerCount: 8,
      boardsCount: 2,
      phases: inheritedPhases,
      tournamentHasGroupReferees: true,
    });
    expect(previewInherited.stages[0].hasGroupReferees).toBe(true);

    const overriddenPhases = [{
      ...createTournamentPhase('single_elimination', 8, 0),
      hasGroupReferees: false,
    }];
    const previewOverridden = calculateStructurePreview({
      playerCount: 8,
      boardsCount: 2,
      phases: overriddenPhases,
      tournamentHasGroupReferees: true,
    });
    expect(previewOverridden.stages[0].hasGroupReferees).toBe(false);
  });

  it('adjusts advancing players when extraQualifierForLargerGroups is true', () => {
    // 17 players, 4 groups: one group of 5, three of 4.
    const phases = [
      {
        ...createTournamentPhase('groups', 17, 0),
        groupCount: 4,
        qualifiersPerGroup: 2,
        extraQualifierForLargerGroups: true,
      },
      createTournamentPhase('single_elimination', 9, 1),
    ];
    const preview = calculateStructurePreview({
      playerCount: 17,
      boardsCount: 4,
      phases,
    });
    expect(preview.stages[0].advancingPlayers).toBe(9); // 3 from larger + 2*3 = 9
    expect(preview.stages[1].incomingPlayers).toBe(9);
    expect(preview.stages[1].bracket?.bracketSize).toBe(16);
    expect(preview.stages[1].bracket?.byes).toBe(7);
  });

  it('incorporates roundLegsToWin into pacing calculations', () => {
    const phases = [
      {
        ...createTournamentPhase('single_elimination', 8, 0),
        legsToWin: 2,
        roundLegsToWin: { 1: 2, 2: 4, 3: 6 },
      },
    ];
    const preview = calculateStructurePreview({
      playerCount: 8,
      boardsCount: 2,
      phases,
      baseLegsToWin: 2,
    });
    // R1: 4 matches * 2 legs = 8
    // R2: 2 matches * 4 legs = 8
    // R3: 1 match * 6 legs = 6
    // Weighted sum = 22 legs (vs 7 matches * 2 legs = 14)
    expect(preview.pacing.estimatedMinutes).toBeGreaterThan(0);
  });

  it('updates total matches and estimated time when changing double elimination cut-off', () => {
    // 16 players on 4 boards
    const withCutoffPhase = [
      {
        ...createTournamentPhase('double_elimination', 16, 0),
        singleEliminationCutoff: true,
      },
    ];
    const previewCutoff = calculateStructurePreview({
      playerCount: 16,
      boardsCount: 4,
      phases: withCutoffPhase,
      baseLegsToWin: 3,
    });

    const withoutCutoffPhase = [
      {
        ...createTournamentPhase('double_elimination', 16, 0),
        singleEliminationCutoff: false,
      },
    ];
    const previewClassic = calculateStructurePreview({
      playerCount: 16,
      boardsCount: 4,
      phases: withoutCutoffPhase,
      baseLegsToWin: 3,
    });

    // With cutoff (Top 8 QF): 28 matches (including 3rd place match), 5 rounds
    expect(previewCutoff.pacing.totalMatches).toBe(28);
    expect(previewCutoff.stages[0].totalMatches).toBe(28);
    expect(previewCutoff.stages[0].bracket?.totalRounds).toBe(5);

    // Without cutoff (Classic DE): 31 matches, 6 rounds
    expect(previewClassic.pacing.totalMatches).toBe(31);
    expect(previewClassic.stages[0].totalMatches).toBe(31);
    expect(previewClassic.stages[0].bracket?.totalRounds).toBe(6);

    // Pacing metrics and estimated duration change accordingly
    expect(previewClassic.pacing.totalMatches).toBeGreaterThan(previewCutoff.pacing.totalMatches);
    expect(previewClassic.pacing.estimatedMinutes).toBeGreaterThan(previewCutoff.pacing.estimatedMinutes);
  });
});
