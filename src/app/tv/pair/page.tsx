import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { TVPairClient } from '@/features/tv-connect/TVPairClient';
import { listOrganizerActiveTournaments } from '@/infrastructure/supabase/read-models/listing-views';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cast Scoreboard to TV • Dartify',
  description: 'Pair and broadcast live tournament scoreboard to your venue TV screen.',
};

interface TVPairPageProps {
  searchParams: {
    code?: string;
  };
}

export default async function TVPairPage({ searchParams }: TVPairPageProps) {
  const code = (searchParams?.code || '').trim().toUpperCase();
  const t = await getTranslations('TV');
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const organizerTournaments = user
    ? await listOrganizerActiveTournaments(supabase, user.id)
    : [];

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader
        user={user}
        context={t('pair.title')}
        backHref="/tv"
        backLabel={t('liveScoreboard')}
      />

      <PageContainer className="gap-6">
        <PageHeading
          title={t('pair.title')}
          description={t('pair.subtitle', { code: code || '----' })}
        />

        <TVPairClient
          initialCode={code}
          organizerTournaments={organizerTournaments}
          isLoggedIn={!!user}
        />
      </PageContainer>
    </AppFrame>
  );
}
