import { createClient } from '@/lib/supabase/server';
import { notFound, redirect, RedirectType } from 'next/navigation';
import { loadPublicPlayerProfile } from '@/application/player/player-use-cases';
import { createPlayerDashboardRepository } from '@/infrastructure/supabase/player-dashboard-repository';
import { resolvePlayerUserId } from '@/infrastructure/supabase/read-models/listing-views';
import { PlayerDashboardClient } from '@/features/player-dashboard/PlayerDashboardClient';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

interface PlayerPublicPageProps {
  params: {
    id: string;
  };
}

export async function generateMetadata({ params }: PlayerPublicPageProps): Promise<Metadata> {
  const supabase = createClient();
  const repo = createPlayerDashboardRepository(supabase);
  const profile = await repo.getPlayerProfile(params.id);

  const t = await getTranslations('PlayerDashboard');
  const name = profile?.fullName || profile?.nickname || t('defaultPlayerName');

  return {
    title: `${name} • ${t('publicProfile')} | Dartify`,
    description: `${name}'s official player profile, tournament placements, and career darts statistics.`,
  };
}

export default async function PlayerPublicPage({ params }: PlayerPublicPageProps) {
  const targetId = params.id;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If targetId is a player row ID linked to a registered user, redirect to canonical profile
  const resolvedUserId = await resolvePlayerUserId(supabase, targetId);
  if (resolvedUserId && resolvedUserId !== targetId) {
    redirect(`/player/${resolvedUserId}`, RedirectType.replace);
  }

  const repo = createPlayerDashboardRepository(supabase);
  const result = await loadPublicPlayerProfile(repo, targetId, user?.id);

  if (!result.ok) {
    notFound();
  }

  return (
    <PlayerDashboardClient
      initialData={result.value.data}
      isOwner={result.value.isOwner}
    />
  );
}
