import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import {
  findTournamentById,
  findTournamentDivisions,
  loadTournamentLiveData,
  loadArchivedPlayers,
} from '@/infrastructure/supabase/read-models/tournament-views';
import {
  createDefaultTournamentPhases,
  parseTournamentPhases,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import { parseDraftGenerationMode, type DraftGenerationMode } from '@/domain/tournament/seeding';
import { LiveTournamentDashboard } from '@/features/tournament-live/LiveTournamentDashboard';

interface TournamentDetailPageProps {
  params: {
    id: string;
  };
}

export default async function TournamentDetailPage({ params }: TournamentDetailPageProps) {
  const { id } = params;

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const tournament = await findTournamentById(supabase, id);
  if (!tournament) {
    notFound();
  }

  if (tournament.deleted_at) {
    redirect('/dashboard');
  }

  const [
    { players: playersList, boards: boardsList, matches: matchesList },
    archivedPlayersList,
    divisionsList,
  ] = await Promise.all([
    loadTournamentLiveData(supabase, tournament),
    loadArchivedPlayers(supabase, tournament.id),
    findTournamentDivisions(supabase, tournament),
  ]);

  const tournamentPhases = parseTournamentPhases(tournament.phases);
  const configuredPhases = tournamentPhases.length
    ? tournamentPhases
    : createDefaultTournamentPhases(
        (tournament.bracket_type as TournamentPhaseFormat) || 'single_elimination',
        tournament.max_players || 16
      );

  const cookieStore = cookies();
  const savedDraftModeCookie = cookieStore.get(`dartify_draft_mode_${tournament.id}`)?.value;
  const initialDraftMode: DraftGenerationMode = parseDraftGenerationMode(savedDraftModeCookie) ?? 'random';

  return (
    <LiveTournamentDashboard
      tournament={tournament}
      divisions={divisionsList}
      initialBoards={boardsList}
      initialMatches={matchesList}
      initialPlayers={playersList}
      archivedPlayers={archivedPlayersList}
      configuredPhases={configuredPhases}
      initialDraftMode={initialDraftMode}
    />
  );
}
