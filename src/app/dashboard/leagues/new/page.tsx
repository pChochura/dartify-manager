import { createClient } from '@/lib/supabase/server';
import { requireApprovedOrganizer } from '@/infrastructure/supabase/auth-guard';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeader } from '@/components/AppLayout';
import { Shield } from '@/components/icons';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import { LeagueStudioForm } from '@/features/league-management/LeagueStudioForm';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Leagues');
  return {
    title: `${t('createLeagueTitle')} | Dartify`,
  };
}

export default async function NewLeaguePage() {
  const t = await getTranslations('Leagues');
  const tNav = await getTranslations('Nav');

  const supabase = createClient();
  const { user } = await requireApprovedOrganizer(supabase, '/dashboard/leagues/new');

  const clubRepo = createSupabaseClubRepository(supabase);
  const myClubs = await clubRepo.listByOwner(user.id);

  return (
    <AppFrame>
      <AppHeader
        backHref="/dashboard?tab=leagues"
        backLabel={tNav('dashboard')}
        showPlayerNav={false}
        isAuthenticated={true}
      />

      <PageContainer width="max-w-6xl" className="py-6 sm:py-8">
        <div className="flex flex-col gap-6">
          <PageHeader
            icon={<Shield />}
            title={t('createLeagueTitle')}
            description={t('createLeagueSubtitle')}
            divided
          />

          <LeagueStudioForm clubs={myClubs} />
        </div>
      </PageContainer>
    </AppFrame>
  );
}
