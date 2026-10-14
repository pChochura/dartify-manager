import { createClient } from '@/lib/supabase/server';
import { listRecentTournaments } from '@/infrastructure/supabase/read-models/listing-views';
import { sortTournamentsForDisplay } from '@/domain/tournament/listing';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { TournamentCard } from '@/components/TournamentCard';
import { AppFrame, AppHeader, BrandLink, PageContainer, PageHeading } from '@/components/AppLayout';
import { EmptyState } from '@/components/EmptyState';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { TooltipGuide } from '@/components/ui/tooltip';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { TournamentDetailsOverlay } from '@/features/tournament-details/TournamentDetailsOverlay';
import { 
  Tv, 
  Target, 
  Users, 
  ArrowRight, 
  Trophy, 
  LayoutDashboard,
  Radio,
  Sparkles,
  LayoutGrid,
  History,
  Lock,
  Globe,
  Info,
  Plus
} from 'lucide-react';
import { TVHubSearchForm } from './TVHubSearchForm';

export default async function TVHubPage() {
  const t = await getTranslations('TV');
  const tTourn = await getTranslations('Tournament');
  const tDash = await getTranslations('Dashboard');

  const supabase = createClient();

  const tournaments = await listRecentTournaments(supabase);
  const sortedTournaments = sortTournamentsForDisplay(tournaments);

  const activeTournaments = sortedTournaments.filter(
    (item) => item.status === 'in_progress' || item.status === 'open'
  );
  const historicalTournaments = sortedTournaments.filter(
    (item) => item.status === 'completed'
  );

  const dateFormatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const getModeLabel = (mode: string) => {
    return tTourn(`modes.${mode}`) || mode.toUpperCase();
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'in_progress':
        return tTourn('status.in_progress');
      case 'completed':
        return tTourn('status.completed');
      case 'open':
      default:
        return tTourn('status.open');
    }
  };

  const renderTournamentCard = (tournament: typeof sortedTournaments[number]) => {
    const playerCount = (tournament.players as unknown as { count: number }[])?.[0]?.count ?? 0;
    const targetSlug = tournament.public_slug || tournament.id;
    const createdFormatted = tournament.created_at
      ? dateFormatter.format(new Date(tournament.created_at))
      : null;

    return (
      <TournamentCard
        key={tournament.id}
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
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
              <Lock className="size-3 shrink-0" />
              <span>{tTourn('visibilityPrivate')}</span>
              {tournament.password ? <span className="font-mono text-[10px] opacity-75">***</span> : null}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
              <Globe className="size-3 shrink-0" />
              <span>{tTourn('visibilityPublic')}</span>
            </span>
          )
        }
        slug={`/${targetSlug}`}
        title={
          <Link
            href={`/tv/${targetSlug}`}
            className="group/title inline-flex items-baseline gap-1.5 hover:text-primary transition-colors"
          >
            <span className="font-bold text-base tracking-tight text-foreground group-hover/title:text-primary transition-colors">
              {tournament.name}
            </span>
          </Link>
        }
        metadata={
          <>
            <span className="inline-flex items-center gap-1.5">
              <Target className="size-3.5 text-primary" />
              {getModeLabel(tournament.game_mode)}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1.5">
              <LayoutGrid className="size-3.5 text-emerald-400" />
              {tournament.boards_count} {tDash('boards')}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5 text-sky-400" />
              {playerCount} / {tDash('max')} {tournament.max_players}
            </span>
          </>
        }
        actions={
          <>
            {/* Secondary action on the LEFT */}
            <div className="flex items-center gap-1.5">
              <TournamentDetailsOverlay
                tournament={tournament}
                createdFormatted={createdFormatted}
                trigger={
                  <TooltipGuide content={tDash('viewDetails')}>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 rounded-xl border-border/40 hover:bg-muted/30 enabled:active:scale-[0.96]"
                      aria-label={tDash('viewDetails')}
                    >
                      <Info className="size-3.5 text-muted-foreground" />
                    </Button>
                  </TooltipGuide>
                }
              />
            </div>

            {/* Launch TV View on the RIGHT */}
            <Button asChild size="sm" className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]">
              <Link href={`/tv/${targetSlug}`}>
                <Tv className="size-3.5" />
                <span>{t('openBoard')}</span>
                <ArrowRight className="size-3.5 rtl:-scale-x-100" />
              </Link>
            </Button>
          </>
        }
      />
    );
  };

  return (
    <AppFrame className="overflow-x-hidden">
      <AppHeader
        brand={<BrandLink label="Dartify TV" icon={<Tv className="size-4" />} />}
        context={t('liveScoreboard')}
      >
        <LanguageSwitcher />
        <Button asChild variant="outline" size="sm" className="rounded-xl border-border/60">
          <Link href="/dashboard">
            <LayoutDashboard className="size-4" />
            <span className="hidden sm:inline">{t('backToDashboard')}</span>
          </Link>
        </Button>
      </AppHeader>

      {/* Main Content Area */}
      <PageContainer className="gap-8">
        {/* Hero banner */}
        <PageHeading
          title={t('hubTitle')}
          description={t('hubSubtitle')}
          actions={
            <TVHubSearchForm placeholder={t('enterSlugPlaceholder')} openText={t('openBoard')} />
          }
        />

        {/* Quick KPI Metrics Strip - Unified Container with Responsive Dividers */}
        {sortedTournaments.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden">
            {/* In Progress */}
            <div className="flex flex-col items-center justify-center gap-1.5 p-4 sm:p-5 text-center border-r border-b lg:border-b-0 border-border/40 transition-colors hover:bg-card/20">
              <div className="flex items-center gap-2">
                <Radio className="size-5 sm:size-6 text-emerald-400 shrink-0 motion-safe:animate-pulse" />
                <span className="font-mono tabular-nums text-2xl sm:text-3xl lg:text-4xl font-black text-foreground">
                  {sortedTournaments.filter((item) => item.status === 'in_progress').length}
                </span>
              </div>
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {tTourn('status.in_progress')}
              </span>
            </div>

            {/* Open */}
            <div className="flex flex-col items-center justify-center gap-1.5 p-4 sm:p-5 text-center border-b lg:border-b-0 lg:border-r border-border/40 transition-colors hover:bg-card/20">
              <div className="flex items-center gap-2">
                <Sparkles className="size-5 sm:size-6 text-sky-400 shrink-0" />
                <span className="font-mono tabular-nums text-2xl sm:text-3xl lg:text-4xl font-black text-foreground">
                  {sortedTournaments.filter((item) => item.status === 'open').length}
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
                  {sortedTournaments.filter((item) => item.status === 'completed').length}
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
                  {sortedTournaments.reduce((acc, curr) => acc + (curr.boards_count || 0), 0)}
                </span>
              </div>
              <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {tDash('boards')}
              </span>
            </div>
          </div>
        )}

        {/* Tournaments List Section */}
        {sortedTournaments.length === 0 ? (
          <EmptyState
            icon={<Tv className="size-6" />}
            title={t('noActiveTournaments')}
            description={t('noActiveTournamentsDesc')}
            action={
              <Button asChild className="rounded-xl font-bold shadow-xs">
                <Link href="/dashboard/tournaments/new">
                  <Plus className="size-4" />
                  <span>{tTourn('createNewTitle')}</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <Tabs defaultValue="active" className="w-full flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <h2 className="text-lg font-bold">{t('activeTournaments')}</h2>
              </div>
              <TabsList className="bg-muted/20 border border-border/40 p-1 rounded-xl h-auto gap-1">
                <TabsTrigger
                  value="active"
                  className="group rounded-lg text-xs font-medium px-3.5 py-1.5 gap-2 text-muted-foreground transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:shadow-xs border border-transparent data-[state=active]:border-border/50 hover:text-foreground enabled:active:scale-[0.97]"
                >
                  <Sparkles className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors" />
                  <span>{tDash('activeAndUpcoming')}</span>
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors">
                    {activeTournaments.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="history"
                  className="group rounded-lg text-xs font-medium px-3.5 py-1.5 gap-2 text-muted-foreground transition-all data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:shadow-xs border border-transparent data-[state=active]:border-border/50 hover:text-foreground enabled:active:scale-[0.97]"
                >
                  <History className="size-3.5 text-muted-foreground group-data-[state=active]:text-primary transition-colors" />
                  <span>{tDash('history')}</span>
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-md bg-muted/40 text-muted-foreground group-data-[state=active]:bg-primary/15 group-data-[state=active]:text-primary font-semibold transition-colors">
                    {historicalTournaments.length}
                  </span>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="active" className="mt-0 outline-none">
              {activeTournaments.length === 0 ? (
                <EmptyState
                  icon={<Tv className="size-6" />}
                  title={t('noActiveTournaments')}
                  description={t('noActiveTournamentsDesc')}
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
                  title={tDash('historyEmptyTitle')}
                  description={tDash('historyEmptyDesc')}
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
