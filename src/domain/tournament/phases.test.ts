import { describe, expect, it } from 'vitest';
import {
  createDefaultTournamentPhases,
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

  it('returns an empty list for invalid input', () => {
    expect(parseTournamentPhases(null)).toEqual([]);
    expect(parseTournamentPhases({} as never)).toEqual([]);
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
