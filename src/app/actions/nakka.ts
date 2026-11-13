'use server';

import { createClient } from '@/lib/supabase/server';
import { NakkaHttpClient } from '@/infrastructure/integrations/nakka/client';
import {
  exportDartifyTournamentToNakka,
  parseNakkaPlayerIdFromUrl,
  parseNakkaIdFromUrl,
  parseAnyNakkaResource,
  mapNakkaMatchDetailToTurns,
} from '@/domain/integrations/nakka/mapper';
import { deriveScoreFromThrows } from '@/domain/integrations/nakka/score-derivation';
import { triggerNakkaThrowsSync } from '@/infrastructure/integrations/nakka/sync-queue';
import { extractNakkaTournamentId, matchToNakkaTmid } from '@/domain/integrations/nakka/live-sync';
import type { Database } from '@/types/database';
import type { NakkaProfileSnapshot } from '@/domain/player/stats';
import type { ExtendedMatchRecord } from '@/domain/player/extended-stats';
import { loadNakkaPlayerHistory } from '@/infrastructure/integrations/nakka/player-history';
import { bulkAddPlayersAction } from '@/app/dashboard/tournaments/actions';
import { createTournamentDeps } from '@/infrastructure/supabase/tournament-repositories';
import { createTournament } from '@/application/tournament/tournament-use-cases';
import { createDefaultTournamentPhases, serializeTournamentPhases } from '@/domain/tournament/phases';
import type { TournamentSettingsInput } from '@/domain/tournament/settings';
import {
  findTournamentById,
  loadTournamentLiveData,
} from '@/infrastructure/supabase/read-models/tournament-views';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import type { ProposedRound } from '@/domain/league/types';
import type { ThrowRow } from '@/types/rows';
import { revalidatePath } from 'next/cache';
import {
  insertThrowsSafely,
  nakkaTurnsToThrowInserts,
} from '@/infrastructure/supabase/throws-writes';
import { createSubscriptionRepository } from '@/infrastructure/supabase/subscription-repository';
import { canAccessFeature } from '@/domain/entitlements/evaluator';

const client = new NakkaHttpClient();

export async function fetchNakkaTournamentAction(urlOrId: string) {
  const result = await client.fetchTournament(urlOrId);
  if (!result.ok) {
    return { error: result.error.message };
  }
  return { success: true, data: result.value };
}

export async function fetchLiveNakkaTournamentsAction(count = 6) {
  const result = await client.fetchLiveTournaments(count);
  if (!result.ok) {
    return { error: result.error.message, data: [] };
  }
  return { success: true, data: result.value };
}

export async function importNakkaPlayersAction(tournamentId: string, urlOrId: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'You must be signed in to perform this action.' };
  }

  const subRepo = createSubscriptionRepository(supabase);
  const subscription = await subRepo.getSubscription(user.id);
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const check = canAccessFeature(subscription, profile?.role, 'nakka_integration');
  if (!check.allowed) {
    return { error: 'FEATURE_LOCKED' };
  }

  const fetchResult = await client.fetchTournament(urlOrId);
  if (!fetchResult.ok) {
    return { error: fetchResult.error.message };
  }

  const { players } = fetchResult.value;
  if (players.length === 0) {
    return { error: 'No players found in the selected Nakka tournament.' };
  }

  // Join player names into rawText format supported by bulkAddPlayersAction
  const rawText = players.map((p) => p.name).join('\n');
  const addResult = await bulkAddPlayersAction(tournamentId, rawText);

  if (addResult.error) {
    return { error: addResult.error };
  }

  return {
    success: true,
    count: addResult.count ?? players.length,
    tournamentName: fetchResult.value.name,
  };
}

export async function importSingleNakkaTournament(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  urlOrId: string,
  options?: {
    clubId?: string;
    boardsCount?: number;
    leagueSeasonId?: string;
    roundNumber?: number;
    startsAt?: string | null;
  }
) {
  const fetchResult = await client.fetchTournament(urlOrId);
  if (!fetchResult.ok) {
    return { error: fetchResult.error.message };
  }

  const nakka = fetchResult.value;
  const neededCap = nakka.players.length;
  const maxPlayers = Math.max(
    16,
    neededCap <= 8 ? 8 : neededCap <= 16 ? 16 : neededCap <= 32 ? 32 : neededCap <= 64 ? 64 : 128
  );

  const deps = createTournamentDeps(supabase);
  const phases =
    nakka.phases && nakka.phases.length > 0
      ? nakka.phases
      : createDefaultTournamentPhases(nakka.bracketType, maxPlayers).map((p) => ({
          ...p,
          gameMode: nakka.format,
          legsToWin: nakka.legsToWin || 3,
        }));

  const settings: TournamentSettingsInput = {
    name: nakka.name,
    gameMode: nakka.format,
    maxPlayers,
    legsToWin: nakka.legsToWin || 3,
    boardsCount: options?.boardsCount || 4,
    isPrivate: false,
    requiresFee: false,
    hasGroupReferees: false,
    clubId: options?.clubId ?? null,
    leagueSeasonId: options?.leagueSeasonId ?? null,
    roundNumber: options?.roundNumber ?? null,
    startsAt: options?.startsAt ?? null,
    phasesJson: JSON.stringify(serializeTournamentPhases(phases)),
  };

  const createRes = await createTournament(deps, userId, settings);
  if (!createRes.ok) {
    return { error: createRes.error.message };
  }

  const tournamentId = createRes.value.id;

  // Insert players with their seeds if present
  if (nakka.players.length > 0) {
    const records = nakka.players.map((p, idx) => ({
      nickname: p.name,
      seedNumber: p.seed ?? (idx + 1),
      isUnpaired: false,
    }));

    const insertResult = await deps.players.insertMany(tournamentId, records);
    if (!insertResult.ok) {
      console.error('Failed to insert Nakka players:', insertResult.error);
    }
  }

  // If the imported tournament has matches or is finished, import match scores & status
  if (nakka.importedMatches && nakka.importedMatches.length > 0) {
    const { data: dbPlayers } = await supabase
      .from('players')
      .select('id, nickname')
      .eq('tournament_id', tournamentId);

    const nakkaIdToDartifyId = new Map<string, string>();
    if (dbPlayers) {
      for (const p of nakka.players) {
        const found = dbPlayers.find((dbP) => dbP.nickname === p.name);
        if (found && p.nakkaId) {
          nakkaIdToDartifyId.set(p.nakkaId, found.id);
        }
      }
    }

    // If finished, mark attendance as confirmed
    if (nakka.isCompleted) {
      await supabase
        .from('players')
        .update({ check_in_status: 'confirmed', checked_in: true })
        .eq('tournament_id', tournamentId);
    }

    // Query Nakka history match list to correlate match tmids for on-demand throws download
    const historyListRes = await client.fetchTournamentMatchList(nakka.tournamentId);
    const nakkaMatchesList = historyListRes.ok ? historyListRes.value : [];

    // Assign UUIDs to matches so next_match_id can link properly
    const matchKeyToUuid = new Map<string, string>();
    for (const m of nakka.importedMatches) {
      if (m.matchKey) {
        matchKeyToUuid.set(m.matchKey, crypto.randomUUID());
      }
    }

    const matchesToInsert = nakka.importedMatches.map((m) => {
      const matchId = (m.matchKey && matchKeyToUuid.get(m.matchKey)) || crypto.randomUUID();
      const p1Id = m.player1NakkaId ? nakkaIdToDartifyId.get(m.player1NakkaId) ?? null : null;
      const p2Id = m.player2NakkaId ? nakkaIdToDartifyId.get(m.player2NakkaId) ?? null : null;
      const winnerId = m.winnerNakkaId ? nakkaIdToDartifyId.get(m.winnerNakkaId) ?? null : null;
      const nextMatchId = (m.nextMatchKey && matchKeyToUuid.get(m.nextMatchKey)) || null;
      const tmid = m.tmid || matchToNakkaTmid(m, nakkaMatchesList);

      return {
        id: matchId,
        tournament_id: tournamentId,
        phase_index: m.phaseIndex,
        group_number: m.groupNumber ?? null,
        round: m.round,
        match_order: m.matchOrder,
        player1_id: p1Id,
        player2_id: p2Id,
        player1_legs_won: m.player1LegsWon,
        player2_legs_won: m.player2LegsWon,
        player1_score: 0,
        player2_score: 0,
        current_leg: Math.max(1, m.player1LegsWon + m.player2LegsWon),
        legs_to_win: m.legsToWin,
        game_mode: m.gameMode,
        status: m.status,
        winner_id: winnerId,
        player1_average: m.player1Average ?? null,
        player2_average: m.player2Average ?? null,
        next_match_id: nextMatchId,
        next_match_slot: m.nextMatchSlot ?? null,
        active_station_name: tmid ? `nakka:${tmid}` : null,
        started_at: new Date().toISOString(),
        ended_at: m.status === 'completed' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      };
    });

    await supabase.from('matches').delete().eq('tournament_id', tournamentId);
    const { error: matchesInsertError } = await supabase.from('matches').insert(matchesToInsert);
    if (matchesInsertError) {
      console.error('Failed to insert Nakka matches:', matchesInsertError);
      return { error: `Error saving tournament matches: ${matchesInsertError.message}` };
    }

    const targetStatus = nakka.isCompleted ? 'completed' : 'in_progress';
    await supabase
      .from('tournaments')
      .update({
        status: targetStatus,
        bracket_type: phases[0].format,
        phases: serializeTournamentPhases(phases),
        registration_fields: {
          nakka_tdid: nakka.tournamentId,
          ...(nakka.isCompleted ? { nakka_completed: true } : {}),
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', tournamentId);
  } else {
    await supabase
      .from('tournaments')
      .update({
        registration_fields: {
          nakka_tdid: nakka.tournamentId,
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', tournamentId);
  }

  // Trigger non-blocking throttled throw downloads in background
  void triggerNakkaThrowsSync(tournamentId);

  return {
    success: true,
    tournamentId,
    tournamentName: nakka.name,
    playersCount: nakka.players.length,
  };
}

export async function importWholeNakkaTournamentAction(
  urlOrId: string,
  options?: { clubId?: string; boardsCount?: number }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'You must be signed in to import a tournament.' };
  }

  const subRepo = createSubscriptionRepository(supabase);
  const subscription = await subRepo.getSubscription(user.id);
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const check = canAccessFeature(subscription, profile?.role, 'nakka_integration');
  if (!check.allowed) {
    return { error: 'FEATURE_LOCKED' };
  }

  return importSingleNakkaTournament(supabase, user.id, urlOrId, options);
}

export async function fetchNakkaLeagueAction(urlOrId: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'You must be signed in to fetch league data.' };
  }

  const result = await client.fetchLeague(urlOrId);
  if (!result.ok) {
    return { error: result.error.message };
  }
  return { success: true, data: result.value };
}

export async function importWholeNakkaLeagueAction(
  urlOrId: string,
  options?: { clubId?: string; importTournaments?: boolean }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'You must be signed in to import a league.' };
  }

  const fetchResult = await client.fetchLeague(urlOrId);
  if (!fetchResult.ok) {
    return { error: fetchResult.error.message };
  }

  const nakkaLeague = fetchResult.value;

  // 1. Create the League
  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const createLeagueRes = await leagueRepo.create({
    organizerId: user.id,
    name: nakkaLeague.name,
    description: nakkaLeague.description,
    clubId: options?.clubId || null,
    format: 'circuit',
    isPrivate: false,
    allowGuests: true,
    requiresApproval: false,
  });

  if (!createLeagueRes.ok) {
    return { error: createLeagueRes.error.message };
  }

  const league = createLeagueRes.value;

  // 2. Create the League Season
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);
  const proposedRounds: ProposedRound[] = nakkaLeague.rounds.map((r) => ({
    roundNumber: r.roundNumber,
    name: r.name,
    date: r.date,
    time: r.time,
  }));

  const firstRound = nakkaLeague.rounds[0];
  const startsAt = firstRound?.date
    ? `${firstRound.date}T${firstRound.time || '19:00'}:00`
    : null;
  const lastRound = nakkaLeague.rounds[nakkaLeague.rounds.length - 1];
  const endsAt = lastRound?.date
    ? `${lastRound.date}T${lastRound.time || '19:00'}:00`
    : null;

  const createSeasonRes = await seasonRepo.create({
    leagueId: league.id,
    name: 'Season 1',
    startsAt,
    endsAt,
    totalRounds: Math.max(nakkaLeague.totalRounds, 1),
    bestNRounds: nakkaLeague.bestNRounds,
    pointsScheme: nakkaLeague.pointsScheme,
    scheduleCadence: 'custom',
    proposedRounds,
  });

  if (!createSeasonRes.ok) {
    return { error: createSeasonRes.error.message };
  }

  const season = createSeasonRes.value;

  // 3. Pre-enroll participants from the Nakka roster (guaranteeing unique display_name per season)
  if (nakkaLeague.players.length > 0) {
    const seenNames = new Set<string>();
    const participantsToInsert: Array<{
      season_id: string;
      display_name: string;
      user_id: string | null;
    }> = [];

    for (const p of nakkaLeague.players) {
      const rawName = (p.name || '').trim();
      if (!rawName) continue;

      let uniqueName = rawName;
      let counter = 2;
      while (seenNames.has(uniqueName.toLowerCase())) {
        uniqueName = `${rawName} (${counter})`;
        counter++;
      }
      seenNames.add(uniqueName.toLowerCase());

      participantsToInsert.push({
        season_id: season.id,
        display_name: uniqueName,
        user_id: null,
      });
    }

    if (participantsToInsert.length > 0) {
      const { error: partError } = await supabase
        .from('league_participants')
        .upsert(participantsToInsert, {
          onConflict: 'season_id,display_name',
          ignoreDuplicates: true,
        });

      if (partError) {
        console.error('Failed to pre-enroll Nakka league participants:', partError);
      }
    }
  }

  // 4. Optionally import connected tournaments and link them to the season
  let importedTournamentsCount = 0;
  if (options?.importTournaments && nakkaLeague.rounds.length > 0) {
    for (const r of nakkaLeague.rounds) {
      const roundStartsAt = r.date ? `${r.date}T${r.time || '19:00'}:00` : null;
      try {
        const singleRes = await importSingleNakkaTournament(supabase, user.id, r.tdid, {
          clubId: options?.clubId,
          leagueSeasonId: season.id,
          roundNumber: r.roundNumber,
          startsAt: roundStartsAt,
        });

        if (singleRes.success) {
          importedTournamentsCount++;
        }
      } catch (err) {
        console.error(`Failed to import connected tournament ${r.tdid}:`, err);
      }
    }

    // Refresh and sync participants from all imported tournaments
    try {
      await seasonRepo.getSeasonRoundsData(season.id);
    } catch (err) {
      console.error('Failed to compute initial league standings:', err);
    }
  }

  revalidatePath('/leagues');
  revalidatePath(`/leagues/${league.slug}`);

  return {
    success: true,
    leagueId: league.id,
    leagueSlug: league.slug,
    leagueName: league.name,
    roundsCount: nakkaLeague.rounds.length,
    importedTournamentsCount,
    playersCount: nakkaLeague.players.length,
  };
}

export async function exportNakkaTournamentAction(tournamentId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Nieautoryzowany dostęp.' };
  }

  const tournament = await findTournamentById(supabase, tournamentId);
  if (!tournament) {
    return { error: 'Tournament not found.' };
  }

  const { players, matches } = await loadTournamentLiveData(supabase, tournament);
  const payload = exportDartifyTournamentToNakka(
    {
      ...tournament,
      created_at: tournament.created_at ?? undefined,
    },
    players,
    matches
  );

  return {
    success: true,
    payload,
    filename: `nakka_export_${tournament.id}_${Date.now()}.json`,
  };
}

export async function searchNakkaEventsAction(keyword: string) {
  const trimmed = keyword.trim();
  if (!trimmed) {
    return { success: true, tournaments: [], leagues: [] };
  }

  const [tournamentsRes, leaguesRes] = await Promise.all([
    client.searchTournaments(trimmed),
    client.searchLeagues(trimmed),
  ]);

  if (!tournamentsRes.ok) {
    return { error: tournamentsRes.error.message };
  }

  return {
    success: true,
    tournaments: tournamentsRes.value,
    leagues: leaguesRes.ok ? leaguesRes.value : [],
  };
}

export async function saveOrganizerNakkaKeywordAction(keyword: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized.' };
  }

  const trimmed = keyword.trim();
  const { error } = await supabase.auth.updateUser({
    data: {
      ...user.user_metadata,
      nakka_keyword: trimmed,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function fetchNakkaPlayerStatsAction(urlOrId: string) {
  const resolvedId = parseNakkaPlayerIdFromUrl(urlOrId);
  if (!resolvedId) {
    return { error: 'Invalid Nakka profile URL or ID.' };
  }

  const result = await client.fetchPlayerStats(resolvedId);
  if (!result.ok) {
    return { error: result.error.message };
  }

  return { success: true, stats: result.value };
}

export async function fetchNakkaPlayerHistoryAction(urlOrId: string): Promise<{
  success?: boolean;
  matches?: ExtendedMatchRecord[];
  resolvedName?: string;
  error?: string;
}> {
  const result = await loadNakkaPlayerHistory(urlOrId);
  if (!result.success) {
    return { error: result.error ?? 'Failed to load Nakka history.' };
  }

  return {
    success: true,
    resolvedName: result.resolvedName,
    matches: result.matches ?? [],
  };
}

export async function importNakkaPlayerStatsAction(
  urlOrId: string,
  options?: { importNickname?: boolean }
) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Unauthorized.' };
  }

  const resolvedId = parseNakkaPlayerIdFromUrl(urlOrId);
  if (!resolvedId) {
    return { error: 'Invalid Nakka profile URL or ID.' };
  }

  const result = await client.fetchPlayerStats(resolvedId);
  if (!result.ok) {
    return { error: result.error.message };
  }

  const stats = result.value;
  const snapshot: NakkaProfileSnapshot = {
    nakkaId: resolvedId,
    name: stats.name,
    threeDartAvg: stats.threeDartAvg,
    firstNineAvg: stats.firstNineAvg,
    highestFinish: stats.highestFinish,
    oneEighties: stats.oneEighties,
    oneForties: stats.oneForties,
    oneHundreds: stats.oneHundreds,
    totalLegsWon: stats.totalLegsWon,
    totalMatchesWon: stats.totalMatchesWon,
    importedAt: new Date().toISOString(),
  };

  let updatedNickname: string | undefined;
  const profileUpdate: Database['public']['Tables']['profiles']['Update'] = {
    nakka_player_id: resolvedId,
    nakka_stats:
      snapshot as unknown as Database['public']['Tables']['profiles']['Update']['nakka_stats'],
    updated_at: new Date().toISOString(),
  };

  if (options?.importNickname && stats.name) {
    const trimmedNick = stats.name.trim().slice(0, 50);
    if (trimmedNick) {
      profileUpdate.nickname = trimmedNick;
      updatedNickname = trimmedNick;
    }
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update(profileUpdate)
    .eq('id', user.id);

  if (profileError) {
    return { error: profileError.message };
  }

  const { error: authError } = await supabase.auth.updateUser({
    data: {
      ...user.user_metadata,
      nakka_player_id: resolvedId,
      nakka_stats: snapshot,
    },
  });

  if (authError) {
    return { error: authError.message };
  }

  return { success: true, stats: snapshot, updatedNickname };
}

export async function unlinkNakkaPlayerStatsAction() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Nieautoryzowany dostęp.' };
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      nakka_player_id: null,
      nakka_stats: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (profileError) {
    return { error: profileError.message };
  }

  const { error } = await supabase.auth.updateUser({
    data: {
      ...user.user_metadata,
      nakka_player_id: null,
      nakka_stats: null,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

/**
 * Downloads turn-by-turn throws for a specific Nakka match and caches them in the Dartify database.
 */
export async function syncNakkaMatchThrowsAction(matchId: string) {
  const supabase = createClient();
  const { data: match } = await supabase
    .from('matches')
    .select('id, tournament_id, active_station_name, player1_id, player2_id, player1_average, player2_average, player1_legs_won, player2_legs_won, legs_to_win, status, winner_id')
    .eq('id', matchId)
    .single();

  if (!match) {
    return { error: 'Match not found.' };
  }

  if (!match.active_station_name?.startsWith('nakka:')) {
    return { error: 'This match is not associated with a match on Nakka.' };
  }

  if (!match.player1_id || !match.player2_id) {
    return { error: 'Match does not have both players assigned in Dartify.' };
  }

  const tmid = match.active_station_name.replace(/^nakka:/, '');
  const detailRes = await client.fetchMatchDetail(tmid);
  if (!detailRes.ok) {
    return { error: detailRes.error.message };
  }

  const mappedRes = mapNakkaMatchDetailToTurns(detailRes.value, {
    matchId: match.id,
    player1Id: match.player1_id,
    player2Id: match.player2_id,
  });

  if (!mappedRes.ok) {
    return { error: mappedRes.error.message };
  }

  const { turns, stats: richStats } = mappedRes.value;

  if (turns.length === 0) {
    return { error: 'No throws found in Nakka match data.' };
  }

  // Delete any existing throws before inserting to avoid duplicates
  await supabase.from('throws').delete().eq('match_id', match.id);

  const rowsToInsert = nakkaTurnsToThrowInserts(match.id, turns);

  const { error: insertError } = await insertThrowsSafely(supabase, rowsToInsert);
  if (insertError) {
    return { error: `Error saving match throws: ${insertError.message}` };
  }

  // Reconcile and update the match row with latest scores and legs
  const legData = Array.isArray(detailRes.value.legData) ? detailRes.value.legData : [];
  const statsData = detailRes.value.statsData;

  const rawP1Legs = typeof statsData?.[0]?.winLegs === 'number'
    ? statsData[0].winLegs
    : legData.filter((l) => l.winner === 0).length;
  const rawP2Legs = typeof statsData?.[1]?.winLegs === 'number'
    ? statsData[1].winLegs
    : legData.filter((l) => l.winner === 1).length;

  const p1Score = statsData?.[0]?.allScore ?? 0;
  const p1Darts = statsData?.[0]?.allDarts ?? 0;
  const p1Avg = p1Darts > 0 ? Number(((p1Score / p1Darts) * 3).toFixed(2)) : null;

  const p2Score = statsData?.[1]?.allScore ?? 0;
  const p2Darts = statsData?.[1]?.allDarts ?? 0;
  const p2Avg = p2Darts > 0 ? Number(((p2Score / p2Darts) * 3).toFixed(2)) : null;

  const legsToWin = match.legs_to_win || 3;
  const derived = deriveScoreFromThrows(turns, {
    player1Id: match.player1_id,
    player2Id: match.player2_id,
    legsToWin,
    knownP1Legs: rawP1Legs,
    knownP2Legs: rawP2Legs,
  });

  const finalP1Legs = derived.player1Legs;
  const finalP2Legs = derived.player2Legs;
  const finalAvg1 = p1Avg ?? derived.player1Average ?? match.player1_average;
  const finalAvg2 = p2Avg ?? derived.player2Average ?? match.player2_average;
  const status = derived.status;
  const winnerId = derived.winnerId ?? (status === 'completed' ? match.winner_id : null);

  await supabase
    .from('matches')
    .update({
      player1_legs_won: finalP1Legs,
      player2_legs_won: finalP2Legs,
      player1_average: finalAvg1,
      player2_average: finalAvg2,
      winner_id: winnerId,
      status,
      current_leg: derived.currentLeg,
      ended_at: status === 'completed' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', match.id);

  return {
    success: true,
    count: turns.length,
    richStats,
  };
}

/**
 * Downloads turn-by-turn throws in concurrent background batches for all eligible Nakka matches in a tournament.
 */
export async function syncAllNakkaTournamentThrowsAction(tournamentId: string) {
  const supabase = createClient();
  const { data: matches } = await supabase
    .from('matches')
    .select('id, active_station_name, player1_id, player2_id, status, player1_legs_won, player2_legs_won')
    .eq('tournament_id', tournamentId);

  if (!matches || matches.length === 0) {
    return { error: 'No matches found in the selected tournament.' };
  }

  // Filter to matches that have active play (in progress or completed with legs played).
  // Unplayed matches, byes, or walkovers with 0 legs have no throws on Nakka.
  const nakkaMatches = matches.filter((m) => {
    if (!m.active_station_name?.startsWith('nakka:') || !m.player1_id || !m.player2_id) {
      return false;
    }
    const legsPlayed = (m.player1_legs_won ?? 0) + (m.player2_legs_won ?? 0);
    return m.status === 'in_progress' || (m.status === 'completed' && legsPlayed > 0);
  });

  if (nakkaMatches.length === 0) {
    return { success: true, totalEligible: 0, syncedCount: 0, totalThrows: 0 };
  }

  let syncedCount = 0;
  let totalThrows = 0;

  // Process in batches of 4 concurrent requests to be courteous to Nakka's servers
  const BATCH_SIZE = 4;
  for (let i = 0; i < nakkaMatches.length; i += BATCH_SIZE) {
    const batch = nakkaMatches.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (m) => {
        try {
          const tmid = m.active_station_name!.replace(/^nakka:/, '');
          const detailRes = await client.fetchMatchDetail(tmid);
          if (!detailRes.ok) return;

          const mappedRes = mapNakkaMatchDetailToTurns(detailRes.value, {
            matchId: m.id,
            player1Id: m.player1_id!,
            player2Id: m.player2_id!,
          });

          if (!mappedRes.ok) return;
          const { turns } = mappedRes.value;

          if (turns.length === 0) return;

          await supabase.from('throws').delete().eq('match_id', m.id);

          const rowsToInsert = nakkaTurnsToThrowInserts(m.id, turns);

          const { error: insErr } = await insertThrowsSafely(supabase, rowsToInsert);
          if (!insErr) {
            syncedCount++;
            totalThrows += turns.length;
          }
        } catch (e: unknown) {
          console.error(`Error syncing throws for match ${m.id}:`, e);
        }
      })
    );
  }

  return {
    success: true,
    totalEligible: nakkaMatches.length,
    syncedCount,
    totalThrows,
  };
}

export interface NakkaTournamentSyncStatus {
  total: number;
  downloaded: number;
  pendingMatchIds: string[];
  isComplete: boolean;
}

/**
 * Checks how many Nakka matches in a tournament already have throws downloaded in the database.
 */
export async function getNakkaTournamentSyncStatusAction(
  tournamentId: string
): Promise<NakkaTournamentSyncStatus> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tournamentId);
  if (!isUuid) {
    return { total: 0, downloaded: 0, pendingMatchIds: [], isComplete: true };
  }

  const supabase = createClient();
  const { data: matches } = await supabase
    .from('matches')
    .select('id, active_station_name, player1_id, player2_id, status, player1_legs_won, player2_legs_won')
    .eq('tournament_id', tournamentId);

  const allNakkaMatches = (matches || []).filter(
    (m) => m.active_station_name?.startsWith('nakka:') && m.player1_id && m.player2_id
  );

  if (allNakkaMatches.length === 0) {
    return { total: 0, downloaded: 0, pendingMatchIds: [], isComplete: true };
  }

  const allNakkaMatchIds = allNakkaMatches.map((m) => m.id);

  // Check which matches have throws in the database
  const { data: recordedThrows } = await supabase
    .from('throws')
    .select('match_id')
    .in('match_id', allNakkaMatchIds);

  const downloadedMatchIds = new Set((recordedThrows || []).map((t) => t.match_id));

  // Eligible matches for throws download:
  // Must be in downloadedMatchIds, OR currently in progress, OR completed with at least 1 leg won.
  // Unplayed matches (0 legs won, pending/scheduled/walkover/bye) never have throws on Nakka.
  const eligibleMatches = allNakkaMatches.filter((m) => {
    if (downloadedMatchIds.has(m.id)) {
      return true;
    }
    const legsPlayed = (m.player1_legs_won ?? 0) + (m.player2_legs_won ?? 0);
    if (m.status === 'in_progress') {
      return true;
    }
    if (m.status === 'completed' && legsPlayed > 0) {
      return true;
    }
    return false;
  });

  const pendingMatchIds = eligibleMatches
    .map((m) => m.id)
    .filter((id) => !downloadedMatchIds.has(id));

  return {
    total: eligibleMatches.length,
    downloaded: downloadedMatchIds.size,
    pendingMatchIds,
    isComplete: pendingMatchIds.length === 0,
  };
}

export interface NakkaLiveSyncResult {
  success?: boolean;
  error?: string;
  updatedMatchesCount?: number;
  isCompleted?: boolean;
}

/**
 * Periodically or on-demand synchronizes an active Nakka tournament with the latest results,
 * match progression, scores, and completion status.
 */
export async function syncLiveNakkaTournamentAction(
  tournamentId: string
): Promise<NakkaLiveSyncResult> {
  const supabase = createClient();

  const { data: tournament } = await supabase
    .from('tournaments')
    .select('id, name, status, bracket_type, phases, registration_fields')
    .eq('id', tournamentId)
    .single();

  if (!tournament) {
    return { error: 'Tournament not found.' };
  }

  if (tournament.status === 'completed' || tournament.status === 'cancelled') {
    return { success: true, updatedMatchesCount: 0, isCompleted: true };
  }

  // Load matches to extract Nakka tournament ID if missing from registration_fields
  const { data: dbMatches } = await supabase
    .from('matches')
    .select('*')
    .eq('tournament_id', tournamentId);

  const nakkaTdid = extractNakkaTournamentId(tournament.registration_fields, dbMatches || []);
  if (!nakkaTdid) {
    return { error: 'Tournament does not have a Nakka ID.' };
  }

  // Fetch latest data from Nakka
  const fetchRes = await client.fetchTournament(nakkaTdid);
  if (!fetchRes.ok) {
    return { error: fetchRes.error.message };
  }

  const nakka = fetchRes.value;

  // Persist nakka_tdid if not already stored in registration_fields
  const currentReg = (tournament.registration_fields && typeof tournament.registration_fields === 'object')
    ? (tournament.registration_fields as Record<string, unknown>)
    : {};
  if (!currentReg.nakka_tdid) {
    await supabase
      .from('tournaments')
      .update({
        registration_fields: {
          ...currentReg,
          nakka_tdid: nakkaTdid,
        },
      })
      .eq('id', tournamentId);
  }

  // Fetch match list from Nakka history (for tmids)
  const historyListRes = await client.fetchTournamentMatchList(nakkaTdid);
  const nakkaMatchesList = historyListRes.ok ? historyListRes.value : [];

  // Fetch players from DB to map Nakka player IDs to Dartify player IDs
  const { data: dbPlayers } = await supabase
    .from('players')
    .select('id, nickname')
    .eq('tournament_id', tournamentId);

  const nakkaIdToDartifyId = new Map<string, string>();
  if (dbPlayers) {
    for (const p of nakka.players) {
      const found = dbPlayers.find((dbP) => dbP.nickname.toLowerCase() === p.name.toLowerCase());
      if (found && p.nakkaId) {
        nakkaIdToDartifyId.set(p.nakkaId, found.id);
      }
    }
  }

  let updatedMatchesCount = 0;
  const existingMatches = dbMatches || [];

  // Auto-repair erroneously completed matches (where neither player won required legs)
  for (const dbM of existingMatches) {
    const reqLegs = dbM.legs_to_win || 3;
    const p1Legs = dbM.player1_legs_won ?? 0;
    const p2Legs = dbM.player2_legs_won ?? 0;
    if (dbM.status === 'completed' && p1Legs < reqLegs && p2Legs < reqLegs) {
      const hasAnyPlay = p1Legs > 0 || p2Legs > 0;
      await supabase
        .from('matches')
        .update({
          status: hasAnyPlay ? 'in_progress' : 'pending',
          winner_id: null,
          ended_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', dbM.id);
      dbM.status = hasAnyPlay ? 'in_progress' : 'pending';
      dbM.winner_id = null;
    }
  }

  if (nakka.importedMatches && nakka.importedMatches.length > 0) {
    for (const m of nakka.importedMatches) {
      const p1Id = m.player1NakkaId ? nakkaIdToDartifyId.get(m.player1NakkaId) ?? null : null;
      const p2Id = m.player2NakkaId ? nakkaIdToDartifyId.get(m.player2NakkaId) ?? null : null;
      const winnerId = m.winnerNakkaId ? nakkaIdToDartifyId.get(m.winnerNakkaId) ?? null : null;
      const tmid = m.tmid || matchToNakkaTmid(m, nakkaMatchesList);

      // Find matching db match
      const matchingDbMatch = existingMatches.find((dbM) => {
        if (m.groupNumber !== null && m.groupNumber !== undefined) {
          const orderMatch =
            dbM.phase_index === m.phaseIndex &&
            dbM.group_number === m.groupNumber &&
            dbM.match_order === m.matchOrder;
          if (orderMatch) return true;

          if (p1Id && p2Id) {
            const playersMatch =
              (dbM.player1_id === p1Id && dbM.player2_id === p2Id) ||
              (dbM.player1_id === p2Id && dbM.player2_id === p1Id);
            if (playersMatch && dbM.group_number === m.groupNumber) return true;
          }
          return false;
        } else {
          return (
            dbM.phase_index === m.phaseIndex &&
            dbM.round === m.round &&
            dbM.match_order === m.matchOrder
          );
        }
      });

      if (matchingDbMatch) {
        const needsPlayerUpdate =
          (p1Id && matchingDbMatch.player1_id !== p1Id) ||
          (p2Id && matchingDbMatch.player2_id !== p2Id);
        const needsScoreUpdate =
          matchingDbMatch.player1_legs_won !== m.player1LegsWon ||
          matchingDbMatch.player2_legs_won !== m.player2LegsWon ||
          matchingDbMatch.status !== m.status ||
          matchingDbMatch.winner_id !== winnerId ||
          (m.player1Average !== null && matchingDbMatch.player1_average !== m.player1Average) ||
          (m.player2Average !== null && matchingDbMatch.player2_average !== m.player2Average);
        const needsStationUpdate =
          Boolean(tmid && (!matchingDbMatch.active_station_name || matchingDbMatch.active_station_name !== `nakka:${tmid}`));

        if (needsPlayerUpdate || needsScoreUpdate || needsStationUpdate) {
          const updatePayload: Database['public']['Tables']['matches']['Update'] = {
            updated_at: new Date().toISOString(),
          };

          if (needsPlayerUpdate) {
            if (p1Id) updatePayload.player1_id = p1Id;
            if (p2Id) updatePayload.player2_id = p2Id;
          }

          if (needsScoreUpdate) {
            updatePayload.player1_legs_won = m.player1LegsWon;
            updatePayload.player2_legs_won = m.player2LegsWon;
            updatePayload.status = m.status;
            updatePayload.winner_id = winnerId;
            if (m.player1Average !== null) updatePayload.player1_average = m.player1Average;
            if (m.player2Average !== null) updatePayload.player2_average = m.player2Average;
            updatePayload.current_leg = Math.max(1, m.player1LegsWon + m.player2LegsWon);
            if (m.status === 'completed' && !matchingDbMatch.ended_at) {
              updatePayload.ended_at = new Date().toISOString();
            }
          }

          if (needsStationUpdate && tmid) {
            updatePayload.active_station_name = `nakka:${tmid}`;
          }

          const { error: matchUpdateErr } = await supabase
            .from('matches')
            .update(updatePayload)
            .eq('id', matchingDbMatch.id);

          if (!matchUpdateErr) {
            updatedMatchesCount++;

            // Advance winner downstream into next bracket round
            if (m.status === 'completed' && winnerId && matchingDbMatch.next_match_id) {
              const isSlot2 = matchingDbMatch.next_match_slot === 2;
              const targetMatch = existingMatches.find((x) => x.id === matchingDbMatch.next_match_id);
              const currentVal = isSlot2 ? targetMatch?.player2_id : targetMatch?.player1_id;
              if (targetMatch && currentVal !== winnerId) {
                const advancePayload: Database['public']['Tables']['matches']['Update'] = {
                  updated_at: new Date().toISOString(),
                };
                if (isSlot2) {
                  advancePayload.player2_id = winnerId;
                  targetMatch.player2_id = winnerId;
                } else {
                  advancePayload.player1_id = winnerId;
                  targetMatch.player1_id = winnerId;
                }
                await supabase
                  .from('matches')
                  .update(advancePayload)
                  .eq('id', matchingDbMatch.next_match_id);
              }
            }
          }
        }
      }
    }
  }

  // Auto-trigger background throw downloads for newly finished matches
  void triggerNakkaThrowsSync(tournamentId);

  // If Nakka tournament completed, finalize tournament in Dartify
  if (nakka.isCompleted) {
    await supabase
      .from('tournaments')
      .update({
        status: 'completed',
        registration_fields: {
          ...currentReg,
          nakka_tdid: nakkaTdid,
          nakka_completed: true,
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', tournamentId);

    // Confirm all participants
    await supabase
      .from('players')
      .update({ check_in_status: 'confirmed', checked_in: true })
      .eq('tournament_id', tournamentId);
  }

  return {
    success: true,
    updatedMatchesCount,
    isCompleted: nakka.isCompleted,
  };
}

/**
 * Public, read-only server action to fetch a live Nakka tournament for ephemeral viewing.
 * Requires NO authentication and performs NO writes to Supabase.
 */
export async function fetchEphemeralNakkaTournamentAction(urlOrId: string) {
  const resource = parseAnyNakkaResource(urlOrId);
  const tdid = resource?.type === 'tournament' ? resource.id : parseNakkaIdFromUrl(urlOrId);

  if (!tdid) {
    return { error: 'Invalid Nakka tournament identifier or URL.' };
  }

  const tourneyRes = await client.fetchTournament(tdid);
  if (!tourneyRes.ok) {
    return { error: tourneyRes.error.message };
  }

  const historyListRes = await client.fetchTournamentMatchList(tdid);
  const nakkaMatchesList = historyListRes.ok ? historyListRes.value : [];

  if (tourneyRes.value.importedMatches && nakkaMatchesList.length > 0) {
    const playerMap = new Map(tourneyRes.value.players.map((p) => [p.nakkaId, p.name]));
    for (const m of tourneyRes.value.importedMatches) {
      if (!m.tmid) {
        const p1Name = m.player1NakkaId ? playerMap.get(m.player1NakkaId) : undefined;
        const p2Name = m.player2NakkaId ? playerMap.get(m.player2NakkaId) : undefined;
        m.tmid = matchToNakkaTmid(
          {
            player1NakkaId: m.player1NakkaId,
            player2NakkaId: m.player2NakkaId,
            player1Name: p1Name,
            player2Name: p2Name,
            groupNumber: m.groupNumber,
            matchOrder: m.matchOrder,
            isThirdPlaceMatch: m.matchOrder === 2 && !m.groupNumber,
          },
          nakkaMatchesList
        ) ?? undefined;
      }
    }
  }

  return {
    success: true,
    data: tourneyRes.value,
    historyMatches: nakkaMatchesList,
  };
}

/**
 * Public, read-only server action to fetch a live Nakka match and its throws for ephemeral viewing.
 * Requires NO authentication and performs NO writes to Supabase.
 */
export async function fetchEphemeralNakkaMatchAction(
  tmidOrUrl: string,
  player1Id: string = 'p1',
  player2Id: string = 'p2'
) {
  const resource = parseAnyNakkaResource(tmidOrUrl);
  const tmid = resource?.type === 'match' ? resource.id : tmidOrUrl.trim().replace(/^nakka:/, '');

  if (!tmid) {
    return { error: 'Invalid Nakka match identifier or URL.' };
  }

  const detailRes = await client.fetchMatchDetail(tmid);
  if (!detailRes.ok) {
    return { error: detailRes.error.message };
  }

  const mapped = mapNakkaMatchDetailToTurns(detailRes.value, {
    matchId: tmid,
    player1Id,
    player2Id,
    player1Name: detailRes.value.statsData?.[0]?.name,
    player2Name: detailRes.value.statsData?.[1]?.name,
    startScore: detailRes.value.startScore || 501,
  });

  if (!mapped.ok) {
    return { error: mapped.error.message };
  }

  const derived = deriveScoreFromThrows(mapped.value.turns, {
    player1Id,
    player2Id,
    legsToWin: 3,
  });

  return {
    success: true,
    tmid,
    turns: mapped.value.turns,
    stats: mapped.value.stats,
    derived,
    raw: detailRes.value,
  };
}

/**
 * Downloads all throws for an ephemeral Nakka tournament without persisting to DB.
 * Used by the ephemeral tournament standings / stats view.
 */
export async function fetchEphemeralNakkaTournamentThrowsAction(urlOrId: string): Promise<{
  success: boolean;
  throws: ThrowRow[];
  error?: string;
}> {
  try {
    const resource = parseAnyNakkaResource(urlOrId);
    const tdid = resource?.type === 'tournament' ? resource.id : parseNakkaIdFromUrl(urlOrId);

    if (!tdid) {
      return { success: false, throws: [], error: 'Invalid Nakka tournament identifier or URL.' };
    }

    const tourneyRes = await client.fetchTournament(tdid);
    if (!tourneyRes.ok) {
      return { success: false, throws: [], error: tourneyRes.error.message };
    }

    const historyListRes = await client.fetchTournamentMatchList(tdid);
    const nakkaMatchesList = historyListRes.ok ? historyListRes.value : [];
    const playerMap = new Map(tourneyRes.value.players.map((p) => [p.nakkaId, p.name]));

    const matchesToFetch = (tourneyRes.value.importedMatches || [])
      .map((m) => {
        const p1Name = m.player1NakkaId ? playerMap.get(m.player1NakkaId) : undefined;
        const p2Name = m.player2NakkaId ? playerMap.get(m.player2NakkaId) : undefined;
        const tmid =
          m.tmid ||
          matchToNakkaTmid(
            {
              player1NakkaId: m.player1NakkaId,
              player2NakkaId: m.player2NakkaId,
              player1Name: p1Name,
              player2Name: p2Name,
              groupNumber: m.groupNumber,
              matchOrder: m.matchOrder,
              isThirdPlaceMatch: m.matchOrder === 2 && !m.groupNumber,
            },
            nakkaMatchesList
          );
        return {
          ...m,
          tmid: tmid ?? undefined,
        };
      })
      .filter((m) => m.tmid && (m.status === 'completed' || m.player1LegsWon > 0 || m.player2LegsWon > 0));

    const allThrows: ThrowRow[] = [];
    const baseTime = Date.now();
    const BATCH_SIZE = 5;

    for (let i = 0; i < matchesToFetch.length; i += BATCH_SIZE) {
      const batch = matchesToFetch.slice(i, i + BATCH_SIZE);
      const batchThrows = await Promise.all(
        batch.map(async (m) => {
          try {
            const p1Id = m.player1NakkaId || 'p1';
            const p2Id = m.player2NakkaId || 'p2';
            const detailRes = await client.fetchMatchDetail(m.tmid!);
            if (!detailRes.ok) return [];

            const mappedRes = mapNakkaMatchDetailToTurns(detailRes.value, {
              matchId: m.tmid!,
              player1Id: p1Id,
              player2Id: p2Id,
              player1Name: detailRes.value.statsData?.[0]?.name,
              player2Name: detailRes.value.statsData?.[1]?.name,
              startScore: detailRes.value.startScore || 501,
            });

            if (!mappedRes.ok || !mappedRes.value.turns) return [];
            const matchId = m.matchKey || `m_${m.phaseIndex}_${m.round}_${m.matchOrder}`;

            return mappedRes.value.turns.map(
              (t, idx) =>
                ({
                  id: `ephemeral_${m.tmid}_${t.legNumber}_${t.roundNumber}_${t.throwerSlot}`,
                  match_id: matchId,
                  leg_number: t.legNumber,
                  round_number: t.roundNumber,
                  player_id: t.throwerSlot === 1 ? p1Id : p2Id,
                  points_scored: t.pointsScored,
                  score_before: t.scoreBefore,
                  score_after: t.scoreAfter,
                  is_bust: t.isBust,
                  thrower_slot: t.throwerSlot,
                  darts_thrown: t.dartsThrown ?? 3,
                  created_at: new Date(baseTime + idx * 100).toISOString(),
                } as ThrowRow)
            );
          } catch {
            return [];
          }
        })
      );
      for (const res of batchThrows) {
        allThrows.push(...res);
      }
    }

    return {
      success: true,
      throws: allThrows,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to fetch ephemeral tournament throws.';
    return { success: false, throws: [], error: errorMsg };
  }
}


