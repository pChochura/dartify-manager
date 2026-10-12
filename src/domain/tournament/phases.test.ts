import { describe, expect, it } from 'vitest';
import {
  createDefaultTournamentPhases,
  parseTournamentPhases,
  recommendGroupCount,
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
