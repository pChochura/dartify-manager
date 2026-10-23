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
    <div className="flex flex-col gap-6">
      {/* Tier 2 Unboxed Mode Switcher */}
      <Tabs value={subTab} onValueChange={(val) => setSubTab(val as 'active' | 'history')}>
        <TabsList size="sm">
          <TabsTrigger value="active">
            <span>{t('activeSeasons')}</span>
            <TabsBadge>{activeLeagues.length}</TabsBadge>
          </TabsTrigger>
          <TabsTrigger value="history">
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
