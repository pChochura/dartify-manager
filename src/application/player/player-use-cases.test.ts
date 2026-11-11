import { describe, expect, it, vi } from 'vitest';
import {
  loadPlayerDashboard,
  loadPublicPlayerProfile,
  updatePlayerProfile,
  claimPlayerEntry,
} from './player-use-cases';
import type { PlayerDashboardRepository } from './ports';
import { ok } from '@/lib/result';

describe('Player Use Cases', () => {
  const mockProfile = {
    id: 'user-1',
    email: 'player@example.com',
    fullName: 'Dominik Gaweł',
    nickname: 'Dominik',
    avatarUrl: null,
    venueName: 'Dart Club Kraków',
    phone: null,
    createdAt: '2026-01-01',
  };

  const createMockRepo = (overrides?: Partial<PlayerDashboardRepository>): PlayerDashboardRepository => ({
    getPlayerProfile: vi.fn().mockResolvedValue(mockProfile),
    getPlayerTournaments: vi.fn().mockResolvedValue([]),
    getPlayerMatches: vi.fn().mockResolvedValue([]),
    getPlayerLeagues: vi.fn().mockResolvedValue([]),
    updatePlayerProfile: vi.fn().mockResolvedValue(ok(mockProfile)),
    claimGuestPlayer: vi.fn().mockResolvedValue(ok(true)),
    ...overrides,
  });

  describe('loadPlayerDashboard', () => {
    it('returns error when userId is missing', async () => {
      const repo = createMockRepo();
      const res = await loadPlayerDashboard(repo, '');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('unauthorized');
      }
    });

    it('returns error when profile is not found', async () => {
      const repo = createMockRepo({
        getPlayerProfile: vi.fn().mockResolvedValue(null),
      });
      const res = await loadPlayerDashboard(repo, 'user-1');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('not_found');
      }
    });

    it('loads profile, tournaments, matches, and calculates career stats', async () => {
      const repo = createMockRepo({
        getPlayerTournaments: vi.fn().mockResolvedValue([
          {
            tournamentId: 't-1',
            tournamentName: 'Open',
            tournamentSlug: 'open',
            tournamentStatus: 'completed',
            isPrivate: false,
            gameMode: '501',
            joinedAt: '2026-05-01',
            checkInStatus: 'confirmed',
            feePaid: true,
            placementKey: 'winner',
            matchesPlayed: 2,
            matchesWon: 2,
            legsWon: 6,
            legsLost: 1,
          },
        ]),
        getPlayerMatches: vi.fn().mockResolvedValue([
          {
            id: 'm-1',
            tournamentId: 't-1',
            tournamentName: 'Open',
            tournamentStatus: 'completed',
            createdAt: '2026-05-01',
            isWinner: true,
            playerScore: 3,
            opponentScore: 0,
            opponentName: 'Jan',
            throwsCount: 12,
            threeDartAvg: 70.0,
            highestCheckout: 80,
            count100Plus: 2,
            count140Plus: 1,
            count180: 0,
          },
        ]),
      });

      const res = await loadPlayerDashboard(repo, 'user-1');
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.profile.nickname).toBe('Dominik');
        expect(res.value.tournaments).toHaveLength(1);
        expect(res.value.matches).toHaveLength(1);
        expect(res.value.careerStats.tournamentsWon).toBe(1);
        expect(res.value.careerStats.matchesWon).toBe(1);
        expect(res.value.careerStats.overallThreeDartAvg).toBe(70.0);
      }
    });

    it('loads doubles tournaments and matches with partner metadata', async () => {
      const repo = createMockRepo({
        getPlayerTournaments: vi.fn().mockResolvedValue([
          {
            tournamentId: 't-doubles',
            tournamentName: 'Kraków Doubles Cup',
            tournamentSlug: 'krakow-doubles-cup',
            tournamentStatus: 'completed',
            isPrivate: false,
            gameMode: '501',
            teamFormat: 'doubles',
            teamName: 'The Dart Bros',
            partnerName: 'Piotr',
            partnerUserId: 'user-2',
            joinedAt: '2026-06-01',
            checkInStatus: 'confirmed',
            feePaid: true,
            placementKey: 'winner',
            matchesPlayed: 1,
            matchesWon: 1,
            legsWon: 3,
            legsLost: 1,
          },
        ]),
        getPlayerMatches: vi.fn().mockResolvedValue([
          {
            id: 'm-doubles-1',
            tournamentId: 't-doubles',
            tournamentName: 'Kraków Doubles Cup',
            tournamentStatus: 'completed',
            createdAt: '2026-06-01',
            isWinner: true,
            playerScore: 3,
            opponentScore: 1,
            opponentName: 'Jan / Adam',
            teamFormat: 'doubles',
            teamName: 'The Dart Bros',
            partnerName: 'Piotr',
            partnerUserId: 'user-2',
            opponentTeamName: 'Jan / Adam',
            throwsCount: 15,
            threeDartAvg: 68.5,
            highestCheckout: 40,
            count100Plus: 3,
            count140Plus: 1,
            count180: 0,
          },
        ]),
      });

      const res = await loadPlayerDashboard(repo, 'user-1');
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.tournaments[0].teamFormat).toBe('doubles');
        expect(res.value.tournaments[0].teamName).toBe('The Dart Bros');
        expect(res.value.tournaments[0].partnerName).toBe('Piotr');
        expect(res.value.matches[0].teamFormat).toBe('doubles');
        expect(res.value.matches[0].partnerName).toBe('Piotr');
        expect(res.value.careerStats.tournamentsWon).toBe(1);
      }
    });
  });

  describe('updatePlayerProfile', () => {
    it('rejects empty nickname if provided', async () => {
      const repo = createMockRepo();
      const res = await updatePlayerProfile(repo, 'user-1', { nickname: '   ' });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('invalid_input');
      }
    });

    it('trims fields and delegates to repository', async () => {
      const updateFn = vi.fn().mockResolvedValue(ok({ ...mockProfile, nickname: 'Domi' }));
      const repo = createMockRepo({ updatePlayerProfile: updateFn });

      const res = await updatePlayerProfile(repo, 'user-1', {
        nickname: ' Domi ',
        venueName: ' Steel Club ',
      });

      expect(res.ok).toBe(true);
      expect(updateFn).toHaveBeenCalledWith('user-1', {
        nickname: 'Domi',
        venueName: 'Steel Club',
        fullName: undefined,
        phone: undefined,
        avatarUrl: undefined,
      });
    });
  });

  describe('claimPlayerEntry', () => {
    it('rejects empty playerId', async () => {
      const repo = createMockRepo();
      const res = await claimPlayerEntry(repo, 'user-1', '');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('invalid_input');
      }
    });

    it('calls repository claimGuestPlayer', async () => {
      const claimFn = vi.fn().mockResolvedValue(ok(true));
      const repo = createMockRepo({ claimGuestPlayer: claimFn });

      const res = await claimPlayerEntry(repo, 'user-1', 'player-guest-1');
      expect(res.ok).toBe(true);
      expect(claimFn).toHaveBeenCalledWith('user-1', 'player-guest-1');
    });
  });

  describe('loadPublicPlayerProfile', () => {
    it('returns isOwner=true and unsanitized data when viewing own profile', async () => {
      const repo = createMockRepo({
        getPlayerProfile: vi.fn().mockResolvedValue({
          id: 'user-1',
          email: 'owner@example.com',
          fullName: 'Owner Player',
          nickname: 'Owner',
          avatarUrl: null,
          phone: '+48 111 222 333',
          createdAt: null,
        }),
      });

      const res = await loadPublicPlayerProfile(repo, 'user-1', 'user-1');
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.isOwner).toBe(true);
        expect(res.value.data.profile.email).toBe('owner@example.com');
        expect(res.value.data.profile.phone).toBe('+48 111 222 333');
      }
    });

    it('returns isOwner=false and stripped email/phone when viewing someone else profile or unauthenticated', async () => {
      const repo = createMockRepo({
        getPlayerProfile: vi.fn().mockResolvedValue({
          id: 'user-2',
          email: 'secret@example.com',
          fullName: 'Target Player',
          nickname: 'Target',
          avatarUrl: null,
          phone: '+48 999 888 777',
          nakkaPlayerId: 'Dominik Gaweł',
          nakkaStats: {
            nakkaId: 'Dominik Gaweł',
            name: 'Dominik Gaweł',
            threeDartAvg: 48.77,
            oneEighties: 3,
            importedAt: '2026-11-11T10:00:00Z',
          },
          createdAt: null,
          clubAffiliation: {
            clubId: 'c-1',
            clubName: 'Target Club',
            clubSlug: 'target-club',
            status: 'approved',
          },
        }),
      });

      const res = await loadPublicPlayerProfile(repo, 'user-2', null);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.isOwner).toBe(false);
        expect(res.value.data.profile.email).toBe('');
        expect(res.value.data.profile.phone).toBeNull();
        expect(res.value.data.profile.nickname).toBe('Target');
        expect(res.value.data.profile.clubAffiliation?.clubName).toBe('Target Club');
        expect(res.value.data.profile.nakkaPlayerId).toBe('Dominik Gaweł');
        expect(res.value.data.profile.nakkaStats?.threeDartAvg).toBe(48.77);
      }
    });
  });
});
