import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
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
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?role=organizer&next=/dashboard/clubs/new');
  }

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader
        context={tNav('organizerConsole')}
        backHref="/dashboard/clubs"
        backLabel={t('yourClubs')}
      />

      <PageContainer>
        <PageHeading
          eyebrow={t('yourClubs')}
          title={t('createClub')}
          description={t('subtitle')}
        />

        <ClubForm />
      </PageContainer>
    </AppFrame>
  );
}
