// Mappers between Supabase rows and pure domain League entities.
// Keeps database column conventions decoupled from domain models.

import type { LeagueRow, LeagueSeasonRow, LeagueParticipantRow } from '@/types/rows';
import type {
  League,
  LeagueSeason,
  LeagueParticipant,
  LeagueFormat,
  SeasonStatus,
  PointsScheme,
  ScheduleCadence,
  ProposedRound,
} from '@/domain/league/types';
import { DEFAULT_POINTS_SCHEME } from '@/domain/league/types';

export function mapLeagueRowToLeague(row: LeagueRow): League {
  return {
    id: row.id,
    organizerId: row.organizer_id,
    clubId: row.club_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    logoUrl: row.logo_url,
    format: (row.format as LeagueFormat) || 'circuit',
    isPrivate: row.is_private,
    allowGuests: row.allow_guests ?? true,
    requiresApproval: row.requires_approval ?? false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at ?? null,
  };
}

export function mapLeagueSeasonRowToSeason(row: LeagueSeasonRow): LeagueSeason {
  return {
    id: row.id,
    leagueId: row.league_id,
    name: row.name,
    slug: row.slug,
    status: (row.status as SeasonStatus) || 'draft',
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    totalRounds: row.total_rounds,
    bestNRounds: row.best_n_rounds,
    qualificationCutoff: row.qualification_cutoff,
    pointsScheme: (row.points_scheme as unknown as PointsScheme) || DEFAULT_POINTS_SCHEME,
    scheduleCadence: (row.schedule_cadence as ScheduleCadence) || 'weekly',
    cadenceDayOfWeek: row.cadence_day_of_week ?? 5,
    cadenceTime: row.cadence_time || '19:00',
    proposedRounds: Array.isArray(row.proposed_rounds) ? (row.proposed_rounds as unknown as ProposedRound[]) : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapLeagueParticipantRowToParticipant(
  row: LeagueParticipantRow
): LeagueParticipant {
  return {
    id: row.id,
    seasonId: row.season_id,
    userId: row.user_id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    clubId: row.club_id,
    createdAt: row.created_at,
  };
}
