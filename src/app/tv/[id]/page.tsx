import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { TVScoreboardClient } from '@/features/tv-scoreboard/TVScoreboardClient';
import {
  findTournamentByIdOrSlug,
  loadActiveAds,
  loadOrganizerVenueProfile,
  loadTournamentLiveData,
} from '@/infrastructure/supabase/read-models/tournament-views';
import { isFeatureFlagEnabled } from '@/infrastructure/supabase/feature-flag-repository';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Tv } from '@/components/icons';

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
        <Tv className="size-12 text-muted-foreground mb-4" />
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

  const [{ players, boards, matches }, ads, organizerProfile, isChromecastEnabled] = await Promise.all([
    loadTournamentLiveData(supabase, tournament),
    loadActiveAds(supabase, tournament.id),
    loadOrganizerVenueProfile(supabase, tournament.organizer_id),
    isFeatureFlagEnabled(supabase, 'chromecast_button'),
  ]);

  const venueName = organizerProfile?.venue_name || organizerProfile?.full_name || null;

  return (
    <TVScoreboardClient
      tournament={tournament}
      initialPlayers={players}
      initialBoards={boards}
      initialMatches={matches}
      initialAds={ads}
      venueName={venueName}
      isChromecastEnabled={isChromecastEnabled}
    />
  );
}
