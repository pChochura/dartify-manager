import { describe, it, expect } from 'vitest';
import {
  parseNakkaIdFromUrl,
  mapNakkaTournamentToImport,
  mapNakkaPlayerStats,
  exportDartifyTournamentToNakka,
  getNakkaTournamentStatusKey,
  getNakkaTournamentStatusTone,
} from './mapper';

describe('Nakka Integration Mapper', () => {
  describe('parseNakkaIdFromUrl', () => {
    it('extracts ID from full n01darts.com tournament URL', () => {
      expect(
        parseNakkaIdFromUrl('https://n01darts.com/n01/tournament/comp.php?id=t_Ab1c_2345')
      ).toBe('t_Ab1c_2345');
    });

    it('extracts ID from legacy nakka.com URL', () => {
      expect(
        parseNakkaIdFromUrl('https://nakka.com/n01/tournament/comp.php?id=nakka_tourney_99')
      ).toBe('nakka_tourney_99');
    });

    it('extracts ID from query string', () => {
      expect(parseNakkaIdFromUrl('comp.php?id=t_12345')).toBe('t_12345');
    });

    it('accepts direct ID with letters, numbers, and underscores', () => {
      expect(parseNakkaIdFromUrl('t_custom_id_101')).toBe('t_custom_id_101');
    });

    it('returns null for empty or invalid strings', () => {
      expect(parseNakkaIdFromUrl('')).toBeNull();
      expect(parseNakkaIdFromUrl('   ')).toBeNull();
      expect(parseNakkaIdFromUrl('??')).toBeNull();
    });
  });

  describe('mapNakkaTournamentToImport', () => {
    it('maps standard Nakka tournament JSON payload successfully', () => {
      const raw = {
        result: 0,
        data: {
          tournament: {
            id: 't_123',
            name: 'Warsaw Darts Open 2026',
            format: '501 Double Out',
            type: 'Single Elimination',
          },
          players: [
            { id: 'p1', name: 'Krzysztof Ratajski', seed: 1 },
            { id: 'p2', name: 'Luke Littler', seed: 2 },
            { id: 'p3', name: 'Michael van Gerwen', seed: 3 },
          ],
          matches: [
            { id: 'm1', p1_name: 'Krzysztof Ratajski', p2_name: 'Luke Littler' },
          ],
        },
      };

      const res = mapNakkaTournamentToImport(raw, 't_123');
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      const data = res.value;
      expect(data.tournamentId).toBe('t_123');
      expect(data.name).toBe('Warsaw Darts Open 2026');
      expect(data.format).toBe('501');
      expect(data.bracketType).toBe('single_elimination');
      expect(data.players).toHaveLength(3);
      expect(data.players[0].name).toBe('Krzysztof Ratajski');
      expect(data.players[0].seed).toBe(1);
      expect(data.players[1].name).toBe('Luke Littler');
      expect(data.players[1].seed).toBe(2);
      expect(data.matchesCount).toBe(1);
    });

    it('detects double elimination format', () => {
      const raw = {
        result: 0,
        data: {
          tournament: {
            name: 'Double Trouble',
            type: 'Double Elimination',
          },
          players: [{ id: '1', name: 'John Doe' }],
        },
      };

      const res = mapNakkaTournamentToImport(raw, 't_de');
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.bracketType).toBe('double_elimination');
      }
    });

    it('deduplicates players and ignores empty or 1-character names', () => {
      const raw = {
        result: 0,
        data: {
          tournament: { name: 'Darts Cup' },
          players: [
            { name: 'Adam' },
            { name: 'adam' }, // duplicate case-insensitive
            { name: 'A' }, // too short
            { name: '   ' }, // whitespace
            { name: 'Bartek' },
          ],
        },
      };

      const res = mapNakkaTournamentToImport(raw, 't_filter');
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.players).toHaveLength(2);
        expect(res.value.players.map((p) => p.name)).toEqual(['Adam', 'Bartek']);
      }
    });

    it('maps real Nakka API response structure with entry_list and rr_setting', () => {
      const raw = {
        result: 0,
        tournament: {
          tdid: 't_jkGO_1066',
          title: 'Laguna Cup 10',
          status: 40,
          rr_setting: { round_robin: 1, robin_count: 4, limit_leg_count: 3, startScore: 501 },
          t_setting: { tournament: 1, t_player_count: 8, limit_leg_count: 3, startScore: 501 },
          rr_table: [['p1', 'p2'], ['p3', 'p4']],
          rr_result: [
            { p1: { p2: { r: 3, a: 45.5 } }, p2: { p1: { r: 1, a: 40.0 } } },
          ],
          entry_list: [
            { tpid: 'x0NU', name: 'Norbert Bożejewicz', c: '', index: 1 },
            { tpid: '5TgW', name: 'Tomasz Bożyk', c: '', index: 2 },
          ],
        },
      };

      const res = mapNakkaTournamentToImport(raw, 't_jkGO_1066');
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.name).toBe('Laguna Cup 10');
      expect(res.value.format).toBe('501');
      expect(res.value.legsToWin).toBe(3);
      expect(res.value.isCompleted).toBe(true);
      expect(res.value.status).toBe('completed');
      expect(res.value.phases).toHaveLength(2);
      expect(res.value.phases[0].format).toBe('groups');
      expect(res.value.phases[0].groupCount).toBe(4);
      expect(res.value.phases[0].legsToWin).toBe(3);
      expect(res.value.phases[1].format).toBe('single_elimination');
      expect(res.value.phases[1].legsToWin).toBe(3);
      expect(res.value.players).toHaveLength(2);
      expect(res.value.players[0]).toEqual({
        name: 'Norbert Bożejewicz',
        seed: 1,
        nakkaId: 'x0NU',
        rating: undefined,
      });
      expect(res.value.players[1]).toEqual({
        name: 'Tomasz Bożyk',
        seed: 2,
        nakkaId: '5TgW',
        rating: undefined,
      });
      expect(res.value.importedMatches?.length).toBeGreaterThan(0);
      expect(res.value.importedMatches?.[0].status).toBe('completed');
      expect(res.value.importedMatches?.[0].player1LegsWon).toBe(3);
      expect(res.value.importedMatches?.[0].player2LegsWon).toBe(1);

      // Verify no duplicate (phaseIndex, round, matchOrder) keys across multiple groups
      const keys = (res.value.importedMatches || []).map((m) => `${m.phaseIndex}_${m.round}_${m.matchOrder}`);
      const uniqueKeys = new Set(keys);
      expect(uniqueKeys.size).toBe(keys.length);
    });

    it('returns error if Nakka result code is non-zero', () => {
      const raw = {
        result: -1,
        error: 'Tournament not found or private',
      };

      const res = mapNakkaTournamentToImport(raw, 't_missing');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.message).toContain('Tournament not found or private');
      }
    });
  });

  describe('mapNakkaPlayerStats', () => {
    it('maps player career averages and milestones', () => {
      const raw = {
        name: 'Luke Littler',
        stats: {
          three_dart_avg: '104.55',
          first_nine_avg: '112.30',
          highest_finish: '170',
          one_eighties: '14',
          one_forties: '25',
          one_hundreds: '40',
          total_legs_won: '36',
          total_matches_won: '8',
        },
      };

      const res = mapNakkaPlayerStats(raw, 'p_luke');
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.name).toBe('Luke Littler');
        expect(res.value.threeDartAvg).toBe(104.55);
        expect(res.value.firstNineAvg).toBe(112.3);
        expect(res.value.highestFinish).toBe(170);
        expect(res.value.oneEighties).toBe(14);
        expect(res.value.totalLegsWon).toBe(36);
      }
    });
  });

  describe('exportDartifyTournamentToNakka', () => {
    it('exports tournament into Nakka-compatible JSON format', () => {
      const tourney = { id: 't_dartify', name: 'Open Pub Night', bracket_type: 'single_elimination' };
      const players = [
        { id: 'p1', nickname: 'Gracz 1', seed_number: 1 },
        { id: 'p2', nickname: 'Gracz 2', seed_number: 2 },
      ];
      const matches = [
        { id: 'm1', player1_id: 'p1', player2_id: 'p2', winner_id: 'p1', player1_legs_won: 3, player2_legs_won: 1, match_number: 1 },
      ];

      const exported = exportDartifyTournamentToNakka(tourney, players, matches) as {
        result: number;
        exported_from: string;
        data: {
          tournament: { name: string };
          players: unknown[];
          matches: { winner_id: string }[];
        };
      };
      expect(exported.result).toBe(0);
      expect(exported.exported_from).toBe('Dartify');
      expect(exported.data.tournament.name).toBe('Open Pub Night');
      expect(exported.data.players).toHaveLength(2);
      expect(exported.data.matches).toHaveLength(1);
      expect(exported.data.matches[0].winner_id).toBe('p1');
    });
  });

  describe('Nakka Status Helpers', () => {
    it('maps Nakka status codes to correct i18n translation keys', () => {
      expect(getNakkaTournamentStatusKey(10)).toBe('preparing');
      expect(getNakkaTournamentStatusKey(20)).toBe('accepting_entries');
      expect(getNakkaTournamentStatusKey(25)).toBe('building_bracket');
      expect(getNakkaTournamentStatusKey(30)).toBe('in_progress');
      expect(getNakkaTournamentStatusKey(40)).toBe('finished');
      expect(getNakkaTournamentStatusKey(999)).toBe('unknown');
    });

    it('maps Nakka status codes to correct visual tones', () => {
      expect(getNakkaTournamentStatusTone(10)).toBe('neutral');
      expect(getNakkaTournamentStatusTone(20)).toBe('brand');
      expect(getNakkaTournamentStatusTone(25)).toBe('attention');
      expect(getNakkaTournamentStatusTone(30)).toBe('attention');
      expect(getNakkaTournamentStatusTone(40)).toBe('positive');
      expect(getNakkaTournamentStatusTone(999)).toBe('neutral');
    });
  });
});
