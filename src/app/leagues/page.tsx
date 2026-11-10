import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeader, AppFooter } from '@/components/AppLayout';
import { Shield } from '@/components/icons';
import { createSupabaseLeagueRepository } from '@/infrastructure/supabase/league-repositories';
import { LeaguesDirectoryClient } from './LeaguesDirectoryClient';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Leagues');
  return {
    title: `${t('title')} | Dartify`,
    description: t('subtitle'),
  };
}

export default async function LeaguesDirectoryPage() {
  const t = await getTranslations('Leagues');
  const supabase = createClient();
  const repo = createSupabaseLeagueRepository(supabase);
  const leagues = await repo.listPublicLeagues();

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={t('title')} />

      <PageContainer>
        <PageHeader
          icon={<Shield />}
          title={t('title')}
          description={t('subtitle')}
        />

        <LeaguesDirectoryClient initialLeagues={leagues} />
      </PageContainer>
      <AppFooter />
    </AppFrame>
  );
}
