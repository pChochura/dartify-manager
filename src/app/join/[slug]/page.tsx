import { createClient } from '@/lib/supabase/server';
import {
  findTournamentByPublicSlug,
  findUserProfile,
} from '@/infrastructure/supabase/read-models/listing-views';
import {
  findTournamentDivisions,
  loadTournamentLiveData,
  loadOrganizerVenueProfile,
  loadClubRefs,
} from '@/infrastructure/supabase/read-models/tournament-views';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { PlayerJoinClient } from '@/features/player-join/PlayerJoinClient';
import { CleanupDeadTournamentSession } from './CleanupDeadTournamentSession';
import { Button } from '@/components/ui/button';
import { AlertCircle, ArrowLeft, Lock, Settings } from '@/components/icons';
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

  if (!tournament || tournament.is_draft) {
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
      <div className="min-h-[100dvh] bg-background text-foreground flex flex-col items-center justify-center p-6 text-center antialiased">
        <CleanupDeadTournamentSession slug={slug} />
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (tournament.is_draft) {
    const isOrganizer = Boolean(user && user.id === tournament.organizer_id);
    return (
      <div className="min-h-[100dvh] bg-background text-foreground flex flex-col items-center justify-center p-6 text-center antialiased">
        <div className="max-w-md w-full p-8 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs flex flex-col items-center gap-4">
          <div className="size-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
            <Lock className="size-6" />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-center gap-2 mb-0.5">
              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 rounded-full font-mono">
                {t('draftBadge')}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              {t('draftTitle')}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('draftDesc')}
            </p>
          </div>

          {isOrganizer ? (
            <Button asChild size="sm" className="h-9 rounded-xl mt-2 gap-2 text-xs font-bold">
              <Link href={`/dashboard/tournaments/${tournament.id}/edit`}>
                <Settings className="size-3.5" />
                <span>{t('editTournament')}</span>
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm" className="h-9 rounded-xl mt-2 gap-2 text-xs">
              <Link href="/join">
                <ArrowLeft className="w-3.5 h-3.5 rtl:-scale-x-100" />
                <span>{t('backToTournaments')}</span>
              </Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  const [
    { players, boards, matches },
    siblingDivisions,
    organizerProfile,
    clubRefs,
  ] = await Promise.all([
    loadTournamentLiveData(supabase, tournament),
    findTournamentDivisions(supabase, tournament),
    loadOrganizerVenueProfile(supabase, tournament.organizer_id),
    loadClubRefs(supabase, [tournament.club_id]),
  ]);
  const club = tournament.club_id ? clubRefs.get(tournament.club_id) : undefined;

  let currentUser: { id: string; nickname?: string | null; fullName?: string | null } | null = null;
  if (user) {
    const profile = await findUserProfile(supabase, user.id);
    currentUser = {
      id: user.id,
      nickname: profile?.nickname || profile?.full_name || null,
      fullName: profile?.full_name || null,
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
      clubName={club?.name ?? null}
      clubSlug={club?.slug ?? null}
      venueAddress={organizerProfile?.address || null}
    />
  );
}
