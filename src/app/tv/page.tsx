import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { TVConnectClient, type ActiveTournamentSummary } from '@/features/tv-connect/TVConnectClient';
import { listOrganizerActiveTournaments } from '@/infrastructure/supabase/read-models/listing-views';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Smart TV Quick Connect • Dartify TV',
  description: 'Pair your Smart TV or venue display with your organizer device, or launch a live scoreboard by slug.',
};

export default async function TVHubPage() {
  const t = await getTranslations('TV');
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const organizerTournaments: ActiveTournamentSummary[] = user
    ? await listOrganizerActiveTournaments(supabase, user.id)
    : [];

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader user={user} context={t('liveScoreboard')} />

      <PageContainer className="gap-6 flex-1">
        <TVConnectClient
          organizerTournaments={organizerTournaments}
          isOrganizerLoggedIn={!!user}
        />
      </PageContainer>
    </AppFrame>
  );
}
