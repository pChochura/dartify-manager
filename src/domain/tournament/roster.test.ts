import { describe, expect, it } from 'vitest';
import {
  canStartDoublesTournament,
  computeRosterStats,
  generatePairNickname,
  planPairSoloPlayers,
  planRandomlyPairSoloPlayers,
  type RosterPlayerItem,
} from './roster';

describe('doubles roster domain', () => {
  it('generates pair nicknames with fallback or custom names', () => {
    expect(generatePairNickname('Alice', 'Bob')).toBe('Alice / Bob');
    expect(generatePairNickname('Alice', 'Bob', 'The Bulls')).toBe('The Bulls');
    expect(generatePairNickname('Alice', 'Bob', '   ')).toBe('Alice / Bob');
  });

  it('plans pairing of two solo players into one complete pair', () => {
    const solo1: RosterPlayerItem = {
      id: 'p1',
      nickname: 'Alice',
      team_player1_name: 'Alice',
      is_unpaired: true,
      user_id: 'u1',
    };
    const solo2: RosterPlayerItem = {
      id: 'p2',
      nickname: 'Bob',
      team_player1_name: 'Bob',
      is_unpaired: true,
      user_id: 'u2',
    };

    const result = planPairSoloPlayers(solo1, solo2, 'Dream Team');
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.removedId).toBe('p2');
    expect(result.value.mergedRow).toMatchObject({
      nickname: 'Dream Team',
      team_name: 'Dream Team',
      team_player1_name: 'Alice',
      team_player2_name: 'Bob',
      team_player1_user_id: 'u1',
      team_player2_user_id: 'u2',
      is_unpaired: false,
    });
  });

  it('randomly pairs solo players and isolates odd remainder', () => {
    const soloPlayers: RosterPlayerItem[] = [
      { id: 'p1', nickname: 'Alice', is_unpaired: true },
      { id: 'p2', nickname: 'Bob', is_unpaired: true },
      { id: 'p3', nickname: 'Charlie', is_unpaired: true },
    ];

    // Predictable pseudo-random
    const plan = planRandomlyPairSoloPlayers(soloPlayers, () => 0.5);
    expect(plan.pairsToMerge.length).toBe(1);
    expect(plan.unpairedRemaining.length).toBe(1);
  });

  it('validates whether a doubles tournament can start', () => {
    const withUnpaired: RosterPlayerItem[] = [
      { id: 'pair1', nickname: 'A/B', is_unpaired: false },
      { id: 'pair2', nickname: 'C/D', is_unpaired: false },
      { id: 'solo1', nickname: 'E', is_unpaired: true },
    ];
    expect(canStartDoublesTournament(withUnpaired).ok).toBe(false);

    const validPairs: RosterPlayerItem[] = [
      { id: 'pair1', nickname: 'A/B', is_unpaired: false },
      { id: 'pair2', nickname: 'C/D', is_unpaired: false },
    ];
    expect(canStartDoublesTournament(validPairs).ok).toBe(true);

    const onlyOnePair: RosterPlayerItem[] = [
      { id: 'pair1', nickname: 'A/B', is_unpaired: false },
    ];
    expect(canStartDoublesTournament(onlyOnePair).ok).toBe(false);

    // In pairs_only mode, unpaired solo players do not block starting if pairs exist
    expect(canStartDoublesTournament(withUnpaired, 'pairs_only').ok).toBe(true);
  });

  it('limits pairsToMerge in planRandomlyPairSoloPlayers when maxPairsToForm is specified', () => {
    const soloPlayers: RosterPlayerItem[] = [
      { id: 'p1', nickname: 'Alice', is_unpaired: true },
      { id: 'p2', nickname: 'Bob', is_unpaired: true },
      { id: 'p3', nickname: 'Charlie', is_unpaired: true },
      { id: 'p4', nickname: 'Dave', is_unpaired: true },
      { id: 'p5', nickname: 'Eve', is_unpaired: true },
      { id: 'p6', nickname: 'Frank', is_unpaired: true },
    ];

    // Max 2 pairs to form (filling 2 missing teams)
    const plan = planRandomlyPairSoloPlayers(soloPlayers, () => 0.5, 2);
    expect(plan.pairsToMerge.length).toBe(2);
    expect(plan.unpairedRemaining.length).toBe(2);
  });

  it('does not count single players check-ins to the teams limit in pairs_only mode', () => {
    const players: RosterPlayerItem[] = [
      // 2 confirmed complete teams
      { id: 'pair1', nickname: 'Team A', is_unpaired: false, check_in_status: 'confirmed' },
      { id: 'pair2', nickname: 'Team B', is_unpaired: false, check_in_status: 'confirmed' },
      // 1 registered (unconfirmed) complete team
      { id: 'pair3', nickname: 'Team C', is_unpaired: false, check_in_status: 'registered' },
      // 4 confirmed single players
      { id: 'solo1', nickname: 'Solo 1', is_unpaired: true, check_in_status: 'confirmed' },
      { id: 'solo2', nickname: 'Solo 2', is_unpaired: true, check_in_status: 'confirmed' },
      { id: 'solo3', nickname: 'Solo 3', is_unpaired: true, check_in_status: 'confirmed' },
      { id: 'solo4', nickname: 'Solo 4', is_unpaired: true, check_in_status: 'confirmed' },
    ];

    const maxTeams = 4;
    const stats = computeRosterStats(players, maxTeams, 'doubles', 'pairs_only');

    // Only complete teams count towards the teams limit:
    expect(stats.total).toBe(3); // 3 complete teams
    expect(stats.confirmed).toBe(2); // Only Team A and Team B confirmed; solo check-ins NOT counted
    expect(stats.registered).toBe(1); // Team C
    expect(stats.remainingSlots).toBe(1); // 4 - 3 complete teams = 1 slot left
    expect(stats.isFull).toBe(false);
    expect(stats.missingTeamsCount).toBe(2); // 4 - 2 confirmed teams = 2 missing teams
    expect(stats.confirmedSoloCount).toBe(4); // 4 solo players checked in
    expect(stats.unpairedCount).toBe(4);
    expect(stats.canStart).toBe(true);
  });
});
