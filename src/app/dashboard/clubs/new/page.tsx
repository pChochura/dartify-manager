import { createClient } from '@/lib/supabase/server';
import { requireApprovedOrganizer } from '@/infrastructure/supabase/auth-guard';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeader } from '@/components/AppLayout';
import { Building2 } from '@/components/icons';
import { ClubForm } from '@/features/club-management/ClubForm';
import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Clubs');
  return {
    title: `${t('createClub')} | Dartify`,
  };
}

export default async function NewClubPage() {
  const t = await getTranslations('Clubs');
  const tNav = await getTranslations('Nav');
  const supabase = createClient();
  await requireApprovedOrganizer(supabase, '/dashboard/clubs/new');

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader
        context={tNav('organizerConsole')}
        backHref="/dashboard/clubs"
        backLabel={t('yourClubs')}
      />

      <PageContainer>
        <PageHeader
          icon={<Building2 />}
          title={t('createClub')}
          description={t('subtitle')}
          divided
        />

        <ClubForm />
      </PageContainer>
    </AppFrame>
  );
}
