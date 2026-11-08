import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  findTournamentByIdOrSlug,
  loadTournamentLiveData,
} from '@/infrastructure/supabase/read-models/tournament-views';
import { PrintGroupsClient } from '@/features/tournament-print/PrintGroupsClient';

interface PrintGroupsPageProps {
  params: {
    id: string;
  };
}

export async function generateMetadata({
  params,
}: PrintGroupsPageProps): Promise<Metadata> {
  const { id } = params;
  const supabase = createClient();
  const tournament = await findTournamentByIdOrSlug(supabase, id);

  if (!tournament) {
    return { title: 'Wydruk grup • Dartify' };
  }

  return {
    title: `Tabele grupowe • ${tournament.name} | Dartify`,
  };
}

export default async function PrintGroupsPage({
  params,
}: PrintGroupsPageProps) {
  const { id } = params;
  const supabase = createClient();

  const tournament = await findTournamentByIdOrSlug(supabase, id);
  if (!tournament) {
    notFound();
  }

  const { players, boards, matches } = await loadTournamentLiveData(supabase, tournament);

  return (
    <PrintGroupsClient
      tournament={tournament}
      matches={matches}
      players={players}
      boards={boards}
    />
  );
}
