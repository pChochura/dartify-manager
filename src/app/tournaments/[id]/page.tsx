import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft, Trophy } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  findTournamentByIdOrSlug,
  loadActiveAds,
  loadTournamentLiveData,
  loadOrganizerVenueProfile,
  loadClubRefs,
} from '@/infrastructure/supabase/read-models/tournament-views';
import { PublicTournamentClient } from '@/features/tournament-public/PublicTournamentClient';

interface TournamentPublicPageProps {
  params: {
    id: string;
  };
}

export async function generateMetadata({
  params,
}: TournamentPublicPageProps): Promise<Metadata> {
  const { id } = params;
  const supabase = createClient();

  const tournament = await findTournamentByIdOrSlug(supabase, id);

  if (!tournament) {
    return {
      title: 'Tournament Not Found • Dartify',
    };
  }

  return {
    title: `${tournament.name} • Live Bracket & Standings | Dartify`,
    description: `Follow ${tournament.name} live. View real-time group standings, bracket progression, and turn-by-turn match throws on Dartify.`,
  };
}

export default async function TournamentPublicPage({
  params,
}: TournamentPublicPageProps) {
  const { id } = params;
  const supabase = createClient();
  const t = await getTranslations('Tournament.publicView');

  const tournament = await findTournamentByIdOrSlug(supabase, id);

  if (!tournament) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center antialiased">
        <div className="max-w-md w-full p-8 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs flex flex-col items-center gap-4">
          <Trophy className="size-12 text-muted-foreground mb-1" />

          <div className="flex flex-col gap-1.5">
            <h1 className="text-xl font-bold tracking-tight">
              {t('tournamentNotFound')}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('tournamentNotFoundDesc')}
            </p>
          </div>

          <Button asChild variant="outline" size="sm" className="h-9 rounded-xl mt-2 gap-2 text-xs">
            <Link href="/join">
              <ArrowLeft className="w-3.5 h-3.5 rtl:-scale-x-100" />
              <span>{t('backHome')}</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const organizerId = tournament.organizer_id;
  const [{ players, boards, matches }, ads, organizerProfile, clubRefs] = await Promise.all([
    loadTournamentLiveData(supabase, tournament),
    loadActiveAds(supabase, tournament.id),
    loadOrganizerVenueProfile(supabase, organizerId),
    loadClubRefs(supabase, [tournament.club_id]),
  ]);
  const club = tournament.club_id ? clubRefs.get(tournament.club_id) : undefined;

  return (
    <PublicTournamentClient
      tournament={tournament}
      initialPlayers={players}
      initialBoards={boards}
      initialMatches={matches}
      initialAds={ads}
      venueName={organizerProfile?.venue_name || organizerProfile?.full_name || null}
      clubName={club?.name ?? null}
      clubSlug={club?.slug ?? null}
      venueAddress={organizerProfile?.address || null}
    />
  );
}
