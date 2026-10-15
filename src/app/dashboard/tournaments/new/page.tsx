import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { NewTournamentClient } from './NewTournamentClient';
import { loadAllocatedBoardsForOrganizer } from '@/infrastructure/supabase/read-models/tournament-views';

export default async function NewTournamentPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?role=organizer&next=/dashboard/tournaments/new');
  }

  const venueBoardsCount = Number(user.user_metadata?.default_boards_count) || 4;
  const allocatedBoards = await loadAllocatedBoardsForOrganizer(supabase, user.id);

  return (
    <NewTournamentClient
      venueBoardsCount={venueBoardsCount}
      allocatedBoards={allocatedBoards}
    />
  );
}
