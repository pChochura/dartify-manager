'use client';

import { useState } from 'react';
import { Trophy, History, BarChart3, Settings, Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader, BrandLink, PageContainer } from '@/components/AppLayout';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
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

        {/* Hero Banner */}
        <PlayerHeroCard profile={profile} careerStats={careerStats} />

        {/* Segmented Tab Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-border/40 bg-muted/20 p-1.5 max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('tournaments')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all shrink-0 ${
              activeTab === 'tournaments'
                ? 'bg-card text-foreground shadow-sm border border-border/40'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Trophy className="size-3.5 text-primary" />
            <span>{t('tabs.tournaments')}</span>
            <span className="font-mono text-[10px] rounded-full bg-muted/40 px-1.5 py-0.2">
              {tournaments.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('matches')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all shrink-0 ${
              activeTab === 'matches'
                ? 'bg-card text-foreground shadow-sm border border-border/40'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <History className="size-3.5 text-rose-500" />
            <span>{t('tabs.matches')}</span>
            <span className="font-mono text-[10px] rounded-full bg-muted/40 px-1.5 py-0.2">
              {matches.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all shrink-0 ${
              activeTab === 'stats'
                ? 'bg-card text-foreground shadow-sm border border-border/40'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <BarChart3 className="size-3.5 text-emerald-400" />
            <span>{t('tabs.stats')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all shrink-0 ${
              activeTab === 'settings'
                ? 'bg-card text-foreground shadow-sm border border-border/40'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Settings className="size-3.5" />
            <span>{t('tabs.settings')}</span>
          </button>
        </div>

        {/* Tab Content Panes */}
        <div className="pt-1">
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
