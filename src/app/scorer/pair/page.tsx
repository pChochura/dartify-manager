import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { cleanStationPairingCode } from '@/domain/board/station';
import { loadOrganizerTournamentsForPairing } from '@/infrastructure/supabase/read-models/scorer-views';
import { StationPairClient } from '@/features/board-station/StationPairClient';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pair Board Station • Dartify',
  description: 'Pair and launch tournament boards to a station screen.',
};

interface StationPairPageProps {
  searchParams?: {
    code?: string;
    pair?: string;
  };
}

export default async function StationPairPage({ searchParams }: StationPairPageProps) {
  const queryPairCode = searchParams?.code || searchParams?.pair || '';
  const cleanCode = cleanStationPairingCode(queryPairCode);
  const t = await getTranslations('ScorerHub');
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const organizerTournaments = user
    ? await loadOrganizerTournamentsForPairing(supabase, user.id)
    : [];

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={t('pairScreenTitle')} backHref="/scorer" />
      <PageContainer className="max-w-xl">
        <StationPairClient
          initialCode={cleanCode}
          organizerTournaments={organizerTournaments}
          isLoggedIn={Boolean(user)}
        />
      </PageContainer>
    </AppFrame>
  );
}
