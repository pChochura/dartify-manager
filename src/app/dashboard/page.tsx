import { createClient } from '@/lib/supabase/server';
import { requireApprovedOrganizer } from '@/infrastructure/supabase/auth-guard';
import { loadOrganizerDashboard } from '@/infrastructure/supabase/read-models/listing-views';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { TooltipGuide } from '@/components/ui/tooltip';
import { Plus, Tv } from '@/components/icons';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';
import { createSupabaseLeagueRepository } from '@/infrastructure/supabase/league-repositories';
import { OrganizerDashboardTabs } from '@/features/organizer-dashboard/OrganizerDashboardTabs';

export default async function DashboardPage() {
  const t = await getTranslations('Dashboard');
  const tNav = await getTranslations('Nav');

  const supabase = createClient();
  const { user, isAdmin } = await requireApprovedOrganizer(supabase, '/dashboard');

  const clubRepo = createSupabaseClubRepository(supabase);
  const leagueRepo = createSupabaseLeagueRepository(supabase);
  const [{ profile, tournaments, archivedTournaments }, myClubs, myLeagues] = await Promise.all([
    loadOrganizerDashboard(supabase, user.id),
    clubRepo.listByOwner(user.id),
    leagueRepo.listByOrganizer(user.id),
  ]);

  const allTournaments = tournaments ?? [];
  const activeTournaments = allTournaments.filter(
    (item) => item.status === 'open' || item.status === 'in_progress'
  );
  const historicalTournaments = allTournaments.filter(
    (item) => item.status === 'completed' || item.status === 'cancelled'
  );

  const defaultBoardsCount =
    (user.user_metadata?.default_boards_count as number) ||
    allTournaments[0]?.boards_count ||
    4;

  return (
    <AppFrame>
      <AppHeader context={tNav('organizerConsole')} isAuthenticated={true} isOrganizer={true} isAdmin={isAdmin}>
        <TooltipGuide content={tNav('dartifyTv')}>
          <Button asChild variant="outline" size="sm" className="h-9 rounded-xl border-border/60 px-3 text-xs gap-1.5">
            <Link href="/tv" target="_blank">
              <Tv className="size-4" />
              <span className="hidden sm:inline">{tNav('dartifyTv')}</span>
            </Link>
          </Button>
        </TooltipGuide>
      </AppHeader>

      {/* Main Content */}
      <PageContainer className="gap-8">
        <PageHeading
          eyebrow={profile?.venue_name ? `${t('venueOverview')} • ${profile.full_name || user.email}` : (profile?.full_name || user.email)}
          title={profile?.venue_name || `${t('welcome')}, ${profile?.full_name || user.email?.split('@')[0]}`}
          description={t('subtitle')}
          actions={
            <Button asChild className="h-9 rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.97]">
              <Link href="/dashboard/tournaments/new">
                <Plus className="size-4" />
                <span>{t('createTournament')}</span>
              </Link>
            </Button>
          }
        />

        {/* Top-Level Organizer Dashboard Tabs with URL ?tab=? sync */}
        <OrganizerDashboardTabs
          allTournaments={allTournaments}
          activeTournaments={activeTournaments}
          historicalTournaments={historicalTournaments}
          archivedTournaments={archivedTournaments}
          myClubs={myClubs}
          myLeagues={myLeagues}
          profile={profile}
          user={{ id: user.id, email: user.email || undefined, user_metadata: user.user_metadata }}
          defaultBoardsCount={defaultBoardsCount}
        />
      </PageContainer>
    </AppFrame>
  );
}
