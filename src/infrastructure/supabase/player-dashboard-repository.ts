import type { PlayerDashboardRepository } from '@/application/player/ports';
import { withActivePlayerCount } from './read-models/listing-views';
import { resolveTeamDisplayName } from '@/domain/match/doubles-rotation';
import {
  calculateTurnStats,
  determineTournamentPlacement,
  type PlayerMatchLegSummary,
  type PlayerMatchRecord,
  type PlayerTournamentSummary,
  type PlayerLeagueSeasonSummary,
  type PlayerOrganizerApplication,
  type NakkaProfileSnapshot,
  type ScoreBandsTuple,
} from '@/domain/player/stats';
import { computeDartifyMatchTelemetry } from '@/domain/player/extended-stats';
import { calculateSeasonStandings } from '@/domain/league/standings';
import type { LeagueParticipant, TournamentRoundInput, PointsScheme } from '@/domain/league/types';
import { err, ok } from '@/lib/result';
import type { Database } from '@/types/database';
import type { Db } from './match-mappers';
import { isMissingOptionalThrowColumnError } from './throws-writes';
import { loadClubRefs } from './read-models/tournament-views';

function parseNakkaStatsSnapshot(raw: unknown): NakkaProfileSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.nakkaId !== 'string' || typeof obj.threeDartAvg !== 'number') {
    return null;
  }
  return raw as NakkaProfileSnapshot;
}

interface ParticipationSeasonJoined {
  id: string;
  name: string;
  slug: string;
  status: 'draft' | 'in_progress' | 'completed' | 'archived';
  total_rounds: number;
  best_n_rounds: number | null;
  qualification_cutoff: number | null;
  points_scheme: unknown;
  leagues: {
    id: string;
    name: string;
    slug: string;
    clubs: {
      name: string;
    } | null;
  } | null;
}

export function createPlayerDashboardRepository(db: Db): PlayerDashboardRepository {
  return {
    async getPlayerProfile(userId) {
      const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!UUID_REGEX.test(userId)) {
        return null;
      }

      let data = null;
      const { data: prof } = await db
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      data = prof;

      if (!data) {
        // Fetch user from auth to auto-seed profile row
        const { data: authData } = await db.auth.getUser();
        if (authData?.user && authData.user.id === userId) {
          const user = authData.user;
          const defaultNickname = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Player';
          const { data: newProfile } = await db
            .from('profiles')
            .upsert({
              id: userId,
              email: user.email || '',
              full_name: user.user_metadata?.full_name || null,
              nickname: defaultNickname,
            })
            .select('*')
            .single();
          data = newProfile;
        }
      }

      if (!data) {
        // Check if userId is a player row in players table that points to a registered user
        const { data: playerRow } = await db
          .from('players')
          .select('id, nickname, created_at, user_id')
          .eq('id', userId)
          .maybeSingle();

        if (playerRow?.user_id) {
          return this.getPlayerProfile(playerRow.user_id);
        }

        return null;
      }

      // Fetch active club membership and latest organizer application in parallel
      const [{ data: membershipData }, { data: latestApp }] = await Promise.all([
        db
          .from('club_memberships')
          .select('club_id, status, clubs(id, name, slug)')
          .eq('user_id', data.id)
          .in('status', ['pending', 'approved', 'rejected'])
          .order('requested_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        db
          .from('organizer_applications')
          .select('id, venue_name, city, phone, notes, status, rejection_reason, created_at')
          .eq('user_id', data.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      let clubAffiliation = null;
      if (membershipData && membershipData.clubs) {
        const clubObj = membershipData.clubs as unknown as { id: string; name: string; slug: string };
        clubAffiliation = {
          clubId: clubObj.id,
          clubName: clubObj.name,
          clubSlug: clubObj.slug,
          status: membershipData.status as 'pending' | 'approved' | 'rejected',
        };
      }

      let organizerApplication: PlayerOrganizerApplication | null = null;
      if (latestApp) {
        organizerApplication = {
          id: latestApp.id,
          venueName: latestApp.venue_name,
          city: latestApp.city,
          phone: latestApp.phone,
          notes: latestApp.notes,
          status: latestApp.status as 'pending' | 'approved' | 'rejected',
          rejectionReason: latestApp.rejection_reason,
          createdAt: latestApp.created_at,
        };
      }

      // Read public Nakka profile integration directly from public.profiles so
      // both unauthenticated visitors and signed-in viewers see linked Nakka data.
      let nakkaPlayerId =
        typeof data.nakka_player_id === 'string' && data.nakka_player_id.trim().length > 0
          ? data.nakka_player_id.trim()
          : null;
      let nakkaStats = parseNakkaStatsSnapshot(data.nakka_stats);

      // Legacy self-healing fallback: if the owner has Nakka metadata in auth.user_metadata
      // from before the profiles columns existed, mirror it to public.profiles automatically.
      if (!nakkaPlayerId || !nakkaStats) {
        const { data: authData } = await db.auth.getUser();
        const isCurrentAuthUser = authData?.user && authData.user.id === data.id;
        if (isCurrentAuthUser) {
          const metaId =
            typeof authData.user.user_metadata?.nakka_player_id === 'string' &&
            authData.user.user_metadata.nakka_player_id.trim().length > 0
              ? authData.user.user_metadata.nakka_player_id.trim()
              : null;
          const metaStats = parseNakkaStatsSnapshot(authData.user.user_metadata?.nakka_stats);

          if (metaId || metaStats) {
            const nextId = nakkaPlayerId ?? metaId;
            const nextStats = nakkaStats ?? metaStats;
            if (nextId !== nakkaPlayerId || nextStats !== nakkaStats) {
              nakkaPlayerId = nextId;
              nakkaStats = nextStats;
              await db
                .from('profiles')
                .update({
                  nakka_player_id: nextId,
                  nakka_stats:
                    nextStats as unknown as Database['public']['Tables']['profiles']['Update']['nakka_stats'],
                  updated_at: new Date().toISOString(),
                })
                .eq('id', data.id);
            }
          }
        }
      }

      return {
        id: data.id,
        email: data.email,
        fullName: data.full_name,
        nickname: data.nickname,
        avatarUrl: data.avatar_url,
        venueName: data.venue_name,
        phone: data.phone,
        address: data.address,
        venueImageUrl: data.venue_image_url,
        venueDescription: data.venue_description,
        website: data.website,
        role: data.role || 'player',
        organizerStatus: data.organizer_status || (latestApp?.status ?? 'none'),
        organizerApprovedAt: data.organizer_approved_at || null,
        organizerRequestedAt: data.organizer_requested_at || latestApp?.created_at || null,
        organizerRejectionReason: data.organizer_rejection_reason || latestApp?.rejection_reason || null,
        organizerApplication,
        clubAffiliation,
        nakkaPlayerId,
        nakkaStats,
        createdAt: data.created_at,
      };
    },

    async getPlayerTournaments(userId) {
      // 1. Get all players entries for this user (by user_id, player id, or doubles partner user_id)
      const { data: playerEntries } = await db
        .from('players')
        .select('id, tournament_id, nickname, check_in_status, fee_paid, created_at, user_id, team_name, team_player1_name, team_player2_name, team_player1_user_id, team_player2_user_id, tournaments(*, players(deleted_at, is_unpaired))')
        .or(`user_id.eq.${userId},id.eq.${userId},team_player1_user_id.eq.${userId},team_player2_user_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (!playerEntries || playerEntries.length === 0) {
        return [];
      }

      const organizerIds = Array.from(
        new Set(
          (playerEntries || [])
            .map((e) => {
              const t = e.tournaments as unknown as { organizer_id?: string; bracket_type?: string; public_slug?: string } | null;
              if (t?.bracket_type === 'adhoc' || t?.public_slug?.startsWith('adhoc')) return null;
              return t?.organizer_id;
            })
            .filter(Boolean) as string[]
        )
      );

      const { data: profiles } = organizerIds.length > 0
        ? await db
            .from('profiles')
            .select('id, venue_name, full_name, address')
            .in('id', organizerIds)
        : { data: [] };

      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
      const clubMap = await loadClubRefs(
        db,
        playerEntries.map((e) => (e.tournaments as unknown as { club_id?: string | null } | null)?.club_id)
      );

      const tournamentSummaries: PlayerTournamentSummary[] = [];

      for (const entry of playerEntries) {
        const tournament = entry.tournaments as unknown as {
          id: string;
          name: string;
          public_slug: string;
          status: string;
          bracket_type?: string;
          is_private: boolean;
          game_mode: string;
          team_format?: string | null;
          starts_at?: string | null;
          organizer_id?: string;
          club_id?: string | null;
          max_players?: number;
          players?: { count: number }[];
        } | null;

        if (
          !tournament ||
          tournament.bracket_type === 'adhoc' ||
          tournament.name === 'Ad-Hoc Match' ||
          tournament.public_slug?.startsWith('adhoc')
        ) {
          continue;
        }

        const isDoubles = tournament.team_format === 'doubles';
        let partnerName: string | null = null;
        let partnerUserId: string | null = null;
        let resolvedTeamName: string | null = null;

        if (isDoubles) {
          const isP2 = entry.team_player2_user_id === userId;
          if (isP2) {
            partnerName = entry.team_player1_name || entry.nickname;
            partnerUserId = entry.team_player1_user_id || entry.user_id || null;
          } else {
            partnerName = entry.team_player2_name || null;
            partnerUserId = entry.team_player2_user_id || null;
          }
          resolvedTeamName = resolveTeamDisplayName(
            entry.team_name,
            entry.team_player1_name || entry.nickname,
            entry.team_player2_name
          );
        }

        const prof = tournament.organizer_id ? profileMap.get(tournament.organizer_id) : null;
        const playerCount = withActivePlayerCount(tournament).players[0].count;

        // Fetch tournament matches to determine placement and score records
        const { data: matches } = await db
          .from('matches')
          .select('id, round, winner_id, player1_id, player2_id, player1_legs_won, player2_legs_won, next_match_id')
          .eq('tournament_id', tournament.id);

        const tournamentMatches = matches ?? [];

        // Determine final placement
        const placementKey = determineTournamentPlacement(
          tournament.status,
          tournamentMatches.map((m) => ({
            id: m.id,
            roundNumber: m.round,
            winnerId: m.winner_id,
            player1Id: m.player1_id,
            player2Id: m.player2_id,
            nextMatchId: m.next_match_id,
          })),
          entry.id
        );

        // Calculate player performance in this tournament
        let matchesPlayed = 0;
        let matchesWon = 0;
        let legsWon = 0;
        let legsLost = 0;

        for (const m of tournamentMatches) {
          const isP1 = m.player1_id === entry.id;
          const isP2 = m.player2_id === entry.id;

          if (isP1 || isP2) {
            matchesPlayed++;
            if (m.winner_id === entry.id) {
              matchesWon++;
            }
            if (isP1) {
              legsWon += m.player1_legs_won || 0;
              legsLost += m.player2_legs_won || 0;
            } else {
              legsWon += m.player2_legs_won || 0;
              legsLost += m.player1_legs_won || 0;
            }
          }
        }

        tournamentSummaries.push({
          tournamentId: tournament.id,
          tournamentName: tournament.name,
          tournamentSlug: tournament.public_slug,
          tournamentStatus: tournament.status,
          isPrivate: tournament.is_private,
          gameMode: tournament.game_mode,
          teamFormat: isDoubles ? 'doubles' : 'singles',
          teamName: resolvedTeamName,
          partnerName,
          partnerUserId,
          venueName: prof?.venue_name || prof?.full_name || null,
          venueAddress: prof?.address || null,
          clubName: clubMap.get(tournament.club_id ?? '')?.name ?? null,
          clubSlug: clubMap.get(tournament.club_id ?? '')?.slug ?? null,
          playerCount,
          maxPlayers: tournament.max_players ?? null,
          startsAt: tournament.starts_at || null,
          joinedAt: entry.created_at || new Date().toISOString(),
          checkInStatus: entry.check_in_status,
          feePaid: entry.fee_paid,
          placementKey,
          matchesPlayed,
          matchesWon,
          legsWon,
          legsLost,
        });
      }

      return tournamentSummaries;
    },

    async getPlayerMatches(userId) {
      // 1. Get all player IDs belonging to user (by user_id, player id, or doubles partner user_id)
      const { data: playerEntries } = await db
        .from('players')
        .select('id, tournament_id, nickname, user_id, team_name, team_player1_name, team_player2_name, team_player1_user_id, team_player2_user_id')
        .or(`user_id.eq.${userId},id.eq.${userId},team_player1_user_id.eq.${userId},team_player2_user_id.eq.${userId}`);

      if (!playerEntries || playerEntries.length === 0) {
        return [];
      }

      const playerEntryMap = new Map(playerEntries.map((p) => [p.id, p]));
      const playerIds = new Set(playerEntries.map((p) => p.id));
      const playerIdsArray = Array.from(playerIds);

      // 2. Fetch matches where player was P1 or P2
      const { data: matches } = await db
        .from('matches')
        .select('id, tournament_id, status, winner_id, player1_id, player2_id, player1_legs_won, player2_legs_won, game_mode, legs_to_win, starter_player_id, player1_average, player2_average, updated_at, tournaments(name, status, public_slug, team_format, game_mode)')
        .or(`player1_id.in.(${playerIdsArray.join(',')}),player2_id.in.(${playerIdsArray.join(',')})`)
        .order('updated_at', { ascending: false });

      if (!matches || matches.length === 0) {
        return [];
      }

      // Fetch all players for these matches to resolve opponent names
      const opponentIds = new Set<string>();
      matches.forEach((m) => {
        if (m.player1_id && !playerIds.has(m.player1_id)) opponentIds.add(m.player1_id);
        if (m.player2_id && !playerIds.has(m.player2_id)) opponentIds.add(m.player2_id);
      });

      const opponentMap = new Map<string, {
        id: string;
        nickname: string;
        user_id?: string | null;
        registration_data?: unknown;
        team_name?: string | null;
        team_player1_name?: string | null;
        team_player2_name?: string | null;
        team_player1_user_id?: string | null;
        team_player2_user_id?: string | null;
      }>();
      if (opponentIds.size > 0) {
        const { data: opponentRows } = await db
          .from('players')
          .select('id, nickname, user_id, registration_data, team_name, team_player1_name, team_player2_name, team_player1_user_id, team_player2_user_id')
          .in('id', Array.from(opponentIds));
        (opponentRows ?? []).forEach((row) => {
          opponentMap.set(row.id, row);
        });
      }

      // Collect user IDs of opponents to fetch avatars
      const opponentUserIds = Array.from(opponentIds)
        .map((id) => opponentMap.get(id)?.user_id)
        .filter(Boolean) as string[];

      const userAvatarMap = new Map<string, string>();
      if (opponentUserIds.length > 0) {
        const { data: profs } = await db
          .from('profiles')
          .select('id, avatar_url')
          .in('id', opponentUserIds);
        (profs || []).forEach((p) => {
          if (p.avatar_url) userAvatarMap.set(p.id, p.avatar_url);
        });
      }

      // Fetch throws for each match for this player
      const matchRecords: PlayerMatchRecord[] = [];

      for (const m of matches) {
        const isP1 = playerIds.has(m.player1_id || '');
        const currentPlayerId = isP1 ? m.player1_id : m.player2_id;
        const opponentId = isP1 ? m.player2_id : m.player1_id;

        const currentEntry = currentPlayerId ? playerEntryMap.get(currentPlayerId) : null;
        const oppRow = opponentId ? opponentMap.get(opponentId) : null;

        const tournamentData = m.tournaments as unknown as {
          name?: string;
          status?: string;
          public_slug?: string;
          team_format?: string | null;
          game_mode?: string | null;
        } | null;
        const tournamentName = tournamentData?.name || 'Turniej';
        const tournamentStatus = tournamentData?.status || 'completed';
        const tournamentSlug = tournamentData?.public_slug || null;
        const isDoubles = tournamentData?.team_format === 'doubles';
        const gameMode = m.game_mode || tournamentData?.game_mode || '501';
        const startingScore = gameMode === '301' ? 301 : gameMode === '701' ? 701 : 501;

        let partnerName: string | null = null;
        let partnerUserId: string | null = null;
        let teamName: string | null = null;
        let myThrowerSlot: 1 | 2 = 1;

        if (isDoubles && currentEntry) {
          const isP2 = currentEntry.team_player2_user_id === userId;
          myThrowerSlot = isP2 ? 2 : 1;
          if (isP2) {
            partnerName = currentEntry.team_player1_name || 'Partner';
            partnerUserId = currentEntry.team_player1_user_id || currentEntry.user_id || null;
          } else {
            partnerName = currentEntry.team_player2_name || null;
            partnerUserId = currentEntry.team_player2_user_id || null;
          }
          teamName = resolveTeamDisplayName(
            currentEntry.team_name,
            currentEntry.team_player1_name || currentEntry.nickname,
            currentEntry.team_player2_name
          );
        }

        let opponentName = 'Przeciwnik';
        let opponentUserId: string | null = null;
        let opponentTeamName: string | null = null;
        let opponentPartnerName: string | null = null;

        if (oppRow) {
          opponentUserId = oppRow.user_id || null;
          if (isDoubles) {
            opponentTeamName = resolveTeamDisplayName(
              oppRow.team_name,
              oppRow.team_player1_name || oppRow.nickname,
              oppRow.team_player2_name
            );
            opponentName = opponentTeamName;
            opponentPartnerName = oppRow.team_player2_name || null;
          } else {
            opponentName = oppRow.nickname;
          }
        } else if (!opponentId) {
          opponentName = 'Bye';
        }

        const regAvatar = oppRow?.registration_data && typeof oppRow.registration_data === 'object'
          ? (((oppRow.registration_data as Record<string, unknown>).avatar_url as string | null) ||
             ((oppRow.registration_data as Record<string, unknown>).photo_url as string | null))
          : null;
        const opponentAvatarUrl = (opponentUserId ? userAvatarMap.get(opponentUserId) : null) || regAvatar || null;

        const playerScore = isP1 ? m.player1_legs_won || 0 : m.player2_legs_won || 0;
        const opponentScore = isP1 ? m.player2_legs_won || 0 : m.player1_legs_won || 0;
        const isWinner = m.winner_id === currentPlayerId;
        const opponentThreeDartAvg = isP1
          ? m.player2_average ?? null
          : m.player1_average ?? null;
        const starterIsPlayer =
          m.starter_player_id && currentPlayerId
            ? m.starter_player_id === currentPlayerId
            : null;

        // Fetch throws for this player in this match
        let throwsCount = 0;
        let threeDartAvg = 0;
        let highestCheckout = 0;
        let count100Plus = 0;
        let count140Plus = 0;
        let count180 = 0;
        let doublesHit = 0;
        let doublesAttempts = 0;
        let doublePercentage = 0;
        let totalScore = 0;
        let totalDarts = 0;
        let f9Score = 0;
        let f9Darts = 0;
        let scoreBands: ScoreBandsTuple | undefined;
        let legs: PlayerMatchLegSummary[] | undefined;

        if (currentPlayerId) {
          type RawTelemetryThrow = {
            leg_number: number | null;
            round_number: number | null;
            points_scored: number;
            is_bust: boolean | null;
            score_before: number;
            score_after: number;
            thrower_slot: number | null;
            darts_thrown?: number | null;
            darts_at_double?: number | null;
          };

          const throwsAttempt = await db
            .from('throws')
            .select('leg_number, round_number, points_scored, is_bust, score_before, score_after, thrower_slot, darts_thrown, darts_at_double')
            .eq('match_id', m.id)
            .eq('player_id', currentPlayerId)
            .order('leg_number', { ascending: true })
            .order('round_number', { ascending: true });

          let throws = throwsAttempt.data as RawTelemetryThrow[] | null;
          if (throwsAttempt.error && isMissingOptionalThrowColumnError(throwsAttempt.error)) {
            const fallback = await db
              .from('throws')
              .select('leg_number, round_number, points_scored, is_bust, score_before, score_after, thrower_slot')
              .eq('match_id', m.id)
              .eq('player_id', currentPlayerId)
              .order('leg_number', { ascending: true })
              .order('round_number', { ascending: true });
            throws = fallback.data as RawTelemetryThrow[] | null;
          }

          const playerThrows = (throws || []).filter(
            (th) => !isDoubles || th.thrower_slot == null || th.thrower_slot === myThrowerSlot
          );

          if (playerThrows && playerThrows.length > 0) {
            throwsCount = playerThrows.length;
            const mappedThrows = playerThrows.map((th) => ({
              legNumber: th.leg_number ?? 1,
              roundNumber: th.round_number ?? 0,
              pointsScored: th.points_scored,
              isBust: !!th.is_bust,
              scoreBefore: th.score_before,
              scoreAfter: th.score_after,
              dartsThrown: th.darts_thrown ?? null,
              dartsAtDouble: th.darts_at_double ?? null,
            }));

            const turnStats = calculateTurnStats(mappedThrows);
            threeDartAvg = turnStats.threeDartAvg;
            highestCheckout = turnStats.highestCheckout;
            count100Plus = turnStats.count100Plus;
            count140Plus = turnStats.count140Plus;
            count180 = turnStats.count180;
            doublesHit = turnStats.doublesHit;
            doublesAttempts = turnStats.doublesAttempts;
            doublePercentage = turnStats.doublePercentage;

            const telemetry = computeDartifyMatchTelemetry(mappedThrows, {
              startingScore,
              playerLegsWon: playerScore,
              opponentLegsWon: opponentScore,
              starterIsPlayer,
            });
            totalScore = telemetry.totalScore;
            totalDarts = telemetry.totalDarts;
            f9Score = telemetry.f9Score;
            f9Darts = telemetry.f9Darts;
            scoreBands = telemetry.scoreBands;
            legs = telemetry.legs;
          }
        }

        matchRecords.push({
          id: m.id,
          tournamentId: m.tournament_id,
          tournamentName,
          tournamentSlug,
          tournamentStatus,
          createdAt: m.updated_at || new Date().toISOString(),
          isWinner,
          playerScore,
          opponentScore,
          opponentName,
          opponentId,
          opponentUserId,
          opponentAvatarUrl,
          teamFormat: isDoubles ? 'doubles' : 'singles',
          gameMode,
          startingScore,
          sourceType: 'tournament',
          opponentThreeDartAvg,
          totalScore,
          totalDarts,
          f9Score,
          f9Darts,
          scoreBands,
          legs,
          teamName,
          partnerName,
          partnerUserId,
          opponentTeamName,
          opponentPartnerName,
          throwsCount,
          threeDartAvg,
          highestCheckout,
          count100Plus,
          count140Plus,
          count180,
          doublesHit,
          doublesAttempts,
          doublePercentage,
        });
      }

      return matchRecords;
    },

    async updatePlayerProfile(userId, updateData) {
      type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];
      const updatePayload: ProfileUpdate = {};
      if (updateData.nickname !== undefined) updatePayload.nickname = updateData.nickname;
      if (updateData.fullName !== undefined) updatePayload.full_name = updateData.fullName;
      if (updateData.venueName !== undefined) updatePayload.venue_name = updateData.venueName;
      if (updateData.phone !== undefined) updatePayload.phone = updateData.phone;
      if (updateData.avatarUrl !== undefined) updatePayload.avatar_url = updateData.avatarUrl;
      if (updateData.address !== undefined) updatePayload.address = updateData.address;
      if (updateData.venueImageUrl !== undefined) updatePayload.venue_image_url = updateData.venueImageUrl;
      if (updateData.venueDescription !== undefined) updatePayload.venue_description = updateData.venueDescription;
      if (updateData.website !== undefined) updatePayload.website = updateData.website;
      updatePayload.updated_at = new Date().toISOString();

      const { data, error } = await db
        .from('profiles')
        .update(updatePayload)
        .eq('id', userId)
        .select('*')
        .single();

      if (error || !data) {
        return err('unexpected', error?.message || 'Failed to update profile.');
      }

      return ok({
        id: data.id,
        email: data.email,
        fullName: data.full_name,
        nickname: data.nickname,
        avatarUrl: data.avatar_url,
        venueName: data.venue_name,
        phone: data.phone,
        address: data.address,
        venueImageUrl: data.venue_image_url,
        venueDescription: data.venue_description,
        website: data.website,
        nakkaPlayerId: data.nakka_player_id ?? null,
        nakkaStats: parseNakkaStatsSnapshot(data.nakka_stats),
        createdAt: data.created_at,
      });
    },

    async getPlayerLeagues(userId: string): Promise<PlayerLeagueSeasonSummary[]> {
      const { data: participations, error: partError } = await db
        .from('league_participants')
        .select(`
          id,
          season_id,
          display_name,
          league_seasons (
            id,
            name,
            slug,
            status,
            total_rounds,
            best_n_rounds,
            qualification_cutoff,
            points_scheme,
            leagues (
              id,
              name,
              slug,
              clubs (
                name
              )
            )
          )
        `)
        .eq('user_id', userId);

      if (partError || !participations) return [];

      const summaries: PlayerLeagueSeasonSummary[] = [];

      for (const p of participations) {
        const season = p.league_seasons as unknown as ParticipationSeasonJoined | null;
        if (!season || !season.leagues) continue;
        const league = season.leagues;

        const { data: allParticipants } = await db
          .from('league_participants')
          .select('id, season_id, user_id, display_name, avatar_url, club_id, created_at')
          .eq('season_id', season.id);

        const { data: tournaments } = await db
          .from('tournaments')
          .select('id, name, created_at, round_number, status')
          .eq('league_season_id', season.id)
          .order('round_number', { ascending: true });

        const rounds: TournamentRoundInput[] = [];
        if (tournaments && allParticipants) {
          for (const t of tournaments) {
            const { data: tPlayers } = await db
              .from('players')
              .select('id, nickname, user_id')
              .eq('tournament_id', t.id);

            const results: TournamentRoundInput['results'] = [];
            if (tPlayers) {
              for (const tp of tPlayers) {
                const matched = allParticipants.find((ap) =>
                  (tp.user_id && ap.user_id && tp.user_id === ap.user_id) ||
                  ap.display_name.trim().toLowerCase() === tp.nickname.trim().toLowerCase()
                );
                if (matched) {
                  results.push({
                    participantId: matched.id,
                    placementKey: 'participant',
                    legsWon: 0,
                    legsLost: 0,
                  });
                }
              }
            }

            rounds.push({
              roundNumber: t.round_number || (rounds.length + 1),
              tournamentId: t.id,
              tournamentName: t.name,
              tournamentDate: t.created_at,
              results,
            });
          }
        }

        const domainParticipants: LeagueParticipant[] = (allParticipants || []).map((ap) => ({
          id: ap.id,
          seasonId: ap.season_id,
          userId: ap.user_id,
          displayName: ap.display_name,
          avatarUrl: ap.avatar_url,
          clubId: ap.club_id,
          createdAt: ap.created_at,
        }));

        const standings = calculateSeasonStandings(domainParticipants, rounds, {
          bestNRounds: season.best_n_rounds,
          qualificationCutoff: season.qualification_cutoff,
          pointsScheme: season.points_scheme as PointsScheme | undefined,
        });

        const myStanding = standings.find((s) => s.participantId === p.id);
        if (!myStanding) continue;

        summaries.push({
          seasonId: season.id,
          seasonName: season.name,
          leagueId: league.id,
          leagueName: league.name,
          leagueSlug: league.slug,
          clubName: league.clubs?.name || null,
          seasonStatus: season.status,
          rank: myStanding.rank,
          totalParticipants: standings.length,
          isInQualificationZone: myStanding.isInQualificationZone,
          qualificationCutoff: season.qualification_cutoff,
          effectivePoints: myStanding.effectivePoints,
          grossPoints: myStanding.grossPoints,
          roundsPlayed: myStanding.roundsPlayed,
          totalRounds: season.total_rounds,
          leagueThreeDartAvg: myStanding.overallThreeDartAvg,
          leagueHighestCheckout: myStanding.highestCheckout,
          league180s: myStanding.total180s,
          rounds: myStanding.roundScores.map((r) => ({
            roundNumber: r.roundNumber,
            tournamentId: r.tournamentId,
            tournamentName: r.tournamentName,
            tournamentDate: r.tournamentDate,
            placementKey: r.placementKey,
            placeRank: r.placeRank,
            basePoints: r.basePoints,
            bonusPoints: r.bonusPoints,
            totalPoints: r.totalPoints,
            isDropped: r.isDropped,
          })),
        });
      }

      return summaries;
    },

    async claimGuestPlayer(userId, playerId) {
      const { data: existing } = await db
        .from('players')
        .select('id, user_id')
        .eq('id', playerId)
        .maybeSingle();

      if (existing && existing.user_id === userId) {
        return ok(true);
      }

      const { data, error } = await db
        .from('players')
        .update({ user_id: userId })
        .eq('id', playerId)
        .is('user_id', null)
        .select('id')
        .maybeSingle();

      if (error) {
        return err('unexpected', error.message);
      }
      if (!data) {
        return err('invalid_input', 'This tournament entry has already been claimed or does not exist.');
      }

      return ok(true);
    },
  };
}
