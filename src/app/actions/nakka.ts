'use server';

import { createClient } from '@/lib/supabase/server';
import { NakkaHttpClient } from '@/infrastructure/integrations/nakka/client';
import {
  exportDartifyTournamentToNakka,
  parseNakkaPlayerIdFromUrl,
} from '@/domain/integrations/nakka/mapper';
import type { NakkaProfileSnapshot } from '@/domain/player/stats';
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
import { revalidatePath } from 'next/cache';

const client = new NakkaHttpClient();

export async function fetchNakkaTournamentAction(urlOrId: string) {
  const result = await client.fetchTournament(urlOrId);
  if (!result.ok) {
    return { error: result.error.message };
  }
  return { success: true, data: result.value };
}

export async function importNakkaPlayersAction(tournamentId: string, urlOrId: string) {
  const fetchResult = await client.fetchTournament(urlOrId);
  if (!fetchResult.ok) {
    return { error: fetchResult.error.message };
  }

  const { players } = fetchResult.value;
  if (players.length === 0) {
    return { error: 'W wybranym turnieju Nakka nie znaleziono żadnych graczy.' };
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
        started_at: new Date().toISOString(),
        ended_at: m.status === 'completed' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      };
    });

    await supabase.from('matches').delete().eq('tournament_id', tournamentId);
    const { error: matchesInsertError } = await supabase.from('matches').insert(matchesToInsert);
    if (matchesInsertError) {
      console.error('Failed to insert Nakka matches:', matchesInsertError);
      return { error: `Błąd podczas zapisywania meczów turnieju: ${matchesInsertError.message}` };
    }

    const targetStatus = nakka.isCompleted ? 'completed' : 'in_progress';
    await supabase
      .from('tournaments')
      .update({
        status: targetStatus,
        bracket_type: phases[0].format,
        phases: serializeTournamentPhases(phases),
        updated_at: new Date().toISOString(),
      })
      .eq('id', tournamentId);
  }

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
    return { error: 'Musisz być zalogowany, aby zaimportować turniej.' };
  }

  return importSingleNakkaTournament(supabase, user.id, urlOrId, options);
}

export async function fetchNakkaLeagueAction(urlOrId: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Musisz być zalogowany, aby pobrać dane ligi.' };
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
    return { error: 'Musisz być zalogowany, aby zaimportować ligę.' };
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

  revalidatePath('/dashboard');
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
    return { error: 'Turniej nie został odnaleziony.' };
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
    return { error: 'Nieautoryzowany dostęp.' };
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
    return { error: 'Nieprawidłowy adres URL lub ID profilu Nakka.' };
  }

  const result = await client.fetchPlayerStats(resolvedId);
  if (!result.ok) {
    return { error: result.error.message };
  }

  return { success: true, stats: result.value };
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
    return { error: 'Nieautoryzowany dostęp.' };
  }

  const resolvedId = parseNakkaPlayerIdFromUrl(urlOrId);
  if (!resolvedId) {
    return { error: 'Nieprawidłowy adres URL lub ID profilu Nakka.' };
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

  let updatedNickname: string | undefined;
  if (options?.importNickname && stats.name) {
    const trimmedNick = stats.name.trim().slice(0, 50);
    if (trimmedNick) {
      await supabase
        .from('profiles')
        .update({ nickname: trimmedNick })
        .eq('id', user.id);
      updatedNickname = trimmedNick;
    }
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

