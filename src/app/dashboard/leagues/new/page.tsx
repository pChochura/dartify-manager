import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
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
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?role=organizer&next=/dashboard/leagues/new');
  }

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
          {/* Unboxed Standalone Page Header matching Tournament Creation */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border/40">
            <div className="flex items-center gap-3">
              <Shield className="size-6 text-muted-foreground shrink-0" />
              <div className="flex flex-col gap-0.5">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                  {t('createLeagueTitle')}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {t('createLeagueSubtitle')}
                </p>
              </div>
            </div>
          </div>

          <LeagueStudioForm clubs={myClubs} />
        </div>
      </PageContainer>
    </AppFrame>
  );
}
