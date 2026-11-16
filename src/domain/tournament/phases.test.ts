import { describe, expect, it } from 'vitest';
import {
  createDefaultTournamentPhases,
  createTournamentPhase,
  getEliminationRounds,
  getGroupDistribution,
  isDefaultPhaseName,
  parseTournamentPhases,
  recommendGroupCount,
  resolvePhaseSemanticName,
  serializeTournamentPhases,
} from './phases';

describe('recommendGroupCount', () => {
  it('uses a single group for tiny fields', () => {
    expect(recommendGroupCount(0)).toBe(1);
    expect(recommendGroupCount(3)).toBe(1);
  });

  it('scales with player count and never exceeds half the players', () => {
    expect(recommendGroupCount(16)).toBe(4);
    expect(recommendGroupCount(4)).toBe(1);
  });
});

describe('createDefaultTournamentPhases', () => {
  it('appends a knockout phase after group formats', () => {
    const phases = createDefaultTournamentPhases('groups', 16);
    expect(phases.map((p) => p.format)).toEqual(['groups', 'single_elimination']);
  });

  it('returns a single phase for knockout formats', () => {
    expect(createDefaultTournamentPhases('single_elimination', 8)).toHaveLength(1);
  });
});

describe('phase (de)serialization', () => {
  it('round-trips phases', () => {
    const phases = createDefaultTournamentPhases('groups', 16);
    expect(parseTournamentPhases(serializeTournamentPhases(phases))).toEqual(phases);
  });

  it('round-trips phases with wildcardCount and manualAdvancementReview', () => {
    const phases = createDefaultTournamentPhases('groups', 16);
    phases[0].wildcardCount = 2;
    phases[0].manualAdvancementReview = true;
    const roundTripped = parseTournamentPhases(serializeTournamentPhases(phases));
    expect(roundTripped[0].wildcardCount).toBe(2);
    expect(roundTripped[0].manualAdvancementReview).toBe(true);
  });

  it('round-trips phases with hasThirdPlaceMatch', () => {
    const phases = createDefaultTournamentPhases('single_elimination', 8);
    expect(phases[0].hasThirdPlaceMatch).toBe(true);
    phases[0].hasThirdPlaceMatch = false;
    const roundTripped = parseTournamentPhases(serializeTournamentPhases(phases));
    expect(roundTripped[0].hasThirdPlaceMatch).toBe(false);
  });

  it('returns an empty list for invalid input', () => {
    expect(parseTournamentPhases(null)).toEqual([]);
    expect(parseTournamentPhases({} as never)).toEqual([]);
    expect(parseTournamentPhases('invalid-json')).toEqual([]);
  });

  it('parses valid stringified JSON array', () => {
    const phases = createDefaultTournamentPhases('groups', 16);
    const jsonStr = JSON.stringify(serializeTournamentPhases(phases));
    expect(parseTournamentPhases(jsonStr)).toEqual(phases);
  });
});

describe('isDefaultPhaseName & resolvePhaseSemanticName', () => {
  it('identifies Polish and English default phase names correctly', () => {
    expect(isDefaultPhaseName('Pojedyncza eliminacja (Pucharowy)', 'single_elimination')).toBe(true);
    expect(isDefaultPhaseName('Pojedyncza eliminacja', 'single_elimination')).toBe(true);
    expect(isDefaultPhaseName('Single elimination', 'single_elimination')).toBe(true);
    expect(isDefaultPhaseName('Single Elimination', 'single_elimination')).toBe(true);
    expect(isDefaultPhaseName('Single elimination 1', 'single_elimination')).toBe(true);
    expect(isDefaultPhaseName('Faza grupowa', 'groups')).toBe(true);
    expect(isDefaultPhaseName('Groups Stage', 'groups')).toBe(true);
    expect(isDefaultPhaseName('Każdy z każdym (Grupowy)', 'round_robin')).toBe(true);
    expect(isDefaultPhaseName('Podwójna eliminacja', 'double_elimination')).toBe(true);
    expect(isDefaultPhaseName('', 'single_elimination')).toBe(true);
    expect(isDefaultPhaseName(null, 'single_elimination')).toBe(true);

    // Custom names must NOT be flagged as default
    expect(isDefaultPhaseName('Puchar Prezesa', 'single_elimination')).toBe(false);
    expect(isDefaultPhaseName('Gold Bracket', 'single_elimination')).toBe(false);
    expect(isDefaultPhaseName('Friday League Top 8', 'single_elimination')).toBe(false);
  });

  it('resolves semantic name correctly for localization', () => {
    // Null or undefined phase safely resolves to default
    expect(resolvePhaseSemanticName(null)).toEqual({
      kind: 'format',
      format: 'single_elimination',
    });
    expect(resolvePhaseSemanticName(undefined)).toEqual({
      kind: 'format',
      format: 'single_elimination',
    });

    // Default Polish phase name stored in DB resolves to semantic format key
    expect(
      resolvePhaseSemanticName({
        name: 'Pojedyncza eliminacja (Pucharowy)',
        format: 'single_elimination',
      })
    ).toEqual({
      kind: 'format',
      format: 'single_elimination',
      number: undefined,
    });

    // Default with number
    expect(
      resolvePhaseSemanticName({
        name: 'Single elimination 2',
        format: 'single_elimination',
      })
    ).toEqual({
      kind: 'format',
      format: 'single_elimination',
      number: 2,
    });

    // Generic phase number
    expect(
      resolvePhaseSemanticName({
        name: 'Phase 2',
        format: 'single_elimination',
      })
    ).toEqual({
      kind: 'phase',
      number: 2,
    });
    expect(
      resolvePhaseSemanticName({
        name: 'Faza 3',
        format: 'groups',
      })
    ).toEqual({
      kind: 'phase',
      number: 3,
    });

    // Custom user name
    expect(
      resolvePhaseSemanticName({
        name: 'Championship Playoff',
        format: 'single_elimination',
      })
    ).toEqual({
      kind: 'custom',
      name: 'Championship Playoff',
    });
  });
});

describe('getGroupDistribution', () => {
  it('divides evenly when player count is a multiple of group count', () => {
    const dist = getGroupDistribution(16, 4, 2, false);
    expect(dist.groupSizes).toEqual([4, 4, 4, 4]);
    expect(dist.largerGroupsCount).toBe(0);
    expect(dist.totalQualifiers).toBe(8);
  });

  it('allocates larger groups when uneven and honors extraQualifierForLargerGroups', () => {
    // 17 players, 4 groups: one group of 5, three groups of 4
    const normal = getGroupDistribution(17, 4, 2, false);
    expect(normal.groupSizes).toEqual([5, 4, 4, 4]);
    expect(normal.largerGroupsCount).toBe(1);
    expect(normal.largerSize).toBe(5);
    expect(normal.smallerSize).toBe(4);
    expect(normal.totalQualifiers).toBe(8);

    const withExtra = getGroupDistribution(17, 4, 2, true);
    expect(withExtra.totalQualifiers).toBe(9); // 3 from the 5-player group + 2*3 = 9
  });

  it('handles multiple larger groups correctly', () => {
    // 14 players, 4 groups: 4, 4, 3, 3 -> two groups of 4, two groups of 3
    const withExtra = getGroupDistribution(14, 4, 2, true);
    expect(withExtra.groupSizes).toEqual([4, 4, 3, 3]);
    expect(withExtra.largerGroupsCount).toBe(2);
    // groups of 4 get 2 + 1 = 3 qualifiers; groups of 3 get 2 qualifiers
    // Total = 3 + 3 + 2 + 2 = 10 qualifiers
    expect(withExtra.totalQualifiers).toBe(10);
  });
});

describe('getEliminationRounds', () => {
  it('generates rounds for 8 players: QF, SF, Final', () => {
    const rounds = getEliminationRounds(8);
    expect(rounds).toHaveLength(3);
    expect(rounds[0].roundTitleKey).toBe('quarterfinals');
    expect(rounds[1].roundTitleKey).toBe('semifinals');
    expect(rounds[2].roundTitleKey).toBe('final');
  });

  it('generates rounds for 16 players: R1, QF, SF, Final', () => {
    const rounds = getEliminationRounds(16);
    expect(rounds).toHaveLength(4);
    expect(rounds[0].roundTitleKey).toBe('round1');
    expect(rounds[1].roundTitleKey).toBe('quarterfinals');
    expect(rounds[2].roundTitleKey).toBe('semifinals');
    expect(rounds[3].roundTitleKey).toBe('final');
  });
});

describe('advanced phase fields serialization and validation', () => {
  it('round-trips extraQualifierForLargerGroups, roundLegsToWin and roundGameModes', () => {
    const phases = [
      {
        ...createDefaultTournamentPhases('groups', 17)[0],
        extraQualifierForLargerGroups: true,
      },
      {
        ...createDefaultTournamentPhases('groups', 17)[1],
        legsToWin: 3,
        roundLegsToWin: { 1: 3, 2: 4, 3: 5 },
        roundGameModes: { 3: '701' },
      },
    ];

    const serialized = serializeTournamentPhases(phases);
    const parsed = parseTournamentPhases(serialized);
    expect(parsed[0].extraQualifierForLargerGroups).toBe(true);
    expect(parsed[1].roundLegsToWin).toEqual({ 1: 3, 2: 4, 3: 5 });
    expect(parsed[1].roundGameModes).toEqual({ 3: '701' });
  });

  it('round-trips singleEliminationCutoff for double elimination', () => {
    const dePhase = createTournamentPhase('double_elimination', 16, 0);
    expect(dePhase.singleEliminationCutoff).toBe(true);

    const serializedDefault = serializeTournamentPhases([dePhase]);
    const parsedDefault = parseTournamentPhases(serializedDefault);
    expect(parsedDefault[0].singleEliminationCutoff).toBe(true);

    const dePhaseFalse = { ...dePhase, singleEliminationCutoff: false };
    const serializedFalse = serializeTournamentPhases([dePhaseFalse]);
    const parsedFalse = parseTournamentPhases(serializedFalse);
    expect(parsedFalse[0].singleEliminationCutoff).toBe(false);
  });
});
