import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { ClubForm } from '@/features/club-management/ClubForm';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import type { Metadata } from 'next';

interface EditClubPageProps {
  params: {
    id: string;
  };
}

export async function generateMetadata({ params }: EditClubPageProps): Promise<Metadata> {
  const supabase = createClient();
  const repo = createSupabaseClubRepository(supabase);
  const club = await repo.getById(params.id);

  if (!club) {
    return { title: 'Club Not Found | Dartify' };
  }

  return {
    title: `Edit ${club.name} | Dartify`,
  };
}

export default async function EditClubPage({ params }: EditClubPageProps) {
  const t = await getTranslations('Clubs');
  const tNav = await getTranslations('Nav');
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/auth/login?role=organizer&next=/dashboard/clubs/${params.id}/edit`);
  }

  const repo = createSupabaseClubRepository(supabase);
  const club = await repo.getById(params.id);

  if (!club) {
    notFound();
  }

  if (club.ownerId !== user.id) {
    redirect('/dashboard/clubs');
  }

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader context={tNav('organizerConsole')} />

      <PageContainer>
        <div className="max-w-2xl w-full mx-auto flex flex-col gap-8">
          <PageHeading
            eyebrow={club.name}
            title={t('editClub')}
            description={t('subtitle')}
          />

          <ClubForm initialData={club} />
        </div>
      </PageContainer>
    </AppFrame>
  );
}
