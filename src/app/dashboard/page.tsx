import { createClient } from '@/lib/supabase/server';
import { loadOrganizerDashboard } from '@/infrastructure/supabase/read-models/listing-views';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/auth/actions';
import { getLocale, getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { AppFrame, AppHeader, PageContainer, PageHeading } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { TournamentCard } from '@/components/TournamentCard';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TooltipGuide } from '@/components/ui/tooltip';
import { CloneTournamentDialog } from '@/features/tournament-clone/CloneTournamentDialog';
import { TournamentDetailsOverlay } from '@/features/tournament-details/TournamentDetailsOverlay';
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
  Target,
  LayoutGrid,
  Radio,
  ArrowRight,
  Info,
  Building2,
} from 'lucide-react';
import { VenueAndBoardsSection } from '@/features/venue-settings/VenueAndBoardsSection';

export default async function DashboardPage() {
  const t = await getTranslations('Dashboard');
  const tNav = await getTranslations('Nav');
  const tTourn = await getTranslations('Tournament');
  const locale = await getLocale();
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth/login?role=organizer&next=/dashboard');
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

  const defaultBoardsCount =
    (user.user_metadata?.default_boards_count as number) ||
    allTournaments[0]?.boards_count ||
    4;

  const renderTournamentCard = (tournament: typeof allTournaments[number]) => {
    const createdFormatted = tournament.created_at
      ? dateFormatter.format(new Date(tournament.created_at))
      : null;

    return (
      <TournamentCard
        key={tournament.id}
        title={
          <Link
            href={`/dashboard/tournaments/${tournament.id}`}
            className="group/title inline-flex items-baseline gap-1.5 hover:text-primary transition-colors"
          >
            <span className="font-bold text-base tracking-tight text-foreground group-hover/title:text-primary transition-colors">
              {tournament.name}
            </span>
          </Link>
        }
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
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-600/30 dark:border-amber-500/20">
              <Lock className="size-3 shrink-0" />
              <span>{tTourn('visibilityPrivate')}</span>
              {tournament.password ? <span className="font-mono text-[10px] opacity-75">***</span> : null}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-600/30 dark:border-emerald-500/20">
              <Globe className="size-3 shrink-0" />
              <span>{tTourn('visibilityPublic')}</span>
            </span>
          )
        }
        metadata={
          <>
            <span className="inline-flex items-center gap-1.5">
              <Target className="size-3.5 text-primary" />
              {getModeLabel(tournament.game_mode)}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1.5">
              <LayoutGrid className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              {tournament.boards_count} {t('boards')}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5 text-sky-600 dark:text-sky-400" />
              {t('max')} {tournament.max_players}
            </span>
          </>
        }
        actions={
          <>
            {/* Secondary actions on the LEFT */}
            <div className="flex items-center gap-1.5">
              <TournamentDetailsOverlay
                tournament={tournament}
                createdFormatted={createdFormatted}
                trigger={
                  <TooltipGuide content={t('viewDetails')}>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]"
                      aria-label={t('viewDetails')}
                    >
                      <Info className="size-3.5" />
                    </Button>
                  </TooltipGuide>
                }
              />
              <CloneTournamentDialog
                tournamentId={tournament.id}
                tournamentName={tournament.name}
                trigger={
                  <TooltipGuide content={tTourn('cloneBtn')}>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]"
                      aria-label={tTourn('cloneBtn')}
                    >
                      <Copy className="size-3.5" />
                    </Button>
                  </TooltipGuide>
                }
              />
              <TooltipGuide content={tTourn('tvView')}>
                <Button asChild size="icon" variant="outline" className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]" aria-label={tTourn('tvView')}>
                  <Link href={`/tv/${tournament.id}`} target="_blank">
                    <Tv className="size-3.5" />
                  </Link>
                </Button>
              </TooltipGuide>
            </div>

            {/* Manage Bracket on the RIGHT */}
            <Button asChild size="sm" className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]">
              <Link href={`/dashboard/tournaments/${tournament.id}`}>
                <span>{t('manageBracket')}</span>
                <ArrowRight className="size-3.5 rtl:-scale-x-100" />
              </Link>
            </Button>
          </>
        }
      />
    );
  };

  return (
    <AppFrame>
      <AppHeader context={tNav('organizerConsole')} isAuthenticated={true}>
        <TooltipGuide content={tNav('dartifyTv')}>
          <Button asChild variant="outline" size="sm" className="h-9 rounded-xl border-border/60 px-3 text-xs gap-1.5">
            <Link href="/tv" target="_blank">
              <Tv className="size-4" />
              <span className="hidden sm:inline">{tNav('dartifyTv')}</span>
            </Link>
          </Button>
        </TooltipGuide>
        <form action={signOutAction} className="inline-flex">
          <TooltipGuide content={tNav('signOut')}>
            <Button type="submit" variant="ghost" size="sm" className="h-9 rounded-xl px-2.5 text-xs gap-1.5" aria-label={tNav('signOut')}>
              <LogOut className="size-4" />
              <span className="hidden sm:inline">{tNav('signOut')}</span>
            </Button>
          </TooltipGuide>
        </form>
      </AppHeader>

      {/* Main Content */}
      <PageContainer className="gap-8">
        <PageHeading
          eyebrow={profile?.club ? `${t('venueOverview')} • ${profile.full_name || user.email}` : (profile?.full_name || user.email)}
          title={profile?.club || `${t('welcome')}, ${profile?.full_name || user.email?.split('@')[0]}`}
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

        {/* Top-Level Organizer Console Tabs */}
        <Tabs defaultValue="tournaments" className="w-full flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-border/40 pb-4">
            <TabsList className="bg-transparent border-0 p-0 h-auto gap-1.5 sm:gap-2">
              <TabsTrigger
                value="tournaments"
                className="group rounded-xl text-xs font-medium h-9 px-3.5 gap-2 text-muted-foreground transition-all border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:shadow-xs data-[state=active]:border-border/50 enabled:active:scale-[0.97]"
              >
                <Trophy className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors" />
                <span>{t('tabs.tournaments')}</span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors">
                  {allTournaments.length}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="venue"
                className="group rounded-xl text-xs font-medium h-9 px-3.5 gap-2 text-muted-foreground transition-all border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:shadow-xs data-[state=active]:border-border/50 enabled:active:scale-[0.97]"
              >
                <Building2 className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors" />
                <span>{t('tabs.venueAndBoards')}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="tournaments" className="mt-0 flex flex-col gap-8 outline-none">
            {/* Quick KPI Metrics Strip - Unified Container with Responsive Dividers */}
            {allTournaments.length > 0 && (
              <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden">
                {/* In Progress */}
                <div className="flex flex-col items-center justify-center gap-1.5 p-4 sm:p-5 text-center border-r border-b lg:border-b-0 border-border/40 transition-colors hover:bg-card/20">
                  <div className="flex items-center gap-2">
                    <Radio className="size-5 sm:size-6 text-emerald-400 shrink-0 motion-safe:animate-pulse" />
                    <span className="font-mono tabular-nums text-2xl sm:text-3xl lg:text-4xl font-black text-foreground">
                      {allTournaments.filter(item => item.status === 'in_progress').length}
                    </span>
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {tTourn('status.in_progress')}
                  </span>
                </div>

                {/* Open */}
                <div className="flex flex-col items-center justify-center gap-1.5 p-4 sm:p-5 text-center border-b lg:border-b-0 lg:border-r border-border/40 transition-colors hover:bg-card/20">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-5 sm:size-6 text-primary shrink-0" />
                    <span className="font-mono tabular-nums text-2xl sm:text-3xl lg:text-4xl font-black text-foreground">
                      {allTournaments.filter(item => item.status === 'open').length}
                    </span>
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {tTourn('status.open')}
                  </span>
                </div>

                {/* Completed */}
                <div className="flex flex-col items-center justify-center gap-1.5 p-4 sm:p-5 text-center border-r border-border/40 transition-colors hover:bg-card/20">
                  <div className="flex items-center gap-2">
                    <Trophy className="size-5 sm:size-6 text-amber-400 shrink-0" />
                    <span className="font-mono tabular-nums text-2xl sm:text-3xl lg:text-4xl font-black text-foreground">
                      {allTournaments.filter(item => item.status === 'completed').length}
                    </span>
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {tTourn('status.completed')}
                  </span>
                </div>

                {/* Boards */}
                <div className="flex flex-col items-center justify-center gap-1.5 p-4 sm:p-5 text-center transition-colors hover:bg-card/20">
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="size-5 sm:size-6 text-primary shrink-0" />
                    <span className="font-mono tabular-nums text-2xl sm:text-3xl lg:text-4xl font-black text-foreground">
                      {allTournaments.reduce((acc, curr) => acc + (curr.boards_count || 0), 0)}
                    </span>
                  </div>
                  <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('boards')}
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
                  <TabsList className="bg-transparent border-0 p-0 h-auto gap-1.5 sm:gap-2">
                    <TabsTrigger
                      value="active"
                      className="group rounded-xl text-xs font-medium h-9 px-3.5 gap-2 text-muted-foreground transition-all border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:shadow-xs data-[state=active]:border-border/50 enabled:active:scale-[0.97]"
                    >
                      <Sparkles className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors" />
                      <span>{t('activeAndUpcoming')}</span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors">
                        {activeTournaments.length}
                      </span>
                    </TabsTrigger>
                    <TabsTrigger
                      value="history"
                      className="group rounded-xl text-xs font-medium h-9 px-3.5 gap-2 text-muted-foreground transition-all border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:shadow-xs data-[state=active]:border-border/50 enabled:active:scale-[0.97]"
                    >
                      <History className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors" />
                      <span>{t('history')}</span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors">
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
          </TabsContent>

          <TabsContent value="venue" className="mt-0 outline-none">
            <VenueAndBoardsSection
              initialClub={profile?.club}
              initialFullName={profile?.full_name}
              initialPhone={profile?.phone}
              initialBoardsCount={defaultBoardsCount}
              email={user.email}
            />
          </TabsContent>
        </Tabs>
      </PageContainer>
    </AppFrame>
  );
}
