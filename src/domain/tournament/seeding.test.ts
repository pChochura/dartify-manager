import { describe, expect, it } from 'vitest';
import {
  generateOrderedPlayers,
  generateFreshOrderedPlayers,
  stableAppendOrderedPlayers,
  parseDraftGenerationMode,
  shouldApplyDraftModeSelection,
  buildBracketDraftMatches,
  buildBracketDraftView,
  buildGroupDraft,
  formatGroupLetter,
  groupDraftToSnakeOrderedPlayers,
  movePlayerToGroup,
  swapDraftPlayers,
} from './seeding';
import { playerRow } from './test-fixtures';

describe('seeding and draft domain', () => {
  const p1 = playerRow('p1', { nickname: 'Alice', seed_number: 1, created_at: '2026-01-01T10:00:00Z' });
  const p2 = playerRow('p2', { nickname: 'Bob', seed_number: 2, created_at: '2026-01-01T10:05:00Z' });
  const p3 = playerRow('p3', { nickname: 'Charlie', seed_number: null, created_at: '2026-01-01T09:00:00Z' });
  const p4 = playerRow('p4', { nickname: 'Dave', seed_number: null, created_at: '2026-01-01T10:10:00Z' });
  const p5 = playerRow('p5', { nickname: 'Eve', seed_number: null, created_at: '2026-01-01T10:15:00Z' });

  describe('buildBracketDraftView', () => {
    it('cleanly separates direct BYEs to Round 2 from physical Round 1 matches without empty ghost slots', () => {
      // 5 players in bracket of 8 -> 3 BYEs (seeds 1, 2, 3), 1 R1 match (seeds 4 vs 5)
      const list = [p1, p2, p3, p4, p5];
      const view = buildBracketDraftView(8, list);

      expect(view.byes.length).toBe(3);
      expect(view.byes.map((b) => b.player.id)).toEqual(['p1', 'p2', 'p3']);
      expect(view.byes.map((b) => b.seedNumber)).toEqual([1, 2, 3]);

      expect(view.round1Matches.length).toBe(1);
      expect(view.round1Matches[0].matchNumber).toBe(1);
      expect(view.round1Matches[0].slot1.player.id).toBe('p4');
      expect(view.round1Matches[0].slot1.seedNumber).toBe(4);
      expect(view.round1Matches[0].slot2.player.id).toBe('p5');
      expect(view.round1Matches[0].slot2.seedNumber).toBe(5);
    });

    it('returns empty byes list for a clean power-of-two bracket', () => {
      const list = [p1, p2, p3, p4];
      const view = buildBracketDraftView(4, list);

      expect(view.byes.length).toBe(0);
      expect(view.round1Matches.length).toBe(2);
    });
  });

  describe('movePlayerToGroup', () => {
    it('moves a player to another group without swapping', () => {
      const groups = [
        { groupIndex: 0, groupLetter: 'A', players: [p1, p2, p3] },
        { groupIndex: 1, groupLetter: 'B', players: [p4] },
      ];

      const updated = movePlayerToGroup(groups, 'p2', 1);
      expect(updated[0].players.map((p) => p.id)).toEqual(['p1', 'p3']);
      expect(updated[1].players.map((p) => p.id)).toEqual(['p4', 'p2']);
    });
  });

  describe('generateOrderedPlayers', () => {
    it('orders by explicit seed then registration time in seeded mode', () => {
      const result = generateOrderedPlayers([p4, p3, p2, p1], 'seeded');
      expect(result.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    });

    it('orders strictly by registration time in registration mode', () => {
      const result = generateOrderedPlayers([p1, p2, p3, p4], 'registration');
      expect(result.map((p) => p.id)).toEqual(['p3', 'p1', 'p2', 'p4']);
    });

    it('shuffles players randomly in random mode', () => {
      // Deterministic pseudo-random that reverses
      const mockRandom = () => 0;
      const result = generateOrderedPlayers([p1, p2, p3], 'random', mockRandom);
      expect(result.length).toBe(3);
    });
  });

  describe('parseDraftGenerationMode', () => {
    it('returns valid modes and null for unknown values', () => {
      expect(parseDraftGenerationMode('seeded')).toBe('seeded');
      expect(parseDraftGenerationMode('random')).toBe('random');
      expect(parseDraftGenerationMode('registration')).toBe('registration');
      expect(parseDraftGenerationMode('invalid')).toBeNull();
      expect(parseDraftGenerationMode(undefined)).toBeNull();
      expect(parseDraftGenerationMode(null)).toBeNull();
    });
  });

  describe('shouldApplyDraftModeSelection', () => {
    it('always allows applying random mode even when already in random mode', () => {
      expect(shouldApplyDraftModeSelection('random', 'random', false)).toBe(true);
      expect(shouldApplyDraftModeSelection('seeded', 'random', false)).toBe(true);
      expect(shouldApplyDraftModeSelection('registration', 'random', false)).toBe(true);
    });

    it('ignores clicking the same non-random mode when there is no manual customization', () => {
      expect(shouldApplyDraftModeSelection('seeded', 'seeded', false)).toBe(false);
      expect(shouldApplyDraftModeSelection('registration', 'registration', false)).toBe(false);
    });

    it('allows re-applying the same mode when manual customization exists', () => {
      expect(shouldApplyDraftModeSelection('seeded', 'seeded', true)).toBe(true);
      expect(shouldApplyDraftModeSelection('registration', 'registration', true)).toBe(true);
    });
  });

  describe('generateFreshOrderedPlayers', () => {
    it('retries random shuffle if the first permutation matches currentOrderedIds', () => {
      // First call to random produces ['p1', 'p2'] (with random returning 0.99), second produces ['p2', 'p1'] (with random returning 0)
      let callCount = 0;
      const seqRandom = () => {
        callCount++;
        return callCount === 1 ? 0.99 : 0;
      };
      const result = generateFreshOrderedPlayers([p1, p2], 'random', ['p1', 'p2'], seqRandom);
      expect(result.map((p) => p.id)).toEqual(['p2', 'p1']);
      expect(callCount).toBe(2);
    });
  });

  describe('stableAppendOrderedPlayers', () => {
    it('preserves existing player positions and groups when new players join', () => {
      const existing = [p1, p2, p3];
      const p4 = playerRow('p4', { nickname: 'Dave' });
      const p5 = playerRow('p5', { nickname: 'Eve' });
      const newEligible = [p1, p2, p3, p4, p5];

      const result = stableAppendOrderedPlayers(existing, newEligible, 'random');
      // Existing players keep their exact indices: 0, 1, 2
      expect(result.slice(0, 3).map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
      // New players are appended
      expect(result.slice(3).map((p) => p.id)).toContain('p4');
      expect(result.slice(3).map((p) => p.id)).toContain('p5');
      expect(result).toHaveLength(5);
    });

    it('filters out removed players while keeping remaining player order', () => {
      const existing = [p1, p2, p3];
      // p2 was removed
      const newEligible = [p1, p3];
      const result = stableAppendOrderedPlayers(existing, newEligible, 'random');
      expect(result.map((p) => p.id)).toEqual(['p1', 'p3']);
    });

    it('updates metadata of existing players in place without moving them', () => {
      const existing = [p1, p2];
      const p1Updated = { ...p1, check_in_status: 'confirmed', checked_in: true };
      const result = stableAppendOrderedPlayers(existing, [p1Updated, p2], 'random');
      expect(result[0].id).toBe('p1');
      expect(result[0].check_in_status).toBe('confirmed');
      expect(result[1].id).toBe('p2');
    });
  });

  describe('buildBracketDraftMatches', () => {
    it('creates 4 matches for bracket size 8 with 6 players and assigns 2 byes to top seeds', () => {
      // Seeds in 8 bracket: [1, 8, 4, 5, 2, 7, 3, 6]
      const players = [
        playerRow('p1'),
        playerRow('p2'),
        playerRow('p3'),
        playerRow('p4'),
        playerRow('p5'),
        playerRow('p6'),
      ];

      const matches = buildBracketDraftMatches(8, players);
      expect(matches.length).toBe(4);

      // Match 0: Seed 1 (p1) vs Seed 8 (BYE) -> p1 advances
      expect(matches[0].slot1.player?.id).toBe('p1');
      expect(matches[0].slot1.seedNumber).toBe(1);
      expect(matches[0].slot2.isBye).toBe(true);
      expect(matches[0].advancingPlayer?.id).toBe('p1');

      // Match 1: Seed 4 (p4) vs Seed 5 (p5) -> regular match
      expect(matches[1].slot1.player?.id).toBe('p4');
      expect(matches[1].slot2.player?.id).toBe('p5');
      expect(matches[1].advancingPlayer).toBeNull();

      // Match 2: Seed 2 (p2) vs Seed 7 (BYE) -> p2 advances
      expect(matches[2].slot1.player?.id).toBe('p2');
      expect(matches[2].slot2.isBye).toBe(true);
      expect(matches[2].advancingPlayer?.id).toBe('p2');

      // Match 3: Seed 3 (p3) vs Seed 6 (p6) -> regular match
      expect(matches[3].slot1.player?.id).toBe('p3');
      expect(matches[3].slot2.player?.id).toBe('p6');
      expect(matches[3].advancingPlayer).toBeNull();
    });
  });

  describe('buildGroupDraft', () => {
    it('uses snake seeding across groups', () => {
      const players = [
        playerRow('p1'), // Seed 1 -> Group A
        playerRow('p2'), // Seed 2 -> Group B
        playerRow('p3'), // Seed 3 -> Group B
        playerRow('p4'), // Seed 4 -> Group A
        playerRow('p5'), // Seed 5 -> Group A
        playerRow('p6'), // Seed 6 -> Group B
      ];

      const groups = buildGroupDraft(2, players);
      expect(groups.length).toBe(2);
      expect(groups[0].groupLetter).toBe('A');
      expect(groups[0].players.map((p) => p.id)).toEqual(['p1', 'p4', 'p5']);
      expect(groups[1].groupLetter).toBe('B');
      expect(groups[1].players.map((p) => p.id)).toEqual(['p2', 'p3', 'p6']);
    });
  });

  describe('swapDraftPlayers', () => {
    it('swaps two players in the list', () => {
      const list = [p1, p2, p3, p4];
      const swapped = swapDraftPlayers(list, 'p1', 'p4');
      expect(swapped.map((p) => p.id)).toEqual(['p4', 'p2', 'p3', 'p1']);
      // Original is not mutated
      expect(list.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    });

    it('returns same array if player IDs are identical or not found', () => {
      const list = [p1, p2];
      expect(swapDraftPlayers(list, 'p1', 'p1')).toBe(list);
      expect(swapDraftPlayers(list, 'p1', 'unknown')).toBe(list);
    });
  });

  describe('groupDraftToSnakeOrderedPlayers', () => {
    it('round-trips perfectly through buildGroupDraft', () => {
      const players = [
        playerRow('p1'),
        playerRow('p2'),
        playerRow('p3'),
        playerRow('p4'),
        playerRow('p5'),
        playerRow('p6'),
      ];

      const initialGroups = buildGroupDraft(2, players);
      const snakeOrdered = groupDraftToSnakeOrderedPlayers(initialGroups);
      expect(snakeOrdered.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);

      const reconstructed = buildGroupDraft(2, snakeOrdered);
      expect(reconstructed[0].players.map((p) => p.id)).toEqual(initialGroups[0].players.map((p) => p.id));
      expect(reconstructed[1].players.map((p) => p.id)).toEqual(initialGroups[1].players.map((p) => p.id));
    });

    it('preserves customized groups with unequal lengths', () => {
      const customGroups = [
        {
          groupIndex: 0,
          groupLetter: 'A',
          players: [playerRow('p1'), playerRow('p4'), playerRow('p5')],
        },
        {
          groupIndex: 1,
          groupLetter: 'B',
          players: [playerRow('p2'), playerRow('p3')],
        },
      ];

      const snakeOrdered = groupDraftToSnakeOrderedPlayers(customGroups);
      const reconstructed = buildGroupDraft(2, snakeOrdered);

      expect(reconstructed[0].players.map((p) => p.id)).toEqual(['p1', 'p4', 'p5']);
      expect(reconstructed[1].players.map((p) => p.id)).toEqual(['p2', 'p3']);
    });
  });

  describe('formatGroupLetter', () => {
    it('converts 1-indexed group numbers to alphabet letters', () => {
      expect(formatGroupLetter(1)).toBe('A');
      expect(formatGroupLetter(2)).toBe('B');
      expect(formatGroupLetter(3)).toBe('C');
      expect(formatGroupLetter(26)).toBe('Z');
      expect(formatGroupLetter(27)).toBe('A1');
      expect(formatGroupLetter(0)).toBe('');
    });
  });
});
