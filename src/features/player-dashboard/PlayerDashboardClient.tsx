'use client';

import { useState } from 'react';
import { Trophy, History, BarChart3, Settings, Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader, BrandLink, PageContainer } from '@/components/AppLayout';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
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
}

type TabKey = 'tournaments' | 'matches' | 'stats' | 'settings';

export function PlayerDashboardClient({ initialData }: Props) {
  const t = useTranslations('PlayerDashboard');
  const tCommon = useTranslations('Common');
  const [activeTab, setActiveTab] = useState<TabKey>('tournaments');

  const { profile, tournaments, matches, careerStats } = initialData;
  const existingTournamentSlugs = tournaments.map((t) => t.tournamentSlug);

  return (
    <AppFrame>
      <AppHeader brand={<BrandLink label={tCommon('appName')} />}>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="rounded-xl text-xs gap-1.5 hidden sm:inline-flex">
            <Link href="/join">
              <Plus className="size-3.5" />
              <span>{t('joinAnotherTournament')}</span>
            </Link>
          </Button>
          <LanguageSwitcher />
        </div>
      </AppHeader>

      <PageContainer width="max-w-5xl" className="gap-6 py-6 sm:py-8">
        {/* Guest Claim Banner (if localStorage has unclaimed entries) */}
        <ClaimGuestBanner existingTournamentSlugs={existingTournamentSlugs} />

        {/* Standalone Hero Section with Bottom Divider */}
        <PlayerHeroCard profile={profile} careerStats={careerStats} />

        {/* Standalone Tab Controls */}
        <nav className="flex items-center gap-1 sm:gap-6 border-b border-border/40 overflow-x-auto no-scrollbar -mt-2">
          <button
            type="button"
            onClick={() => setActiveTab('tournaments')}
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
            <span>{t('tabs.tournaments')}</span>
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
            onClick={() => setActiveTab('matches')}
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
            onClick={() => setActiveTab('stats')}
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

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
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
        </nav>

        {/* Tab Content Panes */}
        <div className="pt-2">
          {activeTab === 'tournaments' && (
            <PlayerTournamentsTab tournaments={tournaments} />
          )}
          {activeTab === 'matches' && (
            <PlayerMatchesTab matches={matches} />
          )}
          {activeTab === 'stats' && (
            <PlayerStatsTab stats={careerStats} />
          )}
          {activeTab === 'settings' && (
            <PlayerProfileTab profile={profile} />
          )}
        </div>
      </PageContainer>
    </AppFrame>
  );
}
