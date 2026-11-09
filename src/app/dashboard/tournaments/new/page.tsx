import { createClient } from '@/lib/supabase/server';
import { requireApprovedOrganizer } from '@/infrastructure/supabase/auth-guard';
import { NewTournamentClient } from './NewTournamentClient';
import { loadAllocatedBoardsForOrganizer } from '@/infrastructure/supabase/read-models/tournament-views';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import type { LeagueWithSeasonsOption } from '@/components/TournamentLeagueSelector';

interface Props {
  searchParams?: {
    leagueSeasonId?: string;
    playoffs?: string;
  };
}

export default async function NewTournamentPage({ searchParams }: Props) {
  const supabase = createClient();
  const { user } = await requireApprovedOrganizer(supabase, '/dashboard/tournaments/new');

  const venueBoardsCount = 4;
  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);

  const [allocatedBoards, myLeagues, myClubs] = await Promise.all([
    loadAllocatedBoardsForOrganizer(supabase, user.id),
    leagueRepo.listByOrganizer(user.id),
    createSupabaseClubRepository(supabase).listByOwner(user.id),
  ]);

  const leaguesWithSeasons: LeagueWithSeasonsOption[] = await Promise.all(
    myLeagues.map(async (league) => {
      const seasons = await seasonRepo.listByLeague(league.id);
      return { league, seasons };
    })
  );

  let initialName = '';
  let initialLeagueSeasonId: string | null = null;
  let initialMaxPlayers = 16;

  if (searchParams?.leagueSeasonId) {
    const targetSeasonId = searchParams.leagueSeasonId;
    const match = leaguesWithSeasons.find((item) =>
      item.seasons.some((s) => s.id === targetSeasonId)
    );
    if (match) {
      initialLeagueSeasonId = targetSeasonId;
      const targetSeason = match.seasons.find((s) => s.id === targetSeasonId);
      if (searchParams.playoffs === 'true') {
        initialName = `${match.league.name} - Play-offs`;
        if (targetSeason?.qualificationCutoff) {
          initialMaxPlayers = targetSeason.qualificationCutoff;
        }
      }
    }
  }

  return (
    <NewTournamentClient
      venueBoardsCount={venueBoardsCount}
      allocatedBoards={allocatedBoards}
      leaguesWithSeasons={leaguesWithSeasons}
      clubs={myClubs.map(({ club }) => club)}
      initialName={initialName}
      initialLeagueSeasonId={initialLeagueSeasonId}
      initialMaxPlayers={initialMaxPlayers}
    />
  );
}
