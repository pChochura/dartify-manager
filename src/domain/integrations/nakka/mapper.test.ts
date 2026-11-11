import { describe, it, expect } from 'vitest';
import {
  parseNakkaIdFromUrl,
  parseAnyNakkaResource,
  mapNakkaTournamentToImport,
  mapNakkaPlayerStats,
  exportDartifyTournamentToNakka,
  getNakkaTournamentStatusKey,
  getNakkaTournamentStatusTone,
  parseNakkaLeagueIdFromUrl,
  parseNakkaPlayerIdFromUrl,
  getNakkaProfileUrl,
  mapNakkaLeagueToImport,
  mapNakkaMatchDetailToTurns,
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

  describe('parseAnyNakkaResource', () => {
    it('detects tournament URLs and tokens', () => {
      expect(parseAnyNakkaResource('https://n01darts.com/n01/tournament/comp.php?id=t_live_123')).toEqual({
        type: 'tournament',
        id: 't_live_123',
      });
      expect(parseAnyNakkaResource('t_abc_456')).toEqual({
        type: 'tournament',
        id: 't_abc_456',
      });
    });

    it('detects match URLs and tokens', () => {
      expect(parseAnyNakkaResource('https://n01darts.com/n01/tournament/n01_user_t.php?cmd=match_view&tmid=t_5eAP_8816_rr_0_32lJ_5ujk')).toEqual({
        type: 'match',
        id: 't_5eAP_8816_rr_0_32lJ_5ujk',
      });
      expect(parseAnyNakkaResource('nakka:t_5eAP_8816_rr_0_32lJ_5ujk')).toEqual({
        type: 'match',
        id: 't_5eAP_8816_rr_0_32lJ_5ujk',
      });
      expect(parseAnyNakkaResource('t_5eAP_8816_k_1_2')).toEqual({
        type: 'match',
        id: 't_5eAP_8816_k_1_2',
      });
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

    it('marks knockout matches in_progress with winner null if legsToWin is not reached', () => {
      const raw = {
        result: 0,
        data: {
          title: 'Live Bracket Test',
          status: 20, // in_progress
          best_of: 5, // legsToWin: 3
          entry_list: [
            { name: 'Player A', tpid: 'pA', seed: 1 },
            { name: 'Player B', tpid: 'pB', seed: 2 },
          ],
          t_table: [
            ['pA', 'pB'],
            ['', ''],
          ],
          t_result: [
            {
              pA: { pB: { r: 1, a: 75.5 } },
              pB: { pA: { r: 0, a: 68.0 } },
            },
          ],
        },
      };

      const res = mapNakkaTournamentToImport(raw, 't_live_123');
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      const m = res.value.importedMatches?.find((item) => item.player1NakkaId === 'pA');
      expect(m).toBeDefined();
      expect(m?.player1LegsWon).toBe(1);
      expect(m?.player2LegsWon).toBe(0);
      expect(m?.status).toBe('in_progress');
      expect(m?.winnerNakkaId).toBeNull();
    });

    it('extracts 3rd place playoff match and marks phase hasThirdPlaceMatch: true', () => {
      const raw = {
        result: 0,
        data: {
          tournament: {
            name: 'Championship with Bronze Match',
            t_setting: {
              tournament: 1,
              limit_leg_count: 5,
              t3: 1,
              game_setting: [{ round: -3, limit_leg_count: 4 }],
            },
            entry_list: [
              { tpid: 'p1', name: 'Player 1', seed: 1 },
              { tpid: 'p2', name: 'Player 2', seed: 2 },
              { tpid: 'p3', name: 'Player 3', seed: 3 },
              { tpid: 'p4', name: 'Player 4', seed: 4 },
            ],
            t_table: [
              ['p1', 'p2', 'p3', 'p4'],
              ['p1', 'p4'],
              ['p1'],
            ],
            t_result: [
              {
                p1: { p2: { r: 5, a: 80.0 } },
                p2: { p1: { r: 3, a: 72.0 } },
                p4: { p3: { r: 5, a: 85.0 } },
                p3: { p4: { r: 4, a: 78.0 } },
              },
              {
                p1: { p4: { r: 5, a: 90.0 } },
                p4: { p1: { r: 2, a: 82.0 } },
              },
            ],
            t3_table: [['p2', 'p3'], ['p2']],
            t3_result: {
              '0': {
                p2: { p3: { r: 4, a: 75.0 } },
                p3: { p2: { r: 2, a: 70.0 } },
              },
            },
          },
        },
      };

      const res = mapNakkaTournamentToImport(raw, 't_bronze_test');
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.phases.length).toBe(1);
      expect(res.value.phases[0].hasThirdPlaceMatch).toBe(true);

      const thirdMatch = res.value.importedMatches?.find((m) => m.matchKey === 'k_2_2');
      expect(thirdMatch).toBeDefined();
      expect(thirdMatch?.round).toBe(2);
      expect(thirdMatch?.matchOrder).toBe(2);
      expect(thirdMatch?.player1NakkaId).toBe('p2');
      expect(thirdMatch?.player2NakkaId).toBe('p3');
      expect(thirdMatch?.player1LegsWon).toBe(4);
      expect(thirdMatch?.player2LegsWon).toBe(2);
      expect(thirdMatch?.winnerNakkaId).toBe('p2');
      expect(thirdMatch?.status).toBe('completed');
      expect(thirdMatch?.legsToWin).toBe(4); // from round: -3 setting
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

    it('handles object-serialized rr_table groups, sparse t_table rounds, odd-length bye rounds, and object t3_table/t_result', () => {
      const raw = {
        result: 0,
        tournament: {
          tdid: 't_DX4R_7904',
          title: 'Terassens onsdags cuper',
          status: 30,
          rr_setting: { round_robin: 1, robin_count: 2, limit_leg_count: 2, startScore: 501 },
          t_setting: { tournament: 1, t_player_count: 8, t3: 1, limit_leg_count: 3, startScore: 501 },
          entry_list: {
            '0': { tpid: 'p1', name: 'Player One', index: 1 },
            '1': { tpid: 'p2', name: 'Player Two', index: 2 },
            '2': { tpid: 'p3', name: 'Player Three', index: 3 },
            '3': { tpid: 'p4', name: 'Player Four', index: 4 },
            '4': { tpid: 'p5', name: 'Player Five', index: 5 },
          },
          // Group 0 is an array, Group 1 is a PHP-style numeric-keyed object (reproduces `t.filter is not a function`)
          rr_table: [
            ['p1', 'p2', ''],
            { '0': 'p3', '1': 'p4', '2': 'p5', '3': '' },
          ],
          rr_result: {
            '0': {
              p1: { p2: { r: 2, a: 45.1 } },
              p2: { p1: { r: 1, a: 41.2 } },
            },
            '1': {
              p3: { p4: { r: 2, a: 50.0 } },
              p4: { p3: { r: 0, a: 42.0 } },
            },
          },
          // Round 1 has 3 elements (trailing bye omitted -> odd length 3),
          // Round 2 has 2 elements, Round 3 has sparse object keys {'1': 'p3'}
          t_table: [
            ['p1', 'p2', 'p3'],
            ['p1', 'p3'],
            { '1': 'p3' },
          ],
          t_result: {
            '0': {
              p1: { p2: { r: 3, a: 60.0 } },
              p2: { p1: { r: 1, a: 52.0 } },
            },
            '1': {
              p3: { p1: { r: 3, a: 64.0 } },
              p1: { p3: { r: 2, a: 59.0 } },
            },
          },
          t3_table: {
            '0': { '0': 'p2', '1': 'p4' },
            '1': { '0': 'p2' },
          },
          t3_result: {
            '0': {
              p2: { p4: { r: 3, a: 55.0 } },
              p4: { p2: { r: 1, a: 48.0 } },
            },
          },
        },
      };

      const res = mapNakkaTournamentToImport(raw, 't_DX4R_7904');
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.players).toHaveLength(5);

      // Group 1: p1 vs p2 (1 match); Group 2: p3, p4, p5 (3 matches)
      const groupMatches = (res.value.importedMatches || []).filter((m) => m.phaseIndex === 0);
      expect(groupMatches).toHaveLength(4);
      expect(groupMatches[0].status).toBe('completed');
      expect(groupMatches[1].groupNumber).toBe(2);
      expect(groupMatches[1].player1NakkaId).toBe('p3');
      expect(groupMatches[1].player2NakkaId).toBe('p4');
      expect(groupMatches[1].winnerNakkaId).toBe('p3');

      // Knockout: Round 1 should have 2 matches (including trailing bye p3 vs null)
      const koR1 = (res.value.importedMatches || []).filter((m) => m.phaseIndex === 1 && m.round === 1);
      expect(koR1).toHaveLength(2);
      expect(koR1[0].winnerNakkaId).toBe('p1');
      expect(koR1[1].player1NakkaId).toBe('p3');
      expect(koR1[1].player2NakkaId).toBeNull();
      expect(koR1[1].winnerNakkaId).toBe('p3');
      expect(koR1[1].status).toBe('completed');

      // Knockout Round 2: p1 vs p3
      const koR2 = (res.value.importedMatches || []).filter(
        (m) => m.phaseIndex === 1 && m.round === 2 && m.matchOrder === 1
      );
      expect(koR2).toHaveLength(1);
      expect(koR2[0].winnerNakkaId).toBe('p3');

      // 3rd place match from object-serialized t3_table
      const thirdPlace = (res.value.importedMatches || []).find((m) => m.matchKey === 'k_2_2');
      expect(thirdPlace).toBeDefined();
      expect(thirdPlace?.player1NakkaId).toBe('p2');
      expect(thirdPlace?.player2NakkaId).toBe('p4');
      expect(thirdPlace?.winnerNakkaId).toBe('p2');
      expect(thirdPlace?.status).toBe('completed');
    });

    it('imports pending group matches when rr_table exists without rr_result', () => {
      const raw = {
        result: 0,
        tournament: {
          title: 'Fresh Group Stage',
          status: 30,
          rr_setting: { round_robin: 1, robin_count: 1, limit_leg_count: 3 },
          rr_table: { '0': { '0': 'p1', '1': 'p2' } },
          entry_list: [
            { tpid: 'p1', name: 'Alice' },
            { tpid: 'p2', name: 'Bob' },
          ],
        },
      };

      const res = mapNakkaTournamentToImport(raw, 't_fresh_rr');
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.importedMatches).toHaveLength(1);
      expect(res.value.importedMatches?.[0].status).toBe('pending');
      expect(res.value.importedMatches?.[0].player1NakkaId).toBe('p1');
      expect(res.value.importedMatches?.[0].player2NakkaId).toBe('p2');
    });
  });

  describe('parseNakkaPlayerIdFromUrl', () => {
    it('extracts ID from full nakka.com stats URL', () => {
      expect(
        parseNakkaPlayerIdFromUrl('https://nakka.com/n01/stats/player/?id=12345')
      ).toBe('12345');
    });

    it('extracts player name from online stats URL', () => {
      expect(
        parseNakkaPlayerIdFromUrl('https://n01darts.com/n01/online/stats/?name=Luke%20Littler')
      ).toBe('Luke Littler');
      expect(
        parseNakkaPlayerIdFromUrl('https://n01darts.com/n01/online/stats/?name=Piotr+Chochura')
      ).toBe('Piotr Chochura');
      expect(
        parseNakkaPlayerIdFromUrl('stats/?name=Piotr Chochura')
      ).toBe('Piotr Chochura');
      expect(
        parseNakkaPlayerIdFromUrl('stats/?name=Piotr+Chochura')
      ).toBe('Piotr Chochura');
      expect(
        parseNakkaPlayerIdFromUrl('?name=Piotr+Chochura')
      ).toBe('Piotr Chochura');
      expect(
        parseNakkaPlayerIdFromUrl('https://n01darts.com/n01/online/stats/?gid=105714947630211950584')
      ).toBe('105714947630211950584');
    });

    it('extracts alphanumeric player ID from n01darts.com URL', () => {
      expect(
        parseNakkaPlayerIdFromUrl('https://n01darts.com/n01/stats/player.php?id=p_littler')
      ).toBe('p_littler');
    });

    it('extracts ID with pid param', () => {
      expect(parseNakkaPlayerIdFromUrl('player.php?pid=998877')).toBe('998877');
    });

    it('handles direct player ID and full name with spaces', () => {
      expect(parseNakkaPlayerIdFromUrl('12345')).toBe('12345');
      expect(parseNakkaPlayerIdFromUrl('p_luke')).toBe('p_luke');
      expect(parseNakkaPlayerIdFromUrl('Piotr Chochura')).toBe('Piotr Chochura');
      expect(parseNakkaPlayerIdFromUrl('Luke Littler')).toBe('Luke Littler');
    });

    it('returns null for empty or invalid input', () => {
      expect(parseNakkaPlayerIdFromUrl('')).toBeNull();
      expect(parseNakkaPlayerIdFromUrl('   ')).toBeNull();
      expect(parseNakkaPlayerIdFromUrl('!@#$%^')).toBeNull();
    });
  });

  describe('getNakkaProfileUrl', () => {
    it('generates name query url for names with spaces or letters', () => {
      expect(getNakkaProfileUrl('Piotr Chochura')).toBe(
        'https://n01darts.com/n01/online/stats/?name=Piotr%20Chochura'
      );
      expect(getNakkaProfileUrl('Luke Littler')).toBe(
        'https://n01darts.com/n01/online/stats/?name=Luke%20Littler'
      );
    });

    it('generates gid query url for Google IDs', () => {
      expect(getNakkaProfileUrl('105714947630211950584')).toBe(
        'https://n01darts.com/n01/online/stats/?gid=105714947630211950584'
      );
      expect(getNakkaProfileUrl('gid:105714947630211950584')).toBe(
        'https://n01darts.com/n01/online/stats/?gid=105714947630211950584'
      );
    });

    it('generates tid / fid query urls when prefixed', () => {
      expect(getNakkaProfileUrl('tid:123456')).toBe(
        'https://n01darts.com/n01/online/stats/?tid=123456'
      );
      expect(getNakkaProfileUrl('fid:987654')).toBe(
        'https://n01darts.com/n01/online/stats/?fid=987654'
      );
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

  describe('parseNakkaLeagueIdFromUrl', () => {
    it('extracts league ID from portal.php URL with lgid parameter', () => {
      expect(
        parseNakkaLeagueIdFromUrl('https://n01darts.com/n01/league/portal.php?lgid=lg_mNSD_5050')
      ).toBe('lg_mNSD_5050');
    });

    it('extracts league ID from nakka.com URL with id parameter', () => {
      expect(
        parseNakkaLeagueIdFromUrl('https://nakka.com/n01/league/?id=lg_mNSD_5050')
      ).toBe('lg_mNSD_5050');
    });

    it('extracts league ID from l_stats.html URL', () => {
      expect(
        parseNakkaLeagueIdFromUrl('https://n01darts.com/n01/league/l_stats.html?id=lg_test_1234')
      ).toBe('lg_test_1234');
    });

    it('accepts direct league ID', () => {
      expect(parseNakkaLeagueIdFromUrl('lg_mNSD_5050')).toBe('lg_mNSD_5050');
    });

    it('returns null for invalid inputs', () => {
      expect(parseNakkaLeagueIdFromUrl('')).toBeNull();
      expect(parseNakkaLeagueIdFromUrl('   ')).toBeNull();
    });
  });

  describe('mapNakkaLeagueToImport', () => {
    it('maps complete Nakka league data to PlannedNakkaLeagueImport', () => {
      const lgData = {
        title: 'Białostocka Liga Darta 3 edycja 2026',
        details: 'Opis ligi',
        oom: {
          enable: 1,
          rank_setting: [
            { rank: 1, point: 20 },
            { rank: 2, point: 16 },
            { rank: 3, point: 14 },
          ],
        },
      };

      const seasonList = [
        {
          tdid: 't_2',
          title: 'Kolejka 2',
          t_date: 1794234585,
          status: 40,
        },
        {
          tdid: 't_1',
          title: 'Kolejka 1',
          t_date: 1794231000,
          status: 40,
        },
      ];

      const entryList = [
        { lpid: 'p1', name: 'Adam' },
        { lpid: 'p2', name: 'Bartek' },
      ];

      const statsList = {
        p1: {
          score: 8588,
          darts: 504,
          winLeg: 8,
          leg: 19,
          winMatch: 2,
          match: 5,
          ton80: 2,
          highOut: 110,
          pt: 36,
          season: 2,
        },
        p2: {
          score: 4000,
          darts: 300,
          winLeg: 4,
          leg: 15,
          winMatch: 1,
          match: 4,
          ton80: 0,
          highOut: 60,
          pt: 16,
          season: 1,
        },
      };

      const result = mapNakkaLeagueToImport('lg_test', lgData, seasonList, entryList, statsList);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const league = result.value;
      expect(league.name).toBe('Białostocka Liga Darta 3 edycja 2026');
      expect(league.description).toBe('Opis ligi');
      expect(league.pointsScheme.placements.winner).toBe(20);
      expect(league.pointsScheme.placements.runner_up).toBe(16);
      expect(league.pointsScheme.placements.semifinals).toBe(14);

      // Chronological sort: t_1 before t_2
      expect(league.rounds).toHaveLength(2);
      expect(league.rounds[0].tdid).toBe('t_1');
      expect(league.rounds[0].roundNumber).toBe(1);
      expect(league.rounds[0].status).toBe('completed');
      expect(league.rounds[1].tdid).toBe('t_2');
      expect(league.rounds[1].roundNumber).toBe(2);

      // Leaderboard sorting: Adam (36 pts) before Bartek (16 pts)
      expect(league.players).toHaveLength(2);
      expect(league.players[0].name).toBe('Adam');
      expect(league.players[0].rank).toBe(1);
      expect(league.players[0].totalPoints).toBe(36);
      expect(league.players[0].threeDartAvg).toBe(51.12);
      expect(league.players[0].count180).toBe(2);
      expect(league.players[0].highCheckout).toBe(110);

      expect(league.players[1].name).toBe('Bartek');
      expect(league.players[1].rank).toBe(2);
      expect(league.players[1].totalPoints).toBe(16);
    });

    it('disambiguates duplicate player names and filters duplicate LPIDs', () => {
      const entryList = [
        { lpid: 'p1', name: 'Krzysztof' },
        { lpid: 'p1', name: 'Krzysztof' }, // Duplicate LPID, should be skipped
        { lpid: 'p2', name: 'Krzysztof' }, // Same name, different LPID -> 'Krzysztof (2)'
        { lpid: 'p3', name: 'krzysztof' }, // Case-insensitive collision -> 'krzysztof (3)'
        { lpid: 'p4', name: '' },          // Empty -> 'Unknown Player'
        { lpid: 'p5', name: '   ' },       // Whitespace -> 'Unknown Player (2)'
      ];

      const statsList = {
        p1: { pt: 50 },
        p2: { pt: 30 },
        p3: { pt: 20 },
        p4: { pt: 10 },
        p5: { pt: 5 },
      };

      const result = mapNakkaLeagueToImport('lg_dup', { title: 'Test League' }, [], entryList, statsList);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const players = result.value.players;
      expect(players).toHaveLength(5);
      const names = players.map((p) => p.name);
      expect(names).toEqual([
        'Krzysztof',
        'Krzysztof (2)',
        'krzysztof (3)',
        'Unknown Player',
        'Unknown Player (2)',
      ]);
    });
  });

  describe('mapNakkaMatchDetailToTurns', () => {
    it('maps Nakka turn-by-turn playerData to Dartify turns and extracts rich stats', () => {
      const sampleMatch = {
        title: 'Final',
        startScore: 501,
        legData: [
          {
            first: 0,
            winner: 1,
            playerData: [
              [
                { score: 0, left: 501 },
                { score: 180, left: 321 },
                { score: 140, left: 181 },
                { score: 100, left: 81 },
                { score: 41, left: 40 },
              ],
              [
                { score: 0, left: 501 },
                { score: 100, left: 401 },
                { score: 140, left: 261 },
                { score: 100, left: 161 },
                { score: 161, left: 0 }, // Century checkout!
              ],
            ],
          },
          {
            first: 1,
            winner: 0,
            playerData: [
              [
                { score: 0, left: 501 },
                { score: 180, left: 321 },
                { score: 180, left: 141 },
                { score: 141, left: 0 }, // 141 checkout! 9-darter (3 turns * 3 = 9 darts)
              ],
              [
                { score: 0, left: 501 },
                { score: 60, left: 441 },
                { score: 60, left: 381 },
              ],
            ],
          },
        ],
      };

      const result = mapNakkaMatchDetailToTurns(sampleMatch, {
        matchId: 'm123',
        player1Id: 'p1',
        player2Id: 'p2',
        player1Name: 'Luke Littler',
        player2Name: 'Michael van Gerwen',
      });

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const { turns, stats } = result.value;
      expect(turns).toHaveLength(13); // Leg 1: 4 + 4 = 8, Leg 2: 3 + 2 = 5 -> Total: 13 turns

      // Milestones & High Checkouts
      expect(stats.highCheckouts).toHaveLength(2);
      expect(stats.highCheckouts[0].finish).toBe(161);
      expect(stats.highCheckouts[0].playerName).toBe('Michael van Gerwen');
      expect(stats.highCheckouts[1].finish).toBe(141);
      expect(stats.highCheckouts[1].playerName).toBe('Luke Littler');

      expect(stats.player1OneEighties).toBe(3); // 1 in leg 1, 2 in leg 2
      expect(stats.player1OneForties).toBe(2);  // 140 in leg 1, 141 in leg 2
      expect(stats.player1OneHundreds).toBe(1); // 100 in leg 1

      expect(stats.player2OneEighties).toBe(0);
      expect(stats.player2OneForties).toBe(2);  // 140, 161
      expect(stats.player2OneHundreds).toBe(2); // 100, 100

      // Best leg darts
      expect(stats.player1BestLegDarts).toBe(9); // 3 turns * 3 darts = 9
      expect(stats.player2BestLegDarts).toBe(12); // 4 turns * 3 darts = 12
    });

    it('calculates exact best-leg darts and turn dartsThrown from Nakka negative checkout codes (-1, -2, -3)', () => {
      const nakkaMatch = {
        startScore: 501,
        legData: [
          // Leg 1: P1 wins in 6 visits * 3 + 1st dart on 7th visit (19 darts total)
          {
            first: 0,
            winner: 0,
            playerData: [
              [
                { score: 0, left: 501 },
                { score: 100, left: 401 },
                { score: 100, left: 301 },
                { score: 100, left: 201 },
                { score: 81, left: 120 },
                { score: 60, left: 60 },
                { score: 20, left: 40 },
                { score: -1, left: 0 }, // 1-dart checkout -> 19-darter!
              ],
              [
                { score: 0, left: 501 },
                { score: 60, left: 441 },
                { score: 60, left: 381 },
              ],
            ],
          },
          // Leg 2: P2 wins on 2nd dart of 7th visit (20 darts total), P1 wins Leg 3 in 21 (-3)
          {
            first: 1,
            winner: 1,
            playerData: [
              [
                { score: 0, left: 501 },
                { score: 60, left: 441 },
              ],
              [
                { score: 0, left: 501 },
                { score: 100, left: 401 },
                { score: 100, left: 301 },
                { score: 100, left: 201 },
                { score: 85, left: 116 },
                { score: 60, left: 56 },
                { score: 16, left: 40 },
                { score: -2, left: 0 }, // 2-dart checkout -> 20-darter!
              ],
            ],
          },
          {
            first: 0,
            winner: 0,
            playerData: [
              [
                { score: 0, left: 501 },
                { score: 100, left: 401 },
                { score: 80, left: 321 },
                { score: 80, left: 241 },
                { score: 81, left: 160 },
                { score: 60, left: 100 },
                { score: 60, left: 40 },
                { score: -3, left: 0 }, // 3-dart checkout -> 21-darter (slower than 19)
              ],
              [
                { score: 0, left: 501 },
                { score: 45, left: 456 },
              ],
            ],
          },
        ],
      };

      const result = mapNakkaMatchDetailToTurns(nakkaMatch, {
        matchId: 'm_19',
        player1Id: 'p1',
        player2Id: 'p2',
      });

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.value.stats.player1BestLegDarts).toBe(19);
      expect(result.value.stats.player2BestLegDarts).toBe(20);

      const p1Leg1Checkout = result.value.turns.find(
        (t) => t.legNumber === 1 && t.throwerSlot === 1 && t.scoreAfter === 0
      );
      expect(p1Leg1Checkout?.dartsThrown).toBe(1);
      expect(p1Leg1Checkout?.pointsScored).toBe(40);

      const p2Leg2Checkout = result.value.turns.find(
        (t) => t.legNumber === 2 && t.throwerSlot === 2 && t.scoreAfter === 0
      );
      expect(p2Leg2Checkout?.dartsThrown).toBe(2);

      const p1Leg3Checkout = result.value.turns.find(
        (t) => t.legNumber === 3 && t.throwerSlot === 1 && t.scoreAfter === 0
      );
      expect(p1Leg3Checkout?.dartsThrown).toBe(3);

      const nonCheckoutTurn = result.value.turns.find(
        (t) => t.legNumber === 1 && t.throwerSlot === 1 && t.roundNumber === 1
      );
      expect(nonCheckoutTurn?.dartsThrown).toBe(3);
    });

    it('returns error when leg data is missing or empty', () => {
      expect(
        mapNakkaMatchDetailToTurns({}, { matchId: 'm1', player1Id: 'p1', player2Id: 'p2' }).ok
      ).toBe(false);
      expect(
        mapNakkaMatchDetailToTurns(
          { legData: [] },
          { matchId: 'm1', player1Id: 'p1', player2Id: 'p2' }
        ).ok
      ).toBe(false);
    });
  });
});
