import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  findTournamentByIdOrSlug,
  loadTournamentLiveData,
} from '@/infrastructure/supabase/read-models/tournament-views';
import { PrintBracketClient } from '@/features/tournament-print/PrintBracketClient';

interface PrintBracketPageProps {
  params: {
    id: string;
  };
}

export async function generateMetadata({
  params,
}: PrintBracketPageProps): Promise<Metadata> {
  const { id } = params;
  const supabase = createClient();
  const tournament = await findTournamentByIdOrSlug(supabase, id);

  if (!tournament) {
    return { title: 'Wydruk drabinki • Dartify' };
  }

  return {
    title: `Drabinka turniejowa • ${tournament.name} | Dartify`,
  };
}

export default async function PrintBracketPage({
  params,
}: PrintBracketPageProps) {
  const { id } = params;
  const supabase = createClient();

  const tournament = await findTournamentByIdOrSlug(supabase, id);
  if (!tournament) {
    notFound();
  }

  const { players, boards, matches } = await loadTournamentLiveData(supabase, tournament);

  return (
    <PrintBracketClient
      tournament={tournament}
      matches={matches}
      players={players}
      boards={boards}
    />
  );
}
