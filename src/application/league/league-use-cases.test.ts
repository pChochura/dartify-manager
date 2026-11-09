import { describe, it, expect, beforeEach } from 'vitest';
import { ok, err } from '@/lib/result';
import {
  createLeagueUseCase,
  createSeasonUseCase,
  registerLeagueParticipantUseCase,
  addTournamentToSeasonUseCase,
  getSeasonDetailViewUseCase,
  deleteLeagueUseCase,
  restoreLeagueUseCase,
  permanentDeleteLeagueUseCase,
} from './league-use-cases';
import type {
  LeagueRepository,
  LeagueSeasonRepository,
  CreateLeagueInput,
  CreateSeasonInput,
  RegisterLeagueParticipantInput,
} from './ports';
import type {
  League,
  LeagueSeason,
  LeagueParticipant,
  SeasonStatus,
  TournamentRoundInput,
} from '@/domain/league/types';
import { DEFAULT_POINTS_SCHEME } from '@/domain/league/types';

class FakeLeagueRepository implements LeagueRepository {
  public leagues: League[] = [];

  async create(input: CreateLeagueInput) {
    const league: League = {
      id: `league-${this.leagues.length + 1}`,
      organizerId: input.organizerId,
      clubId: input.clubId || null,
      name: input.name,
      slug: input.slug || input.name.toLowerCase().replace(/\s+/g, '-'),
      description: input.description || null,
      logoUrl: input.logoUrl || null,
      format: input.format || 'circuit',
      isPrivate: input.isPrivate || false,
      allowGuests: input.allowGuests ?? true,
      requiresApproval: input.requiresApproval ?? false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.leagues.push(league);
    return ok(league);
  }

  async update(input: { id: string } & Partial<League>) {
    const league = this.leagues.find((l) => l.id === input.id);
    if (!league) return err('not_found', 'League not found');
    Object.assign(league, input);
    return ok(league);
  }

  async getById(id: string) {
    return this.leagues.find((l) => l.id === id && !l.deletedAt) || null;
  }

  async getBySlug(slug: string) {
    return this.leagues.find((l) => l.slug === slug && !l.deletedAt) || null;
  }

  async listPublicLeagues() {
    return this.leagues.filter((l) => !l.isPrivate && !l.deletedAt);
  }

  async listByOrganizer(organizerId: string) {
    return this.leagues.filter((l) => l.organizerId === organizerId && !l.deletedAt);
  }

  async listArchivedByOrganizer(organizerId: string) {
    return this.leagues.filter((l) => l.organizerId === organizerId && Boolean(l.deletedAt));
  }

  async listByClub(clubId: string) {
    return this.leagues.filter((l) => l.clubId === clubId && !l.deletedAt);
  }

  async delete(id: string, organizerId: string) {
    const league = this.leagues.find((l) => l.id === id && l.organizerId === organizerId);
    if (!league) return err('not_found', 'League not found');
    league.deletedAt = new Date().toISOString();
    return ok(true as const);
  }

  async restore(id: string, organizerId: string) {
    const league = this.leagues.find((l) => l.id === id && l.organizerId === organizerId);
    if (!league) return err('not_found', 'League not found');
    league.deletedAt = null;
    return ok(true as const);
  }

  async permanentDelete(id: string, organizerId: string) {
    const idx = this.leagues.findIndex((l) => l.id === id && l.organizerId === organizerId);
    if (idx === -1) return err('not_found', 'League not found');
    this.leagues.splice(idx, 1);
    return ok(true as const);
  }
}

class FakeLeagueSeasonRepository implements LeagueSeasonRepository {
  public seasons: LeagueSeason[] = [];
  public participants: LeagueParticipant[] = [];
  public tournamentRounds: { seasonId: string; tournamentId: string; roundNumber: number }[] = [];
  public roundsData: Record<string, TournamentRoundInput[]> = {};

  async create(input: CreateSeasonInput) {
    const season: LeagueSeason = {
      id: `season-${this.seasons.length + 1}`,
      leagueId: input.leagueId,
      name: input.name,
      slug: input.slug || input.name.toLowerCase().replace(/\s+/g, '-'),
      status: 'draft',
      startsAt: input.startsAt || null,
      endsAt: input.endsAt || null,
      totalRounds: input.totalRounds || 10,
      bestNRounds: input.bestNRounds ?? 8,
      qualificationCutoff: input.qualificationCutoff ?? 8,
      pointsScheme: input.pointsScheme || DEFAULT_POINTS_SCHEME,
      scheduleCadence: input.scheduleCadence || 'weekly',
      cadenceDayOfWeek: input.cadenceDayOfWeek ?? 5,
      cadenceTime: input.cadenceTime || '19:00',
      proposedRounds: input.proposedRounds || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.seasons.push(season);
    return ok(season);
  }

  async getById(id: string) {
    return this.seasons.find((s) => s.id === id) || null;
  }

  async getBySlug(leagueId: string, slug: string) {
    return this.seasons.find((s) => s.leagueId === leagueId && s.slug === slug) || null;
  }

  async listByLeague(leagueId: string) {
    return this.seasons.filter((s) => s.leagueId === leagueId);
  }

  async updateStatus(seasonId: string, status: SeasonStatus) {
    const season = this.seasons.find((s) => s.id === seasonId);
    if (!season) return err('not_found', 'Season not found');
    season.status = status;
    return ok(season);
  }

  async registerParticipant(input: RegisterLeagueParticipantInput) {
    const participant: LeagueParticipant = {
      id: `p-${this.participants.length + 1}`,
      seasonId: input.seasonId,
      userId: input.userId || null,
      displayName: input.displayName,
      avatarUrl: input.avatarUrl || null,
      clubId: input.clubId || null,
      createdAt: new Date().toISOString(),
    };
    this.participants.push(participant);
    return ok(participant);
  }

  async listParticipants(seasonId: string) {
    return this.participants.filter((p) => p.seasonId === seasonId);
  }

  async addTournamentToSeason(seasonId: string, tournamentId: string, roundNumber: number) {
    this.tournamentRounds.push({ seasonId, tournamentId, roundNumber });
    return ok(true as const);
  }

  async getSeasonRoundsData(seasonId: string) {
    return this.roundsData[seasonId] || [];
  }
}

describe('League Use Cases', () => {
  let leagueRepo: FakeLeagueRepository;
  let seasonRepo: FakeLeagueSeasonRepository;

  beforeEach(() => {
    leagueRepo = new FakeLeagueRepository();
    seasonRepo = new FakeLeagueSeasonRepository();
  });

  it('creates a league successfully', async () => {
    const res = await createLeagueUseCase(leagueRepo, {
      organizerId: 'org-1',
      name: 'Friday Masters League',
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.name).toBe('Friday Masters League');
      expect(res.value.slug).toBe('friday-masters-league');
    }
  });

  it('rejects league creation with empty name', async () => {
    const res = await createLeagueUseCase(leagueRepo, {
      organizerId: 'org-1',
      name: '   ',
    });

    expect(res.ok).toBe(false);
  });

  it('creates a season within an existing league', async () => {
    const leagueRes = await createLeagueUseCase(leagueRepo, {
      organizerId: 'org-1',
      name: 'Dart Masters',
    });
    expect(leagueRes.ok).toBe(true);
    if (!leagueRes.ok) return;

    const seasonRes = await createSeasonUseCase(leagueRepo, seasonRepo, {
      leagueId: leagueRes.value.id,
      name: 'Season 1 - Spring 2026',
      totalRounds: 10,
      bestNRounds: 8,
    });

    expect(seasonRes.ok).toBe(true);
    if (seasonRes.ok) {
      expect(seasonRes.value.name).toBe('Season 1 - Spring 2026');
      expect(seasonRes.value.bestNRounds).toBe(8);

      const linkRes = await addTournamentToSeasonUseCase(
        seasonRepo,
        seasonRes.value.id,
        'tourn-1',
        1
      );
      expect(linkRes.ok).toBe(true);
      expect(seasonRepo.tournamentRounds).toHaveLength(1);
    }
  });

  it('registers participants and calculates season detail view with standings', async () => {
    const leagueRes = await createLeagueUseCase(leagueRepo, {
      organizerId: 'org-1',
      name: 'Dart Masters',
    });
    if (!leagueRes.ok) return;

    const seasonRes = await createSeasonUseCase(leagueRepo, seasonRepo, {
      leagueId: leagueRes.value.id,
      name: 'Spring 2026',
      qualificationCutoff: 2,
    });
    if (!seasonRes.ok) return;
    const seasonId = seasonRes.value.id;

    const p1 = await registerLeagueParticipantUseCase(seasonRepo, {
      seasonId,
      displayName: 'Alice',
    });
    const p2 = await registerLeagueParticipantUseCase(seasonRepo, {
      seasonId,
      displayName: 'Bob',
    });
    if (!p1.ok || !p2.ok) return;

    // Mock round 1 data
    seasonRepo.roundsData[seasonId] = [
      {
        roundNumber: 1,
        tournamentId: 't1',
        tournamentName: 'Kickoff Open',
        results: [
          { participantId: p1.value.id, placementKey: 'winner', legsWon: 5, legsLost: 1 },
          { participantId: p2.value.id, placementKey: 'runner_up', legsWon: 3, legsLost: 5 },
        ],
      },
    ];

    const detailRes = await getSeasonDetailViewUseCase(leagueRepo, seasonRepo, seasonId);
    expect(detailRes.ok).toBe(true);
    if (detailRes.ok) {
      expect(detailRes.value.participants).toHaveLength(2);
      expect(detailRes.value.standings).toHaveLength(2);
      expect(detailRes.value.standings[0].displayName).toBe('Alice');
      expect(detailRes.value.standings[0].rank).toBe(1);
      expect(detailRes.value.standings[0].isInQualificationZone).toBe(true);
      expect(detailRes.value.standings[1].displayName).toBe('Bob');
      expect(detailRes.value.standings[1].rank).toBe(2);
      expect(detailRes.value.standings[1].isInQualificationZone).toBe(true);
    }
  });

  it('deletes a league when requested by the owner', async () => {
    const leagueRes = await createLeagueUseCase(leagueRepo, {
      organizerId: 'org-1',
      name: 'Temporary League',
    });
    expect(leagueRes.ok).toBe(true);
    if (!leagueRes.ok) return;

    const delRes = await deleteLeagueUseCase(leagueRepo, 'org-1', leagueRes.value.id);
    expect(delRes.ok).toBe(true);

    const check = await leagueRepo.getById(leagueRes.value.id);
    expect(check).toBeNull();

    const archived = await leagueRepo.listArchivedByOrganizer('org-1');
    expect(archived.length).toBe(1);
    expect(archived[0].id).toBe(leagueRes.value.id);
  });

  it('restores a soft-deleted league back to active list', async () => {
    const leagueRes = await createLeagueUseCase(leagueRepo, {
      organizerId: 'org-1',
      name: 'Restorable League',
    });
    expect(leagueRes.ok).toBe(true);
    if (!leagueRes.ok) return;

    await deleteLeagueUseCase(leagueRepo, 'org-1', leagueRes.value.id);
    expect(await leagueRepo.getById(leagueRes.value.id)).toBeNull();

    const restoreRes = await restoreLeagueUseCase(leagueRepo, 'org-1', leagueRes.value.id);
    expect(restoreRes.ok).toBe(true);

    const check = await leagueRepo.getById(leagueRes.value.id);
    expect(check).not.toBeNull();
    expect(check?.name).toBe('Restorable League');

    const archived = await leagueRepo.listArchivedByOrganizer('org-1');
    expect(archived.length).toBe(0);
  });

  it('permanently deletes a league from repository', async () => {
    const leagueRes = await createLeagueUseCase(leagueRepo, {
      organizerId: 'org-1',
      name: 'Doomed League',
    });
    expect(leagueRes.ok).toBe(true);
    if (!leagueRes.ok) return;

    await deleteLeagueUseCase(leagueRepo, 'org-1', leagueRes.value.id);
    const permRes = await permanentDeleteLeagueUseCase(leagueRepo, 'org-1', leagueRes.value.id);
    expect(permRes.ok).toBe(true);

    const archived = await leagueRepo.listArchivedByOrganizer('org-1');
    expect(archived.length).toBe(0);
  });

  it('rejects league deletion when requested by non-owner', async () => {
    const leagueRes = await createLeagueUseCase(leagueRepo, {
      organizerId: 'org-1',
      name: 'Protected League',
    });
    expect(leagueRes.ok).toBe(true);
    if (!leagueRes.ok) return;

    const delRes = await deleteLeagueUseCase(leagueRepo, 'intruder-99', leagueRes.value.id);
    expect(delRes.ok).toBe(false);

    const check = await leagueRepo.getById(leagueRes.value.id);
    expect(check).not.toBeNull();
  });
});
