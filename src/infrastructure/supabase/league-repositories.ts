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
import { determineTournamentPlacement, calculateTurnStats } from '@/domain/player/stats';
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
        .is('deleted_at', null)
        .maybeSingle();

      if (error || !data) return null;
      return mapLeagueRowToLeague(data as LeagueRow);
    },

    async getBySlug(slug: string): Promise<League | null> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('slug', slug)
        .is('deleted_at', null)
        .maybeSingle();

      if (error || !data) return null;
      return mapLeagueRowToLeague(data as LeagueRow);
    },

    async listPublicLeagues(): Promise<League[]> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('is_private', false)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return (data as LeagueRow[]).map(mapLeagueRowToLeague);
    },

    async listByOrganizer(organizerId: string): Promise<League[]> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('organizer_id', organizerId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return (data as LeagueRow[]).map(mapLeagueRowToLeague);
    },

    async listArchivedByOrganizer(organizerId: string): Promise<League[]> {
      // Auto-purge leagues deleted more than 30 days ago
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      await client
        .from('leagues')
        .delete()
        .eq('organizer_id', organizerId)
        .not('deleted_at', 'is', null)
        .lt('deleted_at', thirtyDaysAgo);

      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('organizer_id', organizerId)
        .not('deleted_at', 'is', null)
        .order('deleted_at', { ascending: false });

      if (error || !data) return [];
      return (data as LeagueRow[]).map(mapLeagueRowToLeague);
    },

    async listByClub(clubId: string): Promise<League[]> {
      const { data, error } = await client
        .from('leagues')
        .select('*')
        .eq('club_id', clubId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return (data as LeagueRow[]).map(mapLeagueRowToLeague);
    },

    async delete(id: string, organizerId: string): Promise<Result<true>> {
      const now = new Date().toISOString();
      const { error } = await client
        .from('leagues')
        .update({ deleted_at: now })
        .eq('id', id)
        .eq('organizer_id', organizerId);

      if (error) {
        return err('unexpected', error.message);
      }
      return ok(true);
    },

    async restore(id: string, organizerId: string): Promise<Result<true>> {
      const { error } = await client
        .from('leagues')
        .update({ deleted_at: null })
        .eq('id', id)
        .eq('organizer_id', organizerId);

      if (error) {
        return err('unexpected', error.message);
      }
      return ok(true);
    },

    async permanentDelete(id: string, organizerId: string): Promise<Result<true>> {
      const { error } = await client
        .from('leagues')
        .delete()
        .eq('id', id)
        .eq('organizer_id', organizerId);

      if (error) {
        return err('unexpected', error.message);
      }
      return ok(true);
    },
  };
}

async function syncSeasonParticipants(client: Db, seasonId: string): Promise<void> {
  // 1. Fetch tournaments linked to this season
  const { data: tournaments } = await client
    .from('tournaments')
    .select('id')
    .eq('league_season_id', seasonId)
    .is('deleted_at', null);

  if (!tournaments || tournaments.length === 0) return;

  const tournamentIds = tournaments.map((t) => t.id);

  // 2. Fetch all players from these tournaments
  const { data: players } = await client
    .from('players')
    .select('id, nickname, user_id')
    .in('tournament_id', tournamentIds)
    .is('deleted_at', null);

  if (!players || players.length === 0) return;

  // 3. Fetch existing league participants
  const { data: existing } = await client
    .from('league_participants')
    .select('id, display_name, user_id')
    .eq('season_id', seasonId);

  const existingList = existing || [];

  // 4. Identify players not yet enrolled
  const toInsert: Array<{
    season_id: string;
    display_name: string;
    user_id: string | null;
    avatar_url?: string | null;
  }> = [];

  const seenInBatch = new Set<string>();

  const userIds = players.map((p) => p.user_id).filter(Boolean) as string[];
  const userAvatarMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profs } = await client
      .from('profiles')
      .select('id, avatar_url')
      .in('id', userIds);
    (profs || []).forEach((p) => {
      if (p.avatar_url) userAvatarMap.set(p.id, p.avatar_url);
    });
  }

  for (const player of players) {
    const trimmedNick = player.nickname?.trim();
    if (!trimmedNick) continue;

    const alreadyEnrolled = existingList.some(
      (ep) =>
        (player.user_id && ep.user_id && player.user_id === ep.user_id) ||
        ep.display_name.trim().toLowerCase() === trimmedNick.toLowerCase()
    );

    const batchKey = player.user_id ? `u:${player.user_id}` : `n:${trimmedNick.toLowerCase()}`;

    if (!alreadyEnrolled && !seenInBatch.has(batchKey)) {
      seenInBatch.add(batchKey);
      toInsert.push({
        season_id: seasonId,
        display_name: trimmedNick,
        user_id: player.user_id || null,
        avatar_url: player.user_id ? userAvatarMap.get(player.user_id) || null : null,
      });
    }
  }

  if (toInsert.length > 0) {
    await client.from('league_participants').insert(toInsert);
  }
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
      await syncSeasonParticipants(client, seasonId);
      const { data, error } = await client
        .from('league_participants')
        .select('*')
        .eq('season_id', seasonId)
        .order('display_name', { ascending: true });

      if (error || !data) return [];

      const participants = (data as LeagueParticipantRow[]).map(mapLeagueParticipantRowToParticipant);
      const userIds = participants.map((p) => p.userId).filter(Boolean) as string[];

      let enrichedParticipants = participants;
      if (userIds.length > 0) {
        const { data: profs } = await client
          .from('profiles')
          .select('id, avatar_url')
          .in('id', userIds);

        if (profs && profs.length > 0) {
          const profileMap = new Map<string, string>();
          profs.forEach((pr) => {
            if (pr.avatar_url) profileMap.set(pr.id, pr.avatar_url);
          });

          enrichedParticipants = participants.map((p) => {
            const liveAvatar = p.userId ? profileMap.get(p.userId) : null;
            return {
              ...p,
              avatarUrl: liveAvatar || p.avatarUrl,
            };
          });
        }
      }

      // Also enrich with doubles player IDs/names from tournament players if available
      const { data: tournaments } = await client
        .from('tournaments')
        .select('id')
        .eq('league_season_id', seasonId)
        .is('deleted_at', null);

      if (tournaments && tournaments.length > 0) {
        const tIds = tournaments.map((t) => t.id);
        const { data: tourneyPlayers } = await client
          .from('players')
          .select('id, nickname, user_id, team_player1_name, team_player2_name, team_player1_user_id, team_player2_user_id')
          .in('tournament_id', tIds)
          .is('deleted_at', null);

        if (tourneyPlayers && tourneyPlayers.length > 0) {
          return enrichedParticipants.map((p) => {
            const matched = tourneyPlayers.find(
              (tp) =>
                (p.userId && tp.user_id && p.userId === tp.user_id) ||
                tp.nickname?.trim().toLowerCase() === p.displayName.trim().toLowerCase()
            );
            if (matched) {
              return {
                ...p,
                teamPlayer1Id: matched.team_player1_user_id || undefined,
                teamPlayer2Id: matched.team_player2_user_id || undefined,
                teamPlayer1Name: matched.team_player1_name || undefined,
                teamPlayer2Name: matched.team_player2_name || undefined,
              };
            }
            return p;
          });
        }
      }

      return enrichedParticipants;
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

      await syncSeasonParticipants(client, seasonId);

      return ok(true);
    },

    async getSeasonRoundsData(seasonId: string): Promise<TournamentRoundInput[]> {
      // 1. Sync participants from all tournaments linked to this season
      await syncSeasonParticipants(client, seasonId);

      // 2. Fetch tournaments linked to this season
      const { data: tournaments, error: tournError } = await client
        .from('tournaments')
        .select('id, name, public_slug, created_at, round_number, status, is_private')
        .eq('league_season_id', seasonId)
        .is('deleted_at', null)
        .order('round_number', { ascending: true });

      if (tournError || !tournaments) return [];

      // 3. Fetch all season participants
      const { data: participants } = await client
        .from('league_participants')
        .select('id, display_name, user_id')
        .eq('season_id', seasonId);

      const rounds: TournamentRoundInput[] = [];

      for (const t of tournaments) {
        const roundNum = t.round_number || (rounds.length + 1);

        // Fetch tournament matches
        const { data: matches } = await client
          .from('matches')
          .select('id, round, status, winner_id, player1_id, player2_id, player1_legs_won, player2_legs_won, next_match_id, player1_average, player2_average')
          .eq('tournament_id', t.id);

        const tournamentMatches = matches || [];

        // Fetch tournament players
        const { data: players } = await client
          .from('players')
          .select('id, nickname, user_id')
          .eq('tournament_id', t.id)
          .is('deleted_at', null);

        // Fetch throws for turn statistics if matches exist
        const throwsByPlayer = new Map<string, Array<{ pointsScored: number; isBust: boolean; scoreBefore: number; scoreAfter: number }>>();
        if (tournamentMatches.length > 0) {
          const matchIds = tournamentMatches.map((m) => m.id);
          const { data: throws } = await client
            .from('throws')
            .select('player_id, points_scored, is_bust, score_before, score_after')
            .in('match_id', matchIds);

          if (throws) {
            for (const th of throws) {
              if (!th.player_id) continue;
              const arr = throwsByPlayer.get(th.player_id) || [];
              arr.push({
                pointsScored: th.points_scored,
                isBust: Boolean(th.is_bust),
                scoreBefore: th.score_before,
                scoreAfter: th.score_after,
              });
              throwsByPlayer.set(th.player_id, arr);
            }
          }
        }

        const results: TournamentRoundInput['results'] = [];

        if (players && participants) {
          for (const player of players) {
            // Determine tournament placement
            const placementKey = determineTournamentPlacement(
              t.status,
              tournamentMatches.map((m) => ({
                id: m.id,
                roundNumber: m.round,
                winnerId: m.winner_id,
                player1Id: m.player1_id,
                player2Id: m.player2_id,
                nextMatchId: m.next_match_id,
              })),
              player.id
            );

            // Compute legs won and lost in this tournament
            let legsWon = 0;
            let legsLost = 0;
            for (const m of tournamentMatches) {
              if (m.player1_id === player.id) {
                legsWon += m.player1_legs_won || 0;
                legsLost += m.player2_legs_won || 0;
              } else if (m.player2_id === player.id) {
                legsWon += m.player2_legs_won || 0;
                legsLost += m.player1_legs_won || 0;
              }
            }

            // Compute turn statistics (averages, 180s, checkouts)
            const playerThrows = throwsByPlayer.get(player.id) || [];
            let threeDartAvg: number | null = null;
            let highestCheckout: number | null = null;
            let count180 = 0;

            if (playerThrows.length > 0) {
              const stats = calculateTurnStats(playerThrows);
              threeDartAvg = stats.threeDartAvg;
              highestCheckout = stats.highestCheckout;
              count180 = stats.count180;
            } else {
              // Fallback to match averages if throws are not logged
              let sumAvg = 0;
              let countAvg = 0;
              for (const m of tournamentMatches) {
                if (m.player1_id === player.id && m.player1_average) {
                  sumAvg += m.player1_average;
                  countAvg++;
                } else if (m.player2_id === player.id && m.player2_average) {
                  sumAvg += m.player2_average;
                  countAvg++;
                }
              }
              if (countAvg > 0) {
                threeDartAvg = Number((sumAvg / countAvg).toFixed(2));
              }
            }

            // Match tournament player to league participant (user_id first, then normalized display name)
            const matchedParticipant = participants.find((p) =>
              (player.user_id && p.user_id && player.user_id === p.user_id) ||
              p.display_name.trim().toLowerCase() === player.nickname.trim().toLowerCase()
            );

            if (matchedParticipant) {
              results.push({
                participantId: matchedParticipant.id,
                placementKey,
                legsWon,
                legsLost,
                threeDartAvg,
                highestCheckout,
                count180,
              });
            }
          }
        }

        rounds.push({
          roundNumber: roundNum,
          tournamentId: t.id,
          tournamentName: t.name,
          tournamentDate: t.created_at,
          status: t.status,
          isPrivate: Boolean(t.is_private),
          publicSlug: t.public_slug,
          results,
        });
      }

      return rounds;
    },
  };
}
