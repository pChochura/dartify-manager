import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  findTournamentByIdOrSlug,
  loadTournamentLiveData,
} from '@/infrastructure/supabase/read-models/tournament-views';
import { PrintScoresheetClient } from '@/features/tournament-print/PrintScoresheetClient';

interface PrintScoresheetPageProps {
  params: {
    id: string;
  };
}

export async function generateMetadata({
  params,
}: PrintScoresheetPageProps): Promise<Metadata> {
  const { id } = params;
  const supabase = createClient();
  const tournament = await findTournamentByIdOrSlug(supabase, id);

  if (!tournament) {
    return { title: 'Druk protokołów • Dartify' };
  }

  return {
    title: `Protokoły meczowe • ${tournament.name} | Dartify`,
  };
}

export default async function PrintScoresheetPage({
  params,
}: PrintScoresheetPageProps) {
  const { id } = params;
  const supabase = createClient();

  const tournament = await findTournamentByIdOrSlug(supabase, id);
  if (!tournament) {
    notFound();
  }

  const { players, matches, boards } = await loadTournamentLiveData(supabase, tournament);

  return (
    <PrintScoresheetClient
      tournament={tournament}
      matches={matches}
      players={players}
      boards={boards}
    />
  );
}
