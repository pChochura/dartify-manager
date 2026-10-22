import { createClient } from '@/lib/supabase/server';
import {
  findTournamentByPublicSlug,
  findUserProfile,
} from '@/infrastructure/supabase/read-models/listing-views';
import {
  findTournamentDivisions,
  loadTournamentLiveData,
  loadOrganizerVenueProfile,
} from '@/infrastructure/supabase/read-models/tournament-views';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { PlayerJoinClient } from '@/features/player-join/PlayerJoinClient';
import { Button } from '@/components/ui/button';
import { AlertCircle, ArrowLeft } from '@/components/icons';
import type { Metadata } from 'next';

interface PlayerJoinPageProps {
  params: {
    slug: string;
  };
}

export async function generateMetadata({ params }: PlayerJoinPageProps): Promise<Metadata> {
  const { slug } = params;
  const supabase = createClient();

  const tournament = await findTournamentByPublicSlug(supabase, slug);

  if (!tournament) {
    return {
      title: 'Tournament Not Found • Dartify',
    };
  }

  return {
    title: `${tournament.name} • Player Check-In | Dartify`,
    description: `Official check-in page for ${tournament.name}. Join the live tournament lobby right from your phone.`,
  };
}

export default async function PlayerJoinPage({ params }: PlayerJoinPageProps) {
  const { slug } = params;
  const t = await getTranslations('PlayerJoin');

  const supabase = createClient();

  const tournament = await findTournamentByPublicSlug(supabase, slug);

  if (!tournament) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center antialiased">
        <div className="max-w-md w-full p-8 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs flex flex-col items-center gap-4">
          <AlertCircle className="size-12 text-muted-foreground mb-1" />

          <div className="flex flex-col gap-1.5">
            <h1 className="text-xl font-bold tracking-tight">
              {t('notFoundTitle')}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('notFoundDesc')}
            </p>
          </div>

          <Button asChild variant="outline" size="sm" className="h-9 rounded-xl mt-2 gap-2 text-xs">
            <Link href="/">
              <ArrowLeft className="w-3.5 h-3.5 rtl:-scale-x-100" />
              <span>{t('backHome')}</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const [
    { players, boards, matches },
    siblingDivisions,
    organizerProfile,
  ] = await Promise.all([
    loadTournamentLiveData(supabase, tournament),
    findTournamentDivisions(supabase, tournament),
    loadOrganizerVenueProfile(supabase, tournament.organizer_id),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let currentUser: { id: string; nickname?: string | null } | null = null;
  if (user) {
    const profile = await findUserProfile(supabase, user.id);
    currentUser = {
      id: user.id,
      nickname: profile?.nickname || profile?.full_name || null,
    };
  }

  return (
    <PlayerJoinClient
      tournament={tournament}
      players={players}
      boards={boards}
      matches={matches}
      currentUser={currentUser}
      divisions={siblingDivisions || []}
      venueName={organizerProfile?.venue_name || organizerProfile?.full_name || null}
      venueAddress={organizerProfile?.address || null}
    />
  );
}
