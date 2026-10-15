'use client';

import { useState, useTransition } from 'react';
import { Trophy, History, BarChart3, Settings } from '@/components/icons';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { cn } from '@/lib/utils';
import { PlayerHeroCard } from './PlayerHeroCard';
import { PlayerTournamentsTab } from './PlayerTournamentsTab';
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

type TabKey = 'tournaments' | 'matches' | 'stats' | 'settings';

export function PlayerDashboardClient({ initialData, isOwner = true }: Props) {
  const t = useTranslations('PlayerDashboard');
  const [activeTab, setActiveTab] = useState<TabKey>('tournaments');
  const [isPending, startTransition] = useTransition();

  const handleSelectTab = (tab: TabKey) => {
    if (tab === activeTab) return;
    startTransition(() => {
      setActiveTab(tab);
    });
  };

  const { profile, tournaments, matches, careerStats } = initialData;
  const existingTournamentSlugs = tournaments.map((t) => t.tournamentSlug);

  return (
    <AppFrame>
      <AppHeader
        context={profile.nickname || profile.fullName || t('title')}
        isAuthenticated={isOwner}
        backHref={!isOwner ? '/player' : undefined}
        backLabel={!isOwner ? t('backToMyDashboard') : undefined}
      />

      <PageContainer width="max-w-5xl" className="gap-6 py-6 sm:py-8">
        {/* Guest Claim Banner (only for owner if localStorage has unclaimed entries) */}
        {isOwner && <ClaimGuestBanner existingTournamentSlugs={existingTournamentSlugs} />}

        {/* Standalone Hero Section */}
        <PlayerHeroCard
          profile={profile}
          careerStats={careerStats}
          isOwner={isOwner}
        />

        {/* Standalone Tab Controls */}
        <nav className="flex items-center gap-1 sm:gap-6 border-b border-border/40 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => handleSelectTab('tournaments')}
            className={cn(
              "group relative flex items-center gap-2 px-3 sm:px-4 py-3 text-xs sm:text-sm font-semibold transition-colors shrink-0",
              activeTab === 'tournaments'
                ? "text-foreground font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Trophy
              className={cn(
                "size-4 transition-colors",
                activeTab === 'tournaments' ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
              )}
            />
            <span>{isOwner ? t('tabs.tournaments') : t('tabs.publicTournaments')}</span>
            <span
              className={cn(
                "font-mono tabular-nums text-[10px] sm:text-xs rounded-full px-2 py-0.5 transition-colors",
                activeTab === 'tournaments'
                  ? "bg-primary/20 text-primary font-bold"
                  : "bg-muted/40 text-muted-foreground"
              )}
            >
              {tournaments.length}
            </span>
            {activeTab === 'tournaments' && (
              <span className="absolute inset-x-0 -bottom-px h-0.5 bg-primary rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('matches')}
            className={cn(
              "group relative flex items-center gap-2 px-3 sm:px-4 py-3 text-xs sm:text-sm font-semibold transition-colors shrink-0",
              activeTab === 'matches'
                ? "text-foreground font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <History
              className={cn(
                "size-4 transition-colors",
                activeTab === 'matches' ? "text-rose-500" : "text-muted-foreground group-hover:text-foreground"
              )}
            />
            <span>{t('tabs.matches')}</span>
            <span
              className={cn(
                "font-mono tabular-nums text-[10px] sm:text-xs rounded-full px-2 py-0.5 transition-colors",
                activeTab === 'matches'
                  ? "bg-rose-500/20 text-rose-400 font-bold"
                  : "bg-muted/40 text-muted-foreground"
              )}
            >
              {matches.length}
            </span>
            {activeTab === 'matches' && (
              <span className="absolute inset-x-0 -bottom-px h-0.5 bg-rose-500 rounded-full" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('stats')}
            className={cn(
              "group relative flex items-center gap-2 px-3 sm:px-4 py-3 text-xs sm:text-sm font-semibold transition-colors shrink-0",
              activeTab === 'stats'
                ? "text-foreground font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <BarChart3
              className={cn(
                "size-4 transition-colors",
                activeTab === 'stats' ? "text-emerald-400" : "text-muted-foreground group-hover:text-foreground"
              )}
            />
            <span>{t('tabs.stats')}</span>
            {activeTab === 'stats' && (
              <span className="absolute inset-x-0 -bottom-px h-0.5 bg-emerald-500 rounded-full" />
            )}
          </button>

          {isOwner && (
            <button
              type="button"
              onClick={() => handleSelectTab('settings')}
              className={cn(
                "group relative flex items-center gap-2 px-3 sm:px-4 py-3 text-xs sm:text-sm font-semibold transition-colors shrink-0",
                activeTab === 'settings'
                  ? "text-foreground font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Settings
                className={cn(
                  "size-4 transition-colors",
                  activeTab === 'settings' ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                )}
              />
              <span>{t('tabs.settings')}</span>
              {activeTab === 'settings' && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 bg-primary rounded-full" />
              )}
            </button>
          )}
        </nav>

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
