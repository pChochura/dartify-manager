'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Shield } from '@/components/icons';
import { Tabs, TabsList, TabsTrigger, TabsBadge } from '@/components/ui/tabs';
import { EmptyState } from '@/components/EmptyState';
import { PlayerLeagueCard } from './PlayerLeagueCard';
import type { PlayerLeagueSeasonSummary } from '@/domain/player/stats';

interface Props {
  leagues: PlayerLeagueSeasonSummary[];
  isOwner?: boolean;
}

export function PlayerLeaguesTab({ leagues, isOwner = true }: Props) {
  const t = useTranslations('PlayerDashboard.leagues');
  const [subTab, setSubTab] = useState<'active' | 'history'>('active');

  const activeLeagues = leagues.filter((l) => l.seasonStatus === 'in_progress' || l.seasonStatus === 'draft');
  const pastLeagues = leagues.filter((l) => l.seasonStatus === 'completed' || l.seasonStatus === 'archived');

  const displayed = subTab === 'active' ? activeLeagues : pastLeagues;

  return (
    <div className="flex flex-col gap-6 min-w-0 max-w-full w-full">
      {/* Tier 2 Unboxed Mode Switcher */}
      <Tabs
        value={subTab}
        onValueChange={(val) => setSubTab(val as 'active' | 'history')}
        className="w-full min-w-0 max-w-full"
      >
        <TabsList
          size="sm"
          className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center justify-start gap-1.5 p-0 bg-transparent border-0"
        >
          <TabsTrigger value="active" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
            <span>{t('activeSeasons')}</span>
            <TabsBadge>{activeLeagues.length}</TabsBadge>
          </TabsTrigger>
          <TabsTrigger value="history" className="shrink-0 h-8 rounded-xl px-3 text-xs gap-1.5 font-semibold">
            <span>{t('pastSeasons')}</span>
            <TabsBadge>{pastLeagues.length}</TabsBadge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Leagues List */}
      {displayed.length > 0 ? (
        <div className="flex flex-col gap-4">
          {displayed.map((league) => (
            <PlayerLeagueCard
              key={league.seasonId}
              league={league}
              isOwner={isOwner}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Shield className="size-8 text-muted-foreground" />}
          title={subTab === 'active' ? t('emptyActiveTitle') : t('emptyHistoryTitle')}
          description={subTab === 'active' ? t('emptyActiveDesc') : t('emptyHistoryDesc')}
        />
      )}
    </div>
  );
}
