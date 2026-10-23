import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database';
import type {
  LeagueRow,
  LeagueSeasonRow,
  LeagueParticipantRow,
} from '@/types/rows';
import type {
  LeagueRepository,
  LeagueSeasonRepository,
  CreateLeagueInput,
  UpdateLeagueInput,
  CreateSeasonInput,
  RegisterLeagueParticipantInput,
} from '@/application/league/ports';
import type {
  League,
  LeagueSeason,
  LeagueParticipant,
  SeasonStatus,
  TournamentRoundInput,
} from '@/domain/league/types';
import {
  mapLeagueRowToLeague,
  mapLeagueSeasonRowToSeason,
  mapLeagueParticipantRowToParticipant,
} from './league-mappers';
import { err, ok, type Result } from '@/lib/result';

export type Db = SupabaseClient<Database>;

function generateSlug(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const rand = Math.random().toString(36).substring(2, 6);
  return `${base || 'league'}-${rand}`;
}

export function createSupabaseLeagueRepository(client: Db): LeagueRepository {
  return {
    async create(input: CreateLeagueInput): Promise<Result<League>> {
      const slug = input.slug || generateSlug(input.name);
      const { data, error } = await client
        .from('leagues')
        .insert({
          organizer_id: input.organizerId,
          club_id: input.clubId || null,
          name: input.name,
          slug,
          description: input.description || null,
          logo_url: input.logoUrl || null,
          format: input.format || 'circuit',
          is_private: input.isPrivate || false,
          allow_guests: input.allowGuests ?? true,
          requires_approval: input.requiresApproval ?? false,
        })
        .select()
        .single();

      if (error || !data) {
        return err('unexpected', error?.message || 'Failed to create league');
      }

      return ok(mapLeagueRowToLeague(data as LeagueRow));
    },

    async update(input: UpdateLeagueInput): Promise<Result<League>> {
      const updateData: Partial<LeagueRow> = {};
      if (input.name !== undefined) updateData.name = input.name;
      if (input.slug !== undefined) updateData.slug = input.slug;
      if (input.clubId !== undefined) updateData.club_id = input.clubId;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.logoUrl !== undefined) updateData.logo_url = input.logoUrl;
      if (input.format !== undefined) updateData.format = input.format;
      if (input.isPrivate !== undefined) updateData.is_private = input.isPrivate;
      if (input.allowGuests !== undefined) updateData.allow_guests = input.allowGuests;
      if (input.requiresApproval !== undefined) updateData.requires_approval = input.requiresApproval;

      const { data, error } = await client
        .from('leagues')
        .update(updateData)
        .eq('id', input.id)
        .select()
        .single();

      if (error || !data) {
        return err('unexpected', error?.message || 'Failed to update league');
      }

      return ok(mapLeagueRowToLeague(data as LeagueRow));
    },

    async getById(id: string): Promise<League | null> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error || !data) return null;
      return mapLeagueRowToLeague(data as LeagueRow);
    },

    async getBySlug(slug: string): Promise<League | null> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (error || !data) return null;
      return mapLeagueRowToLeague(data as LeagueRow);
    },

    async listPublicLeagues(): Promise<League[]> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('is_private', false)
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return (data as LeagueRow[]).map(mapLeagueRowToLeague);
    },

    async listByOrganizer(organizerId: string): Promise<League[]> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('organizer_id', organizerId)
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return (data as LeagueRow[]).map(mapLeagueRowToLeague);
    },

    async listByClub(clubId: string): Promise<League[]> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('club_id', clubId)
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return (data as LeagueRow[]).map(mapLeagueRowToLeague);
    },
  };
}

export function createSupabaseLeagueSeasonRepository(client: Db): LeagueSeasonRepository {
  return {
    async create(input: CreateSeasonInput): Promise<Result<LeagueSeason>> {
      const slug = input.slug || generateSlug(input.name);
      const { data, error } = await client
        .from('league_seasons')
        .insert({
          league_id: input.leagueId,
          name: input.name,
          slug,
          status: 'draft',
          starts_at: input.startsAt || null,
          ends_at: input.endsAt || null,
          total_rounds: input.totalRounds || 10,
          best_n_rounds: input.bestNRounds ?? null,
          qualification_cutoff: input.qualificationCutoff ?? null,
          points_scheme: (input.pointsScheme as unknown as Json) || undefined,
          schedule_cadence: input.scheduleCadence || 'weekly',
          cadence_day_of_week: input.cadenceDayOfWeek ?? 5,
          cadence_time: input.cadenceTime || '19:00',
          proposed_rounds: (input.proposedRounds as unknown as Json) || [],
        })
        .select()
        .single();

      if (error || !data) {
        return err('unexpected', error?.message || 'Failed to create season');
      }

      return ok(mapLeagueSeasonRowToSeason(data as LeagueSeasonRow));
    },

    async getById(id: string): Promise<LeagueSeason | null> {
      const { data, error } = await client
        .from('league_seasons')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error || !data) return null;
      return mapLeagueSeasonRowToSeason(data as LeagueSeasonRow);
    },

    async getBySlug(leagueId: string, slug: string): Promise<LeagueSeason | null> {
      const { data, error } = await client
        .from('league_seasons')
        .select('*')
        .eq('league_id', leagueId)
        .eq('slug', slug)
        .maybeSingle();

      if (error || !data) return null;
      return mapLeagueSeasonRowToSeason(data as LeagueSeasonRow);
    },

    async listByLeague(leagueId: string): Promise<LeagueSeason[]> {
      const { data, error } = await client
        .from('league_seasons')
        .select('*')
        .eq('league_id', leagueId)
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return (data as LeagueSeasonRow[]).map(mapLeagueSeasonRowToSeason);
    },

    async updateStatus(seasonId: string, status: SeasonStatus): Promise<Result<LeagueSeason>> {
      const { data, error } = await client
        .from('league_seasons')
        .update({ status })
        .eq('id', seasonId)
        .select()
        .single();

      if (error || !data) {
        return err('unexpected', error?.message || 'Failed to update season status');
      }

      return ok(mapLeagueSeasonRowToSeason(data as LeagueSeasonRow));
    },

    async registerParticipant(input: RegisterLeagueParticipantInput): Promise<Result<LeagueParticipant>> {
      const { data, error } = await client
        .from('league_participants')
        .insert({
          season_id: input.seasonId,
          display_name: input.displayName,
          user_id: input.userId || null,
          avatar_url: input.avatarUrl || null,
          club_id: input.clubId || null,
        })
        .select()
        .single();

      if (error || !data) {
        return err('unexpected', error?.message || 'Failed to register participant');
      }

      return ok(mapLeagueParticipantRowToParticipant(data as LeagueParticipantRow));
    },

    async listParticipants(seasonId: string): Promise<LeagueParticipant[]> {
      const { data, error } = await client
        .from('league_participants')
        .select('*')
        .eq('season_id', seasonId)
        .order('display_name', { ascending: true });

      if (error || !data) return [];
      return (data as LeagueParticipantRow[]).map(mapLeagueParticipantRowToParticipant);
    },

    async addTournamentToSeason(
      seasonId: string,
      tournamentId: string,
      roundNumber: number
    ): Promise<Result<true>> {
      const { error } = await client
        .from('tournaments')
        .update({
          league_season_id: seasonId,
          round_number: roundNumber,
        })
        .eq('id', tournamentId);

      if (error) {
        return err('unexpected', error.message);
      }

      return ok(true);
    },

    async getSeasonRoundsData(seasonId: string): Promise<TournamentRoundInput[]> {
      // 1. Fetch tournaments linked to this season
      const { data: tournaments, error: tournError } = await client
        .from('tournaments')
        .select('id, name, created_at, round_number, status')
        .eq('league_season_id', seasonId)
        .order('round_number', { ascending: true });

      if (tournError || !tournaments) return [];

      // 2. Map tournaments into TournamentRoundInput
      const rounds: TournamentRoundInput[] = [];

      for (const t of tournaments) {
        const roundNum = t.round_number || (rounds.length + 1);

        // Fetch tournament players and their matches to map round results
        const { data: players } = await client
          .from('players')
          .select('id, nickname, user_id')
          .eq('tournament_id', t.id);

        const { data: participants } = await client
          .from('league_participants')
          .select('id, display_name, user_id')
          .eq('season_id', seasonId);

        const results: TournamentRoundInput['results'] = [];

        if (players && participants) {
          for (const player of players) {
            // Match tournament player to league participant (by user_id first, then normalized display name)
            const matchedParticipant = participants.find((p) =>
              (player.user_id && p.user_id && player.user_id === p.user_id) ||
              p.display_name.trim().toLowerCase() === player.nickname.trim().toLowerCase()
            );

            if (matchedParticipant) {
              results.push({
                participantId: matchedParticipant.id,
                placementKey: 'participant',
                legsWon: 0,
                legsLost: 0,
              });
            }
          }
        }

        rounds.push({
          roundNumber: roundNum,
          tournamentId: t.id,
          tournamentName: t.name,
          tournamentDate: t.created_at,
          results,
        });
      }

      return rounds;
    },
  };
}
