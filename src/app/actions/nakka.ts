'use server';

import { createClient } from '@/lib/supabase/server';
import { NakkaHttpClient } from '@/infrastructure/integrations/nakka/client';
import { exportDartifyTournamentToNakka } from '@/domain/integrations/nakka/mapper';
import { bulkAddPlayersAction } from '@/app/dashboard/tournaments/actions';
import { createTournamentDeps } from '@/infrastructure/supabase/tournament-repositories';
import { createTournament } from '@/application/tournament/tournament-use-cases';
import { createDefaultTournamentPhases, serializeTournamentPhases } from '@/domain/tournament/phases';
import type { TournamentSettingsInput } from '@/domain/tournament/settings';
import {
  findTournamentById,
  loadTournamentLiveData,
} from '@/infrastructure/supabase/read-models/tournament-views';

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
  const phases = createDefaultTournamentPhases(nakka.bracketType, maxPlayers).map((p) => ({
    ...p,
    gameMode: nakka.format,
    legsToWin: 2,
  }));

  const settings: TournamentSettingsInput = {
    name: nakka.name,
    gameMode: nakka.format,
    maxPlayers,
    legsToWin: 2,
    boardsCount: options?.boardsCount || 4,
    isPrivate: false,
    requiresFee: false,
    hasGroupReferees: false,
    clubId: options?.clubId ?? null,
    phasesJson: JSON.stringify(serializeTournamentPhases(phases)),
  };

  const createRes = await createTournament(deps, user.id, settings);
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

  return {
    success: true,
    tournamentId,
    tournamentName: nakka.name,
    playersCount: nakka.players.length,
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
