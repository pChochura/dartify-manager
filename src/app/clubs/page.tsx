import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading, AppFooter } from '@/components/AppLayout';
import { ClubDirectoryClient } from '@/features/club-directory/ClubDirectoryClient';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Clubs');
  return {
    title: `${t('title')} | Dartify`,
    description: t('subtitle'),
  };
}

export default async function ClubsDirectoryPage() {
  const t = await getTranslations('Clubs');
  const supabase = createClient();
  const repo = createSupabaseClubRepository(supabase);

  const [allClubs, { data: { user } }] = await Promise.all([
    repo.listPublicClubs(),
    supabase.auth.getUser(),
  ]);

  let userClubs: typeof allClubs = [];
  if (user) {
    userClubs = await repo.listByOwner(user.id);
  }

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={t('title')} />

      <PageContainer>
        <PageHeading
          title={t('title')}
          description={t('subtitle')}
        />

        <ClubDirectoryClient
          initialClubs={allClubs}
          userClubs={userClubs}
          isAuthenticated={Boolean(user)}
        />
      </PageContainer>
      <AppFooter />
    </AppFrame>
  );
}
