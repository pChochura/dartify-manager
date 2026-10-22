import { createClient } from '@/lib/supabase/server';
import { loadOrganizerDashboard } from '@/infrastructure/supabase/read-models/listing-views';
import { redirect } from 'next/navigation';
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
  ArrowRight,
  Info,
  Building2,
  Trash2,
  Calendar,
  Shield,
  Clock,
} from '@/components/icons';
import { VenueAndBoardsSection } from '@/features/venue-settings/VenueAndBoardsSection';
import { ArchivedTournamentsSection } from '@/features/tournament-archive/ArchivedTournamentsSection';
import { createSupabaseClubRepository } from '@/infrastructure/supabase/club-repositories';

export default async function DashboardPage() {
  const t = await getTranslations('Dashboard');
  const tNav = await getTranslations('Nav');
  const tTourn = await getTranslations('Tournament');
  const tClubs = await getTranslations('Clubs');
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

  const clubRepo = createSupabaseClubRepository(supabase);
  const [{ profile, tournaments, archivedTournaments }, myClubs] = await Promise.all([
    loadOrganizerDashboard(supabase, user.id),
    clubRepo.listByOwner(user.id),
  ]);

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
        image={profile?.venue_image_url || profile?.avatar_url}
        venueName={profile?.venue_name || profile?.full_name}
        venueAddress={profile?.address}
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
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {tournament.starts_at ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/30 font-mono">
                <Calendar className="size-3 shrink-0" />
                <span>{tTourn('scheduledShortBadge', { date: dateFormatter.format(new Date(tournament.starts_at)) })}</span>
              </span>
            ) : null}
            {tournament.is_private ? (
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
            )}
          </div>
        }
        metadata={
          <>
            <span className="inline-flex items-center gap-1.5">
              <Target className="size-3.5 text-muted-foreground" />
              {getModeLabel(tournament.game_mode)}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1.5">
              <LayoutGrid className="size-3.5 text-muted-foreground" />
              {tournament.boards_count} {t('boards')}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5 text-muted-foreground" />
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
                showPassword={true}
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

        {/* Top-Level Organizer Dashboard Tabs */}
        <Tabs defaultValue="tournaments" className="w-full flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-border/40 pb-4 min-w-0">
            <TabsList className="bg-transparent border-0 p-0 h-auto gap-1.5 sm:gap-2 max-w-full overflow-x-auto no-scrollbar justify-start">
              <TabsTrigger
                value="tournaments"
                className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-9 px-3.5 gap-2 text-muted-foreground transition-colors duration-150 border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/50"
              >
                <Trophy className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
                <span>{t('tabs.tournaments')}</span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors shrink-0">
                  {allTournaments.length}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="clubs"
                className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-9 px-3.5 gap-2 text-muted-foreground transition-colors duration-150 border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/50"
              >
                <Shield className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
                <span>{t('tabs.clubs')}</span>
                {myClubs.length > 0 && (
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors shrink-0">
                    {myClubs.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="venue"
                className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-9 px-3.5 gap-2 text-muted-foreground transition-colors duration-150 border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/50"
              >
                <Building2 className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
                <span>{t('tabs.venueAndBoards')}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="tournaments" className="mt-0 outline-none">
            {/* Tournaments List Section */}
            {allTournaments.length === 0 && archivedTournaments.length === 0 ? (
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
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
                  <div className="flex items-center gap-2 shrink-0">
                    <Trophy className="size-5 text-muted-foreground" />
                    <h2 className="text-lg font-bold">{t('yourTournaments')}</h2>
                  </div>
                  <TabsList className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center justify-start sm:justify-end bg-transparent border-0 p-1 -m-1 sm:p-0 sm:m-0 gap-1.5 sm:gap-2">
                    <TabsTrigger
                      value="active"
                      className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-9 px-3.5 gap-2 text-muted-foreground transition-colors duration-150 border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/50"
                    >
                      <Sparkles className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
                      <span>{t('activeAndUpcoming')}</span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors shrink-0">
                        {activeTournaments.length}
                      </span>
                    </TabsTrigger>
                    <TabsTrigger
                      value="history"
                      className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-9 px-3.5 gap-2 text-muted-foreground transition-colors duration-150 border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/50"
                    >
                      <History className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors shrink-0" />
                      <span>{t('history')}</span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors shrink-0">
                        {historicalTournaments.length}
                      </span>
                    </TabsTrigger>
                    <TabsTrigger
                      value="trash"
                      className="shrink-0 whitespace-nowrap group rounded-xl text-xs font-semibold h-9 px-3.5 gap-2 text-muted-foreground transition-colors duration-150 border border-transparent hover:text-foreground hover:bg-muted/30 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border-border/50"
                    >
                      <Trash2 className="size-3.5 text-muted-foreground group-data-[state=active]:text-destructive transition-colors shrink-0" />
                      <span>{t('trash.tabTitle') || 'Kosz'}</span>
                      {archivedTournaments.length > 0 && (
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-destructive/15 text-destructive font-semibold transition-colors shrink-0">
                          {archivedTournaments.length}
                        </span>
                      )}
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

                <TabsContent value="trash" className="mt-0 outline-none">
                  <ArchivedTournamentsSection
                    archivedTournaments={archivedTournaments}
                  />
                </TabsContent>
              </Tabs>
            )}
          </TabsContent>

          <TabsContent value="clubs" className="mt-0 outline-none">
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="size-5 text-muted-foreground" />
                  <h2 className="text-lg font-bold">{tClubs('myClubs')}</h2>
                </div>
                <Button asChild className="h-9 rounded-xl font-bold gap-1.5 shadow-xs">
                  <Link href="/dashboard/clubs/new">
                    <Plus className="size-4" />
                    <span>{tClubs('createClub')}</span>
                  </Link>
                </Button>
              </div>

              {myClubs.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-dashed border-border/60 bg-muted/10 gap-3">
                  <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 flex items-center justify-center">
                    <Shield className="size-6 text-muted-foreground" />
                  </div>
                  <div className="flex flex-col gap-1 max-w-sm">
                    <h3 className="font-bold text-base text-foreground">{tClubs('emptySearchTitle')}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{tClubs('emptySearchDesc')}</p>
                  </div>
                  <Button asChild className="mt-2 h-9 rounded-xl font-bold gap-1.5">
                    <Link href="/dashboard/clubs/new">
                      <Plus className="size-4" />
                      <span>{tClubs('createClub')}</span>
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myClubs.map(({ club, memberCount, pendingCount }) => {
                    const initial = club.name.charAt(0).toUpperCase();

                    return (
                      <div
                        key={club.id}
                        className="flex flex-col justify-between p-5 rounded-2xl bg-card border border-border/40 hover:border-border/70 transition-all hover:shadow-xs group"
                      >
                        <div className="flex flex-col gap-3.5">
                          <div className="flex items-start gap-3">
                            {club.logoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={club.logoUrl}
                                alt={club.name}
                                className="size-12 rounded-xl object-cover bg-muted/20 border border-border/40 shrink-0"
                              />
                            ) : (
                              <div className="size-12 rounded-xl bg-muted/30 border border-border/40 flex items-center justify-center font-bold text-lg text-foreground shrink-0 group-hover:border-primary/40 transition-colors">
                                {initial}
                              </div>
                            )}

                            <div className="flex flex-col min-w-0">
                              <Link
                                href={`/dashboard/clubs/${club.id}`}
                                className="font-bold text-base text-foreground group-hover:text-primary transition-colors truncate"
                              >
                                {club.name}
                              </Link>
                              {club.city && (
                                <span className="text-xs text-muted-foreground truncate">{club.city}</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 pt-2">
                            <div className="flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
                              <Users className="size-3.5 text-muted-foreground" />
                              <span>{tClubs('membersCount', { count: memberCount })}</span>
                            </div>

                            {Number(pendingCount) > 0 && (
                              <div className="flex items-center gap-1.5 text-xs font-mono text-amber-700 dark:text-amber-300 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                                <Clock className="size-3" />
                                <span>{tClubs('pendingCount', { count: pendingCount ?? 0 })}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 mt-4 border-t border-border/40">
                          <Link
                            href={`/clubs/${club.slug}`}
                            target="_blank"
                            className="text-xs text-muted-foreground hover:text-foreground"
                          >
                            {tClubs('viewClub')}
                          </Link>

                          <Button asChild size="sm" variant="ghost" className="h-8 rounded-xl text-xs font-semibold gap-1 text-primary">
                            <Link href={`/dashboard/clubs/${club.id}`}>
                              <span>{tClubs('manageClub')}</span>
                              <ArrowRight className="size-3.5" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="venue" className="mt-0 outline-none">
            <VenueAndBoardsSection
              initialVenueName={profile?.venue_name}
              initialFullName={profile?.full_name}
              initialPhone={profile?.phone}
              initialAddress={profile?.address}
              initialVenueImageUrl={profile?.venue_image_url}
              initialWebsite={profile?.website}
              initialBoardsCount={defaultBoardsCount}
              email={user.email}
              organizerId={user.id}
            />
          </TabsContent>
        </Tabs>
      </PageContainer>
    </AppFrame>
  );
}
