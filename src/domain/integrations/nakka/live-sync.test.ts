import { describe, it, expect } from 'vitest';
import {
  isNakkaTournament,
  extractNakkaTournamentId,
  isNakkaLiveTournament,
  matchToNakkaTmid,
} from './live-sync';
import type { NakkaTournamentMatchSummary } from './types';

describe('live-sync helpers', () => {
  describe('isNakkaTournament', () => {
    it('returns true when nakka_tdid exists in registration_fields', () => {
      expect(isNakkaTournament({ nakka_tdid: 't_5eAP_8816' })).toBe(true);
    });

    it('returns true when a match has a nakka: station name', () => {
      expect(
        isNakkaTournament(null, [{ active_station_name: 'nakka:t_5eAP_8816_rr_0_1_2' }])
      ).toBe(true);
    });

    it('returns false when no nakka identifiers exist', () => {
      expect(isNakkaTournament(null, [{ active_station_name: 'Board 1' }])).toBe(false);
      expect(isNakkaTournament({}, [])).toBe(false);
    });
  });

  describe('extractNakkaTournamentId', () => {
    it('extracts tdid from registration_fields first', () => {
      const tdid = extractNakkaTournamentId({ nakka_tdid: 't_custom_123' }, [
        { active_station_name: 'nakka:t_other_456' },
      ]);
      expect(tdid).toBe('t_custom_123');
    });

    it('extracts tdid from rr station token when registration_fields is missing', () => {
      const tdid = extractNakkaTournamentId(null, [
        { active_station_name: 'nakka:t_5eAP_8816_rr_0_32lJ_5ujk' },
      ]);
      expect(tdid).toBe('t_5eAP_8816');
    });

    it('returns null when no nakka matches or fields exist', () => {
      expect(extractNakkaTournamentId(null, [])).toBeNull();
    });
  });

  describe('isNakkaLiveTournament', () => {
    it('returns true only if tournament is in_progress and from nakka', () => {
      expect(
        isNakkaLiveTournament(
          { status: 'in_progress', registration_fields: { nakka_tdid: 't_123' } }
        )
      ).toBe(true);

      expect(
        isNakkaLiveTournament(
          { status: 'completed', registration_fields: { nakka_tdid: 't_123' } }
        )
      ).toBe(false);

      expect(
        isNakkaLiveTournament({ status: 'in_progress', registration_fields: {} }, [])
      ).toBe(false);
    });
  });

  describe('matchToNakkaTmid', () => {
    const list: NakkaTournamentMatchSummary[] = [
      {
        tmid: 't_5eAP_8816_rr_0_p1_p2',
        p1tpid: 'p1',
        p2tpid: 'p2',
      },
      {
        tmid: 't_5eAP_8816_ko_1_p3_p4',
        p1tpid: 'p3',
        p2tpid: 'p4',
      },
      {
        tmid: 't_5eAP_8816_t3_0_p1_p2',
        title: '3rd place match',
        p1tpid: 'p1',
        p2tpid: 'p2',
      },
    ];

    it('finds direct player match', () => {
      const tmid = matchToNakkaTmid({ player1NakkaId: 'p3', player2NakkaId: 'p4' }, list);
      expect(tmid).toBe('t_5eAP_8816_ko_1_p3_p4');
    });

    it('finds inverted player match', () => {
      const tmid = matchToNakkaTmid({ player1NakkaId: 'p4', player2NakkaId: 'p3' }, list);
      expect(tmid).toBe('t_5eAP_8816_ko_1_p3_p4');
    });

    it('finds round-robin match with group number', () => {
      const tmid = matchToNakkaTmid(
        { player1NakkaId: 'p1', player2NakkaId: 'p2', groupNumber: 1 },
        list
      );
      expect(tmid).toBe('t_5eAP_8816_rr_0_p1_p2');
    });

    it('finds 3rd place playoff match when specified', () => {
      const tmid = matchToNakkaTmid(
        { player1NakkaId: 'p1', player2NakkaId: 'p2', matchOrder: 2, isThirdPlaceMatch: true },
        list
      );
      expect(tmid).toBe('t_5eAP_8816_t3_0_p1_p2');
    });

    it('returns null if not found', () => {
      const tmid = matchToNakkaTmid({ player1NakkaId: 'unknown1', player2NakkaId: 'unknown2' }, list);
      expect(tmid).toBeNull();
    });
  });
});
