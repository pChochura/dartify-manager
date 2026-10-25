import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { ClubManagementClient } from '@/features/club-management/ClubManagementClient';
import {
  createSupabaseClubRepository,
  createSupabaseClubMembershipRepository,
} from '@/infrastructure/supabase/club-repositories';
import type { Metadata } from 'next';

interface ManageClubPageProps {
  params: {
    id: string;
  };
}

export async function generateMetadata({ params }: ManageClubPageProps): Promise<Metadata> {
  const supabase = createClient();
  const repo = createSupabaseClubRepository(supabase);
  const club = await repo.getById(params.id);

  if (!club) {
    return { title: 'Club Not Found | Dartify' };
  }

  return {
    title: `Manage ${club.name} | Dartify`,
  };
}

export default async function ManageClubPage({ params }: ManageClubPageProps) {
  const t = await getTranslations('Clubs');
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/auth/login?role=organizer&next=/dashboard/clubs/${params.id}`);
  }

  const clubRepo = createSupabaseClubRepository(supabase);
  const membershipRepo = createSupabaseClubMembershipRepository(supabase);

  const club = await clubRepo.getById(params.id);
  if (!club) {
    notFound();
  }

  if (club.ownerId !== user.id) {
    redirect('/dashboard/clubs');
  }

  const [members, pendingRequests] = await Promise.all([
    membershipRepo.getMembers(club.id, 'approved'),
    membershipRepo.getMembers(club.id, 'pending'),
  ]);

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader
        context={club.name}
        backHref="/dashboard/clubs"
        backLabel={t('yourClubs')}
      />

      <PageContainer>
        <ClubManagementClient
          club={club}
          members={members}
          pendingRequests={pendingRequests}
        />
      </PageContainer>
    </AppFrame>
  );
}
