import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { ClubPublicClient } from '@/features/club-public/ClubPublicClient';
import {
  createSupabaseClubRepository,
  createSupabaseClubMembershipRepository,
} from '@/infrastructure/supabase/club-repositories';
import type { ClubMemberView } from '@/domain/club/types';
import type { Metadata } from 'next';

interface ClubPageProps {
  params: {
    slug: string;
  };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: ClubPageProps): Promise<Metadata> {
  const supabase = createClient();
  const repo = createSupabaseClubRepository(supabase);
  const isUuid = UUID_REGEX.test(params.slug);
  const club = (await repo.getBySlug(params.slug)) || (isUuid ? await repo.getById(params.slug) : null);

  if (!club) {
    return { title: 'Club Not Found | Dartify' };
  }

  return {
    title: `${club.name} • Darts Club | Dartify`,
    description: club.description || `${club.name} official member roster and club details on Dartify.`,
  };
}

export default async function ClubPublicPage({ params }: ClubPageProps) {
  const t = await getTranslations('Clubs');
  const supabase = createClient();
  const clubRepo = createSupabaseClubRepository(supabase);
  const membershipRepo = createSupabaseClubMembershipRepository(supabase);

  const isUuid = UUID_REGEX.test(params.slug);
  const club = (await clubRepo.getBySlug(params.slug)) || (isUuid ? await clubRepo.getById(params.slug) : null);
  if (!club) {
    notFound();
  }

  const [{ data: { user } }, members] = await Promise.all([
    supabase.auth.getUser(),
    membershipRepo.getMembers(club.id, 'approved'),
  ]);

  let userActiveMembership = null;
  let pendingCurrentUserMember: ClubMemberView | null = null;
  if (user) {
    userActiveMembership = await membershipRepo.getActiveMembershipForUser(user.id);
    if (userActiveMembership?.clubId === club.id && userActiveMembership.status === 'pending') {
      pendingCurrentUserMember = await membershipRepo.getMemberForUser(club.id, user.id);
    }
  }

  const isOwner = Boolean(user && user.id === club.ownerId);

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader
        context={club.name}
        backHref="/clubs"
        backLabel={t('allClubs')}
      />

      <PageContainer>
        <ClubPublicClient
          club={club}
          members={members}
          currentUserId={user?.id}
          userActiveMembership={userActiveMembership}
          pendingCurrentUserMember={pendingCurrentUserMember}
          isOwner={isOwner}
        />
      </PageContainer>
    </AppFrame>
  );
}
