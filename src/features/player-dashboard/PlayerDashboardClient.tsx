'use client';

import { useTransition, useMemo } from 'react';
import { Trophy, Shield, History, BarChart3, Settings } from '@/components/icons';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { Tabs, TabsList, TabsTrigger, TabsBadge } from '@/components/ui/tabs';
import { useTabQueryState } from '@/hooks/useTabQueryState';
import { cn } from '@/lib/utils';
import { PlayerHeroCard } from './PlayerHeroCard';
import { PlayerTournamentsTab } from './PlayerTournamentsTab';
import { PlayerLeaguesTab } from './PlayerLeaguesTab';
import { PlayerMatchesTab } from './PlayerMatchesTab';
import { PlayerStatsTab } from './PlayerStatsTab';
import { PlayerProfileTab } from './PlayerProfileTab';
import { ClaimGuestBanner } from './ClaimGuestBanner';
import type { PlayerDashboardData } from '@/application/player/ports';
import { useTranslations } from 'next-intl';

interface Props {
  initialData: PlayerDashboardData;
  isOwner?: boolean;
}

type TabKey = 'tournaments' | 'leagues' | 'matches' | 'stats' | 'settings';

export function PlayerDashboardClient({ initialData, isOwner = true }: Props) {
  const t = useTranslations('PlayerDashboard');
  const validTabs = useMemo(
    () =>
      isOwner
        ? (['tournaments', 'leagues', 'matches', 'stats', 'settings'] as const)
        : (['tournaments', 'leagues', 'matches', 'stats'] as const),
    [isOwner]
  );
  const [activeTab, setActiveTab] = useTabQueryState<TabKey>({
    defaultValue: 'tournaments',
    validTabs,
  });
  const [isPending, startTransition] = useTransition();

  const handleSelectTab = (tab: TabKey) => {
    if (tab === activeTab) return;
    startTransition(() => {
      setActiveTab(tab);
    });
  };

  const { profile, tournaments, matches, careerStats } = initialData;
  const leagues = initialData.leagues || [];
  const activeLeague = leagues.find((l) => l.seasonStatus === 'in_progress') || leagues[0] || null;
  const existingTournamentSlugs = tournaments.map((t) => t.tournamentSlug);

  return (
    <AppFrame>
      <AppHeader
        context={profile.fullName || profile.nickname || t('title')}
        isAuthenticated={isOwner}
        backHref={!isOwner ? '/player' : undefined}
        backLabel={!isOwner ? t('backToMyDashboard') : undefined}
        isOrganizer={profile.role === 'admin' || (profile.role === 'organizer' && profile.organizerStatus === 'approved')}
        isAdmin={profile.role === 'admin'}
      />

      <PageContainer className="gap-6 py-6 sm:py-8">
        {/* Guest Claim Banner (only for owner if localStorage has unclaimed entries) */}
        {isOwner && <ClaimGuestBanner existingTournamentSlugs={existingTournamentSlugs} />}

        {/* Standalone Hero Section */}
        <PlayerHeroCard
          profile={profile}
          careerStats={careerStats}
          activeLeague={activeLeague}
          isOwner={isOwner}
        />

        {/* Tier 1 Underline Navigation Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(val) => handleSelectTab(val as TabKey)}
          className="w-full"
        >
          <TabsList variant="line">
            <TabsTrigger value="tournaments">
              <Trophy className="size-4" />
              <span>{isOwner ? t('tabs.tournaments') : t('tabs.publicTournaments')}</span>
              <TabsBadge>{tournaments.length}</TabsBadge>
            </TabsTrigger>

            <TabsTrigger value="leagues">
              <Shield className="size-4" />
              <span>{t('tabs.leagues')}</span>
              <TabsBadge>{leagues.length}</TabsBadge>
            </TabsTrigger>

            <TabsTrigger value="matches">
              <History className="size-4" />
              <span>{t('tabs.matches')}</span>
              <TabsBadge>{matches.length}</TabsBadge>
            </TabsTrigger>

            <TabsTrigger value="stats">
              <BarChart3 className="size-4" />
              <span>{t('tabs.stats')}</span>
            </TabsTrigger>

            {isOwner && (
              <TabsTrigger value="settings">
                <Settings className="size-4" />
                <span>{t('tabs.settings')}</span>
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        {/* Tab Content Panes with transition feedback */}
        <div className="relative">
          {isPending && (
            <div className="absolute -top-px left-0 right-0 h-0.5 bg-primary/20 overflow-hidden z-10">
              <div className="h-full bg-primary animate-pulse w-full" />
            </div>
          )}

          <div
            key={activeTab}
            className={cn(
              "pt-2 motion-safe:animate-in motion-safe:fade-in-50 motion-safe:duration-200 transition-opacity",
              isPending && "opacity-70"
            )}
          >
            {activeTab === 'tournaments' && (
              <PlayerTournamentsTab tournaments={tournaments} isOwner={isOwner} />
            )}
            {activeTab === 'leagues' && (
              <PlayerLeaguesTab leagues={leagues} isOwner={isOwner} />
            )}
            {activeTab === 'matches' && (
              <PlayerMatchesTab matches={matches} isOwner={isOwner} />
            )}
            {activeTab === 'stats' && (
              <PlayerStatsTab stats={careerStats} />
            )}
            {isOwner && activeTab === 'settings' && (
              <PlayerProfileTab profile={profile} />
            )}
          </div>
        </div>
      </PageContainer>
    </AppFrame>
  );
}
