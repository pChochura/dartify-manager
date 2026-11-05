import { createClient } from '@/lib/supabase/server';
import { listJoinableTournaments } from '@/infrastructure/supabase/read-models/listing-views';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading, AppFooter } from '@/components/AppLayout';
import { JoinHubClient } from './JoinHubClient';

export default async function JoinHubPage() {
  const t = await getTranslations('PlayerJoin');
  const supabase = createClient();
  const tournaments = await listJoinableTournaments(supabase);

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={t('pageTitle')} />

      <PageContainer>
        <PageHeading
          title={`${t('welcome')} ${t('pubTournament')}`}
          description={t('nicknameHelp')}
        />

        <JoinHubClient initialTournaments={tournaments} />
      </PageContainer>
      <AppFooter />
    </AppFrame>
  );
}
