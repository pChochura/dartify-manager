'use server';

import { createClient } from '@/lib/supabase/server';
import { NakkaHttpClient } from '@/infrastructure/integrations/nakka/client';
import { exportDartifyTournamentToNakka } from '@/domain/integrations/nakka/mapper';
import { bulkAddPlayersAction } from '@/app/dashboard/tournaments/actions';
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
