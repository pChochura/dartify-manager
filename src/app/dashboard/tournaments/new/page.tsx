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

export default async function NewTournamentPage() {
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

  return (
    <NewTournamentClient
      venueBoardsCount={venueBoardsCount}
      allocatedBoards={allocatedBoards}
      leaguesWithSeasons={leaguesWithSeasons}
      clubs={myClubs.map(({ club }) => club)}
    />
  );
}
