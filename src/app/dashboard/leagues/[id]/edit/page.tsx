import { createClient } from '@/lib/supabase/server';
import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer, PageHeader } from '@/components/AppLayout';
import { Shield } from '@/components/icons';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import {
  createSupabaseLeagueRepository,
  createSupabaseLeagueSeasonRepository,
} from '@/infrastructure/supabase/league-repositories';
import { LeagueStudioForm } from '@/features/league-management/LeagueStudioForm';
import type { Metadata } from 'next';

interface Props {
  params: {
    id: string;
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations('Leagues');
  const supabase = createClient();
  const repo = createSupabaseLeagueRepository(supabase);
  const league = await repo.getById(params.id);

  return {
    title: `${t('editLeagueTitle')}: ${league?.name || ''} | Dartify`,
  };
}

export default async function EditLeaguePage({ params }: Props) {
  const t = await getTranslations('Leagues');
  const tNav = await getTranslations('Nav');

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/auth/login?role=organizer&next=/dashboard/leagues/${params.id}/edit`);
  }

  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const seasonRepo = createSupabaseLeagueSeasonRepository(supabase);
  const clubRepo = createSupabaseClubRepository(supabase);

  const [league, myClubs] = await Promise.all([
    leagueRepo.getById(params.id),
    clubRepo.listByOwner(user.id),
  ]);

  if (!league || league.organizerId !== user.id) {
    notFound();
  }

  const seasons = await seasonRepo.listByLeague(league.id);
  const activeSeason = seasons.find((s) => s.status === 'in_progress') || seasons[0] || null;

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
            title={`${t('editLeagueTitle')}: ${league.name}`}
            description={t('editLeagueSubtitle')}
            divided
          />

          <LeagueStudioForm
            initialLeague={league}
            initialSeason={activeSeason}
            clubs={myClubs}
            isEdit={true}
          />
        </div>
      </PageContainer>
    </AppFrame>
  );
}
