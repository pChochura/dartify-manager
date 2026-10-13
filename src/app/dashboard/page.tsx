import { createClient } from '@/lib/supabase/server';
import { loadOrganizerDashboard } from '@/infrastructure/supabase/read-models/listing-views';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/auth/actions';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { TournamentCard } from '@/components/TournamentCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TooltipGuide } from '@/components/ui/tooltip';
import { CloneTournamentDialog } from '@/features/tournament-clone/CloneTournamentDialog';
import { 
  Trophy, 
  LogOut, 
  Plus, 
  Tv, 
  Users,
  Sparkles,
  History,
  Lock,
  Globe,
  Copy,
} from 'lucide-react';

export default async function DashboardPage() {
  const t = await getTranslations('Dashboard');
  const tNav = await getTranslations('Nav');
  const tTourn = await getTranslations('Tournament');

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login');
  }

  const { profile, tournaments } = await loadOrganizerDashboard(supabase, user.id);

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case '501': return tTourn('modes.501');
      case '301': return tTourn('modes.301');
      case '701': return tTourn('modes.701');
      case 'cricket': return tTourn('modes.cricket');
      default: return mode;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'open': return tTourn('status.open');
      case 'in_progress': return tTourn('status.in_progress');
      case 'completed': return tTourn('status.completed');
      default: return status;
    }
  };

  const allTournaments = tournaments ?? [];
  const activeTournaments = allTournaments.filter(
    (item) => item.status === 'open' || item.status === 'in_progress'
  );
  const historicalTournaments = allTournaments.filter(
    (item) => item.status === 'completed' || item.status === 'cancelled'
  );

  const renderTournamentCard = (tournament: typeof allTournaments[number]) => (
    <TournamentCard
      key={tournament.id}
      title={tournament.name}
      status={
        <StatusBadge
          tone={getTournamentStatusTone(tournament.status)}
          live={tournament.status === 'in_progress'}
        >
          {getStatusLabel(tournament.status)}
        </StatusBadge>
      }
      identifier={
        tournament.is_private ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
            <Lock className="size-3" />
            <span>{tTourn('visibilityPrivate')}</span>
            {tournament.password ? <span className="font-mono text-[10px] opacity-75">***</span> : null}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
            <Globe className="size-3" />
            <span>{tTourn('visibilityPublic')}</span>
          </span>
        )
      }
      metadata={
        <>
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-3.5" />
            {t('max')} {tournament.max_players}
          </span>
          <span>{getModeLabel(tournament.game_mode)}</span>
          <span>{tournament.boards_count} {t('boards')}</span>
        </>
      }
      actions={
        <>
          <Button asChild size="sm" className="rounded-xl font-semibold shadow-xs">
            <Link href={`/dashboard/tournaments/${tournament.id}`}>
              {t('manageBracket')}
            </Link>
          </Button>
          <div className="flex items-center gap-1.5">
            <CloneTournamentDialog
              tournamentId={tournament.id}
              tournamentName={tournament.name}
              trigger={
                <TooltipGuide content={tTourn('cloneBtn')}>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9 rounded-xl border-border/60 hover:bg-muted/30"
                    aria-label={tTourn('cloneBtn')}
                  >
                    <Copy className="size-4 text-muted-foreground" />
                  </Button>
                </TooltipGuide>
              }
            />
            <TooltipGuide content={tTourn('tvView')}>
              <Button asChild size="icon" variant="outline" className="size-9 rounded-xl border-border/60 hover:bg-muted/30" aria-label={tTourn('tvView')}>
                <Link href={`/tv/${tournament.id}`} target="_blank">
                  <Tv className="size-4 text-muted-foreground" />
                </Link>
              </Button>
            </TooltipGuide>
          </div>
        </>
      }
    />
  );

  return (
    <AppFrame>
      <AppHeader context={tNav('organizerConsole')}>
        <LanguageSwitcher />
        <TooltipGuide content={tNav('dartifyTv')}>
          <Button asChild variant="outline" size="sm" className="rounded-xl border-border/60">
            <Link href="/tv" target="_blank">
              <Tv className="size-4" />
              <span className="hidden sm:inline">{tNav('dartifyTv')}</span>
            </Link>
          </Button>
        </TooltipGuide>
        <form action={signOutAction}>
          <TooltipGuide content={tNav('signOut')}>
            <Button type="submit" variant="ghost" size="sm" className="rounded-xl" aria-label={tNav('signOut')}>
              <LogOut className="size-4" />
              <span className="hidden sm:inline">{tNav('signOut')}</span>
            </Button>
          </TooltipGuide>
        </form>
      </AppHeader>

      {/* Main Content */}
      <PageContainer className="gap-8">
        <PageHeading
          eyebrow={profile?.full_name || user.email}
          title={`${t('welcome')}, ${profile?.full_name || user.email?.split('@')[0]}`}
          description={t('subtitle')}
          actions={
            <Button asChild className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.97]">
              <Link href="/dashboard/tournaments/new">
                <Plus className="size-4" />
                <span>{t('createTournament')}</span>
              </Link>
            </Button>
          }
        />

        {/* Quick KPI Metrics Strip */}
        {allTournaments.length > 0 && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="p-4 rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] flex flex-col gap-1.5 transition-colors hover:border-border/80">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">{tTourn('status.in_progress')}</span>
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground">
                {allTournaments.filter(item => item.status === 'in_progress').length}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] flex flex-col gap-1.5 transition-colors hover:border-border/80">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">{tTourn('status.open')}</span>
                <span className="size-2 rounded-full bg-sky-500" />
              </div>
              <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground">
                {allTournaments.filter(item => item.status === 'open').length}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] flex flex-col gap-1.5 transition-colors hover:border-border/80">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">{tTourn('status.completed')}</span>
                <span className="size-2 rounded-full bg-muted-foreground/40" />
              </div>
              <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground">
                {allTournaments.filter(item => item.status === 'completed').length}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] flex flex-col gap-1.5 transition-colors hover:border-border/80">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">{t('boards')}</span>
                <span className="size-2 rounded-full bg-amber-500/80" />
              </div>
              <span className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-foreground">
                {allTournaments.reduce((acc, curr) => acc + (curr.boards_count || 0), 0)}
              </span>
            </div>
          </div>
        )}

        {/* Tournaments List Section */}
        {allTournaments.length === 0 ? (
          <EmptyState
            icon={<Trophy className="size-6" />}
            title={t('noTournamentsTitle')}
            description={t('noTournamentsDesc')}
            action={
              <Button asChild className="rounded-xl font-bold shadow-xs">
                <Link href="/dashboard/tournaments/new">
                  <Plus className="size-4" />
                  <span>{t('createFirst')}</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <Tabs defaultValue="active" className="w-full flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <h2 className="text-lg font-bold">{t('yourTournaments')}</h2>
              </div>
              <TabsList className="bg-muted/30 border border-border/50 p-1 rounded-2xl h-auto">
                <TabsTrigger value="active" className="rounded-xl text-xs font-semibold px-3.5 py-1.5 gap-2 data-[state=active]:bg-card/80 data-[state=active]:shadow-xs">
                  <Sparkles className="size-3.5" />
                  <span>{t('activeAndUpcoming')}</span>
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-full bg-background/60 text-muted-foreground">
                    {activeTournaments.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="history" className="rounded-xl text-xs font-semibold px-3.5 py-1.5 gap-2 data-[state=active]:bg-card/80 data-[state=active]:shadow-xs">
                  <History className="size-3.5" />
                  <span>{t('history')}</span>
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-full bg-background/60 text-muted-foreground">
                    {historicalTournaments.length}
                  </span>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="active" className="mt-0 outline-none">
              {activeTournaments.length === 0 ? (
                <EmptyState
                  icon={<Trophy className="size-6" />}
                  title={t('noActiveTournamentsTitle')}
                  description={t('noActiveTournamentsDesc')}
                  action={
                    <Button asChild>
                      <Link href="/dashboard/tournaments/new">
                        <Plus className="size-4" />
                        <span>{t('createTournament')}</span>
                      </Link>
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {activeTournaments.map(renderTournamentCard)}
                </div>
              )}
            </TabsContent>

            <TabsContent value="history" className="mt-0 outline-none">
              {historicalTournaments.length === 0 ? (
                <EmptyState
                  icon={<History className="size-6" />}
                  title={t('historyEmptyTitle')}
                  description={t('historyEmptyDesc')}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {historicalTournaments.map(renderTournamentCard)}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </PageContainer>
    </AppFrame>
  );
}
