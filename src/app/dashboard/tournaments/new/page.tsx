import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { NewTournamentClient } from './NewTournamentClient';
import { loadAllocatedBoardsForOrganizer } from '@/infrastructure/supabase/read-models/tournament-views';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import type { LeagueWithSeasonsOption } from '@/components/TournamentLeagueSelector';

export default async function NewTournamentPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?role=organizer&next=/dashboard/tournaments/new');
  }

  const venueBoardsCount = Number(user.user_metadata?.default_boards_count) || 4;
  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);

  const [allocatedBoards, myLeagues] = await Promise.all([
    loadAllocatedBoardsForOrganizer(supabase, user.id),
    leagueRepo.listByOrganizer(user.id),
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
    />
  );
}
