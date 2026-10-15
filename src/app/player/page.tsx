import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { loadPlayerDashboard } from '@/application/player/player-use-cases';
import { createPlayerDashboardRepository } from '@/infrastructure/supabase/player-dashboard-repository';
import { PlayerDashboardClient } from '@/features/player-dashboard/PlayerDashboardClient';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PlayerDashboard');
  return {
    title: `${t('title')} • Dartify`,
    description: 'Player tournament entries, match records, and career stats.',
  };
}

export default async function PlayerPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?role=player&next=/player');
  }

  const repo = createPlayerDashboardRepository(supabase);
  const result = await loadPlayerDashboard(repo, user.id);

  if (!result.ok) {
    // If profile couldn't load, redirect to login
    redirect('/auth/login?role=player&next=/player');
  }

  return <PlayerDashboardClient initialData={result.value} />;
}
