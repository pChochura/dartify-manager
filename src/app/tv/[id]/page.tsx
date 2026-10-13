import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { TVScoreboardClient } from '@/features/tv-scoreboard/TVScoreboardClient';
import {
  findTournamentByIdOrSlug,
  loadActiveAds,
  loadTournamentLiveData,
} from '@/infrastructure/supabase/read-models/tournament-views';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Tv } from 'lucide-react';

interface TVPageProps {
  params: {
    id: string;
  };
}

export default async function TVScoreboardPage({ params }: TVPageProps) {
  const { id } = params;
  const supabase = createClient();
  const t = await getTranslations('TV');

  const tournament = await findTournamentByIdOrSlug(supabase, id);

  if (!tournament) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center">
        <div className="p-4 rounded-2xl bg-card/25 border border-border/50 mb-4 shadow-xs">
          <Tv className="w-10 h-10 text-muted-foreground" />
        </div>
        <h1 className="text-2xl font-bold mb-2 tracking-tight">{t('tournamentNotFound')}</h1>
        <p className="text-muted-foreground text-sm max-w-sm mb-6">
          {t('tournamentNotFoundDesc')}
        </p>
        <Button asChild variant="outline" className="rounded-xl border-border/60 hover:bg-muted/30">
          <Link href="/dashboard" className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backToDashboard')}</span>
          </Link>
        </Button>
      </div>
    );
  }

  const [{ players, boards, matches }, ads] = await Promise.all([
    loadTournamentLiveData(supabase, tournament),
    loadActiveAds(supabase, tournament.id),
  ]);

  return (
    <TVScoreboardClient
      tournament={tournament}
      initialPlayers={players}
      initialBoards={boards}
      initialMatches={matches}
      initialAds={ads}
    />
  );
}
