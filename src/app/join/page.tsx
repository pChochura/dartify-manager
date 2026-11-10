import { createClient } from '@/lib/supabase/server';
import { listJoinableTournaments } from '@/infrastructure/supabase/read-models/listing-views';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeader, AppFooter } from '@/components/AppLayout';
import { Trophy } from '@/components/icons';
import { JoinHubClient } from './JoinHubClient';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PlayerJoin');
  return {
    title: `${t('pageTitle')} | Dartify`,
    description: t('pageSubtitle'),
  };
}

export default async function JoinHubPage() {
  const t = await getTranslations('PlayerJoin');
  const supabase = createClient();
  const tournaments = await listJoinableTournaments(supabase);

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={t('pageTitle')} />

      <PageContainer>
        <PageHeader
          icon={<Trophy />}
          title={t('pageTitle')}
          description={t('pageSubtitle')}
        />

        <JoinHubClient initialTournaments={tournaments} />
      </PageContainer>
      <AppFooter />
    </AppFrame>
  );
}
