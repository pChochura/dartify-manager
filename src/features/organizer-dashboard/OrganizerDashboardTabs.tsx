'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  Trophy,
  Shield,
  Building2,
  Sparkles,
  History,
  Trash2,
  Plus,
  Lock,
  Calendar,
  Users,
  Copy,
  Tv,
  ArrowRight,
  Info,
  Radio,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabsBadge, TabsCount } from '@/components/ui/tabs';
import { EmptyState } from '@/components/EmptyState';
import { TournamentCard } from '@/components/TournamentCard';
import { StatusBadge, getTournamentStatusTone } from '@/components/StatusBadge';
import { CloneTournamentDialog } from '@/features/tournament-clone/CloneTournamentDialog';
import { TournamentDetailsOverlay } from '@/features/tournament-details/TournamentDetailsOverlay';
import { OrganizerClubCard } from '@/features/club-management/OrganizerClubCard';
import { OrganizerLeaguesSection } from '@/features/league-management/OrganizerLeaguesSection';
import { VenueAndBoardsSection } from '@/features/venue-settings/VenueAndBoardsSection';
import { ArchivedTournamentsSection } from '@/features/tournament-archive/ArchivedTournamentsSection';
import {
  NakkaTournamentsSection,
  NakkaLeaguesSection,
} from '@/features/organizer-dashboard/NakkaDashboardSections';
import { isNakkaTournament } from '@/domain/integrations/nakka/live-sync';
import { useTabQueryState } from '@/hooks/useTabQueryState';
import { usePageRestorationSync } from '@/hooks/usePageRestorationSync';
import { cn } from '@/lib/utils';
import type { TournamentRow, ProfileRow } from '@/types/rows';
import type { ClubWithStats } from '@/domain/club/types';
import type { League, LeagueInfoRef } from '@/domain/league/types';

export type DashboardTournamentItem = TournamentRow & {
  players?: { count: number }[];
  league_info?: LeagueInfoRef | null;
};

export const VALID_DASHBOARD_TABS = [
  'tournaments',
  'leagues',
  'clubs',
  'venue',
  'active',
  'history',
  'trash',
] as const;

export type DashboardTab = (typeof VALID_DASHBOARD_TABS)[number];

interface OrganizerDashboardTabsProps {
  allTournaments: DashboardTournamentItem[];
  activeTournaments: DashboardTournamentItem[];
  historicalTournaments: DashboardTournamentItem[];
  archivedTournaments: DashboardTournamentItem[];
  myClubs: ClubWithStats[];
  myLeagues?: League[];
  archivedLeagues?: League[];
  profile: ProfileRow | null;
  user: {
    id: string;
    email?: string;
    user_metadata?: {
      full_name?: string;
      name?: string;
      nickname?: string;
      nakka_keyword?: string;
    };
  };
  defaultBoardsCount: number;
}

export function OrganizerDashboardTabs({
  allTournaments,
  archivedTournaments,
  myClubs,
  myLeagues = [],
  archivedLeagues = [],
  profile,
  user,
  defaultBoardsCount,
}: OrganizerDashboardTabsProps) {
  const t = useTranslations('Dashboard');
  const tTourn = useTranslations('Tournament');
  const tClubs = useTranslations('Clubs');
  const tJoin = useTranslations('PlayerJoin');
  const locale = useLocale();

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  const [currentTab, setCurrentTab] = useTabQueryState<DashboardTab>({
    param: 'tab',
    defaultValue: 'tournaments',
    validTabs: VALID_DASHBOARD_TABS,
  });

  usePageRestorationSync();

  const [tournamentsList, setTournamentsList] = useState<DashboardTournamentItem[]>(allTournaments);
  const [archivedList, setArchivedList] = useState<DashboardTournamentItem[]>(archivedTournaments);
  const [leaguesList, setLeaguesList] = useState<League[]>(myLeagues);
  const [archivedLeaguesList, setArchivedLeaguesList] = useState<League[]>(archivedLeagues);
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setTournamentsList(allTournaments);
  }, [allTournaments]);

  useEffect(() => {
    setArchivedList(archivedTournaments);
  }, [archivedTournaments]);

  useEffect(() => {
    setLeaguesList(myLeagues);
  }, [myLeagues]);

  useEffect(() => {
    setArchivedLeaguesList(archivedLeagues);
  }, [archivedLeagues]);

  const activeTournamentsList = useMemo(
    () => tournamentsList.filter((item) => item.status === 'open' || item.status === 'in_progress'),
    [tournamentsList]
  );

  const historicalTournamentsList = useMemo(
    () => tournamentsList.filter((item) => item.status === 'completed' || item.status === 'cancelled'),
    [tournamentsList]
  );

  const handleTournamentDeleted = (tournamentId: string) => {
    const tournament = tournamentsList.find((t) => t.id === tournamentId);
    if (!tournament) return;
    setExitingIds((prev) => new Set(prev).add(tournamentId));
    setTimeout(() => {
      setTournamentsList((prev) => prev.filter((t) => t.id !== tournamentId));
      setArchivedList((prev) => [{ ...tournament, deleted_at: new Date().toISOString() }, ...prev]);
      setExitingIds((prev) => {
        const next = new Set(prev);
        next.delete(tournamentId);
        return next;
      });
    }, 180);
  };

  const handleTournamentRestored = (restored: DashboardTournamentItem) => {
    setArchivedList((prev) => prev.filter((t) => t.id !== restored.id));
    setTournamentsList((prev) => [{ ...restored, deleted_at: null }, ...prev]);
  };

  const handleTournamentPermanentlyDeleted = (tournamentId: string) => {
    setArchivedList((prev) => prev.filter((t) => t.id !== tournamentId));
  };

  const handleLeagueDeleted = (leagueId: string) => {
    setLeaguesList((prev) => prev.filter((l) => l.id !== leagueId));
    const target = leaguesList.find((l) => l.id === leagueId);
    if (target) {
      setArchivedLeaguesList((prev) => [{ ...target, deletedAt: new Date().toISOString() }, ...prev]);
    }
  };

  const handleLeagueRestored = (restored: League) => {
    setArchivedLeaguesList((prev) => prev.filter((l) => l.id !== restored.id));
    setLeaguesList((prev) => [{ ...restored, deletedAt: null }, ...prev]);
  };

  const handleLeaguePermanentlyDeleted = (leagueId: string) => {
    setArchivedLeaguesList((prev) => prev.filter((l) => l.id !== leagueId));
  };

  const handleVisibilityChange = (tournamentId: string, isPrivate: boolean) => {
    setTournamentsList((prev) =>
      prev.map((t) => (t.id === tournamentId ? { ...t, is_private: isPrivate } : t))
    );
  };

  // Resolve top-level tab (Tier 1) and sub-view tab (Tier 2 under tournaments)
  const topTab =
    currentTab === 'leagues'
      ? 'leagues'
      : currentTab === 'clubs'
      ? 'clubs'
      : currentTab === 'venue'
      ? 'venue'
      : 'tournaments';

  const subTab =
    currentTab === 'history' ? 'history' : currentTab === 'trash' ? 'trash' : 'active';

  const handleTopTabChange = (val: string) => {
    if (val === 'tournaments') {
      setCurrentTab(subTab === 'active' ? 'tournaments' : subTab);
    } else {
      setCurrentTab(val as DashboardTab);
    }
  };

  const handleSubTabChange = (val: string) => {
    setCurrentTab(val as DashboardTab);
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'open':
        return tTourn('status.open');
      case 'in_progress':
        return tTourn('status.in_progress');
      case 'completed':
        return tTourn('status.completed');
      default:
        return status;
    }
  };

  const renderTournamentCard = (tournament: DashboardTournamentItem) => {
    const startsFormatted = tournament.starts_at
      ? dateFormatter.format(new Date(tournament.starts_at))
      : null;
    const createdFormatted = tournament.created_at
      ? dateFormatter.format(new Date(tournament.created_at))
      : '';
    const playerCount =
      (tournament.players as unknown as { count: number }[])?.[0]?.count ?? 0;

    const tournamentClub = tournament.club_id
      ? myClubs.find(({ club }) => club.id === tournament.club_id)?.club
      : undefined;

    return (
      <div
        key={tournament.id}
        className={cn(
          'transition-all duration-200 ease-out origin-center flex flex-col h-full',
          exitingIds.has(tournament.id) && 'opacity-0 scale-95 pointer-events-none -translate-y-1'
        )}
      >
        <TournamentCard
          className="h-full"
          href={`/dashboard/tournaments/${tournament.id}`}
          image={profile?.venue_image_url || profile?.avatar_url}
          venueName={profile?.venue_name || profile?.full_name}
          clubName={tournamentClub?.name}
          clubSlug={tournamentClub?.slug}
          venueAddress={profile?.address}
          title={tournament.name}
          status={
            (() => {
              const isLive = tournament.status === 'in_progress' && isNakkaTournament(tournament.registration_fields);
              if (isLive) {
                return (
                  <StatusBadge tone="brand">
                    <Radio className="size-3 shrink-0" />
                    {tTourn('status.nakkaLive')}
                  </StatusBadge>
                );
              }
              return (
                <StatusBadge
                  tone={getTournamentStatusTone(tournament.status)}
                >
                  {getStatusLabel(tournament.status)}
                </StatusBadge>
              );
            })()
          }
          identifier={
            tournament.is_draft || tournament.cloned_from_id ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-600/30 dark:border-amber-500/20 font-mono">
                <Copy className="size-3 shrink-0" />
                <span>{tournament.cloned_from_id ? tTourn('cloneDraftBadge') : tTourn('draftBadge')}</span>
              </span>
            ) : tournament.is_private ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-600/30 dark:border-amber-500/20 font-mono">
                <Lock className="size-3 shrink-0" />
                <span>{tTourn('visibilityPrivate')}</span>
                {tournament.password ? (
                  <span className="font-mono text-[10px] opacity-75">***</span>
                ) : null}
              </span>
            ) : null
          }
          metadata={
            <div className="flex flex-col gap-2 w-full">
              {startsFormatted ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                  <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                  <span>
                    {tournament.status === 'open'
                      ? tTourn('scheduledShortBadge', { date: startsFormatted })
                      : startsFormatted}
                  </span>
                </span>
              ) : null}
              {tournament.league_info ? (
                <div className="flex items-center gap-1.5 text-xs font-mono font-medium truncate">
                  <Link
                    href={`/leagues/${tournament.league_info.league_slug}`}
                    className="inline-flex items-center gap-1.5 text-primary hover:underline truncate"
                    data-prevent-card-click="true"
                  >
                    <Shield className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {tournament.league_info.league_name}
                      {tournament.round_number ? ` • ${tTourn('roundNumber', { round: tournament.round_number })}` : ''}
                    </span>
                  </Link>
                </div>
              ) : null}
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                <span>
                  {tJoin('livePlayersCount', {
                    count: playerCount,
                    max: tournament.team_format === 'doubles' ? tournament.max_players * 2 : tournament.max_players,
                  })}
                </span>
              </span>
            </div>
          }
          actions={
            <>
              {/* Secondary actions on the LEFT */}
              <div className="flex items-center gap-1.5">
                <TournamentDetailsOverlay
                  tournament={tournament}
                  createdFormatted={createdFormatted}
                  showPassword={true}
                  onDeleted={handleTournamentDeleted}
                  onVisibilityChange={handleVisibilityChange}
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
                  tournament={tournament}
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
                  <Button
                    asChild
                    size="icon"
                    variant="outline"
                    className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]"
                    aria-label={tTourn('tvView')}
                  >
                    <Link href={`/tv/${tournament.id}`} target="_blank">
                      <Tv className="size-3.5" />
                    </Link>
                  </Button>
                </TooltipGuide>
              </div>

              {/* Manage Bracket on the RIGHT */}
              <Button
                asChild
                size="sm"
                className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
              >
                <Link href={`/dashboard/tournaments/${tournament.id}`}>
                  <span>{t('manageBracket')}</span>
                  <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                </Link>
              </Button>
            </>
          }
        />
      </div>
    );
  };

  return (
    <Tabs
      value={topTab}
      onValueChange={handleTopTabChange}
      className="w-full min-w-0 max-w-full flex flex-col gap-6"
    >
      <TabsList variant="line">
        <TabsTrigger value="tournaments">
          <Trophy className="size-4" />
          <span>{t('tabs.tournaments')}</span>
          <TabsBadge>{tournamentsList.length}</TabsBadge>
        </TabsTrigger>
        <TabsTrigger value="leagues">
          <Shield className="size-4" />
          <span>{t('tabs.leagues')}</span>
          {leaguesList.length > 0 && <TabsBadge>{leaguesList.length}</TabsBadge>}
        </TabsTrigger>
        <TabsTrigger value="clubs">
          <Building2 className="size-4" />
          <span>{t('tabs.clubs')}</span>
          {myClubs.length > 0 && <TabsBadge>{myClubs.length}</TabsBadge>}
        </TabsTrigger>
        <TabsTrigger value="venue">
          <Building2 className="size-4" />
          <span>{t('tabs.venueAndBoards')}</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="tournaments" className="mt-0 outline-none flex flex-col gap-10 sm:gap-12">
        <Tabs
          value={subTab}
          onValueChange={handleSubTabChange}
          className="w-full min-w-0 max-w-full flex flex-col gap-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0 sm:h-9">
            <div className="flex items-center gap-2 shrink-0">
              <Trophy className="size-5 text-muted-foreground" />
              <h2 className="text-lg font-bold">{t('yourTournaments')}</h2>
              <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-xs font-mono font-semibold text-muted-foreground">
                {tournamentsList.length}
              </span>
            </div>
            {/* Tier 2 Filter Tabs */}
            <TabsList
              size="sm"
              className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center justify-start sm:justify-end"
            >
              <TabsTrigger value="active">
                <Sparkles className="size-3.5" />
                <span>{t('activeAndUpcoming')}</span>
                <TabsCount>{activeTournamentsList.length}</TabsCount>
              </TabsTrigger>
              <TabsTrigger value="history">
                <History className="size-3.5" />
                <span>{t('history')}</span>
                <TabsCount>{historicalTournamentsList.length}</TabsCount>
              </TabsTrigger>
              <TabsTrigger value="trash">
                <Trash2 className="size-3.5 group-data-[state=active]/tabs-trigger:text-destructive" />
                <span>{t('trash.tabTitle') || 'Kosz'}</span>
                {archivedList.length > 0 && (
                  <TabsCount className="text-destructive/80 group-data-[state=active]/tabs-trigger:text-destructive">
                    {archivedList.length}
                  </TabsCount>
                )}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="active" className="mt-0 outline-none">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activeTournamentsList.map(renderTournamentCard)}

              {/* Ghost Card to create a new tournament */}
              <Link
                href="/dashboard/tournaments/new"
                className="flex min-h-[200px] flex-col items-center justify-center gap-3.5 rounded-xl border-2 border-dashed border-border/60 bg-muted/10 hover:bg-muted/20 hover:border-primary/50 transition-all p-6 text-center group cursor-pointer"
              >
                <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 group-hover:border-primary/40 group-hover:bg-primary/10 flex items-center justify-center transition-colors">
                  <Plus className="size-6 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                    {t('createTournament')}
                  </span>
                  <span className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                    {t('noTournamentsDesc')}
                  </span>
                </div>
              </Link>
            </div>
          </TabsContent>

          <TabsContent value="history" className="mt-0 outline-none">
            {historicalTournamentsList.length === 0 ? (
              <EmptyState
                icon={<History className="size-6" />}
                title={t('historyEmptyTitle')}
                description={t('historyEmptyDesc')}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {historicalTournamentsList.map(renderTournamentCard)}
              </div>
            )}
          </TabsContent>

          <TabsContent value="trash" className="mt-0 outline-none">
            <ArchivedTournamentsSection
              archivedTournaments={archivedList}
              onRestored={handleTournamentRestored}
              onPermanentlyDeleted={handleTournamentPermanentlyDeleted}
            />
          </TabsContent>
        </Tabs>

        {/* Nakka (n01) Tournaments Collapsible Section */}
        <NakkaTournamentsSection
          keyword={user.user_metadata?.nakka_keyword as string}
          subTab={subTab}
          canImport={true}
        />
      </TabsContent>

      <TabsContent value="leagues" className="mt-0 outline-none flex flex-col gap-10 sm:gap-12">
        <OrganizerLeaguesSection
          leagues={leaguesList}
          archivedLeagues={archivedLeaguesList}
          onLeagueDeleted={handleLeagueDeleted}
          onLeagueRestored={handleLeagueRestored}
          onLeaguePermanentlyDeleted={handleLeaguePermanentlyDeleted}
        />

        {/* Nakka (n01) Leagues Collapsible Section */}
        <NakkaLeaguesSection
          keyword={user.user_metadata?.nakka_keyword as string}
          canImport={true}
        />
      </TabsContent>

      <TabsContent value="clubs" className="mt-0 outline-none">
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-4 min-w-0 sm:h-9">
            <div className="flex items-center gap-2 shrink-0">
              <Shield className="size-5 text-muted-foreground" />
              <h2 className="text-lg font-bold">{t('yourClubs')}</h2>
              <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-xs font-mono font-semibold text-muted-foreground">
                {myClubs.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {myClubs.map(({ club, memberCount, pendingCount }) => (
              <OrganizerClubCard
                key={club.id}
                club={club}
                memberCount={memberCount}
                pendingCount={Number(pendingCount)}
              />
            ))}

            {/* Ghost Card to register a new club */}
            <Link
              href="/dashboard/clubs/new"
              className="flex min-h-[200px] flex-col items-center justify-center gap-3.5 rounded-xl border-2 border-dashed border-border/60 bg-muted/10 hover:bg-muted/20 hover:border-primary/50 transition-all p-6 text-center group cursor-pointer"
            >
              <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 group-hover:border-primary/40 group-hover:bg-primary/10 flex items-center justify-center transition-colors">
                <Plus className="size-6 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                  {tClubs('createClub')}
                </span>
                <span className="text-xs text-muted-foreground max-w-xs leading-relaxed">
                  {tClubs('registerClubGhostDesc')}
                </span>
              </div>
            </Link>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="venue" className="mt-0 outline-none">
        <VenueAndBoardsSection
          initialVenueName={profile?.venue_name}
          initialFullName={
            profile?.full_name && profile.full_name.trim() !== (profile.venue_name || '').trim()
              ? profile.full_name
              : (user.user_metadata?.full_name || user.user_metadata?.name || '')
          }
          initialPhone={profile?.phone}
          initialAddress={profile?.address}
          initialVenueImageUrl={profile?.venue_image_url}
          initialWebsite={profile?.website}
          initialBoardsCount={defaultBoardsCount}
          initialNakkaKeyword={user.user_metadata?.nakka_keyword as string}
          email={user.email}
          organizerId={user.id}
        />
      </TabsContent>
    </Tabs>
  );
}
