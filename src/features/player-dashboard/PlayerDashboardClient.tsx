'use client';

import { useTransition, useMemo, useEffect, useState } from 'react';
import { Trophy, Shield, History, BarChart3, Settings, Clock, ArrowRight } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { AppFrame, AppHeader, PageContainer } from '@/components/AppLayout';
import { Tabs, TabsList, TabsTrigger, TabsBadge } from '@/components/ui/tabs';
import { useTabQueryState } from '@/hooks/useTabQueryState';
import { useNotificationInbox } from '@/hooks/useNotificationInbox';
import { refreshUserAccess } from '@/hooks/useUserAccess';
import { subscribeToUserOrganizerApplication } from '@/lib/supabase/realtime';
import { cn } from '@/lib/utils';
import { PlayerHeroCard } from './PlayerHeroCard';
import { PlayerTournamentsTab } from './PlayerTournamentsTab';
import { PlayerLeaguesTab } from './PlayerLeaguesTab';
import { PlayerMatchesTab } from './PlayerMatchesTab';
import { PlayerStatsTab } from './PlayerStatsTab';
import { PlayerProfileTab } from './PlayerProfileTab';
import { ClaimGuestBanner } from './ClaimGuestBanner';
import { recordActiveTournamentSession } from '@/hooks/useActiveTournamentSession';
import { loadCompletedAdHocMatchesForProfile } from '@/lib/browser/adhoc-match-storage';
import {
  calculatePlayerCareerStats,
  type NakkaProfileSnapshot,
  type PlayerMatchRecord,
} from '@/domain/player/stats';
import { combineHeroCareerStats } from '@/domain/player/extended-stats';
import { useNakkaPlayerHistory } from '@/hooks/useNakkaPlayerHistory';
import type { PlayerDashboardData } from '@/application/player/ports';
import { useTranslations } from 'next-intl';
import { usePageRestorationSync } from '@/hooks/usePageRestorationSync';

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
  usePageRestorationSync();
  const { addNotification } = useNotificationInbox();

  const { profile, tournaments } = initialData;

  const [adHocMatches, setAdHocMatches] = useState<PlayerMatchRecord[]>([]);
  const [nakkaPlayerId, setNakkaPlayerId] = useState<string | null>(profile.nakkaPlayerId ?? null);
  const [nakkaStats, setNakkaStats] = useState<NakkaProfileSnapshot | null>(profile.nakkaStats ?? null);

  useEffect(() => {
    setNakkaPlayerId(profile.nakkaPlayerId ?? null);
    setNakkaStats(profile.nakkaStats ?? null);
  }, [profile.nakkaPlayerId, profile.nakkaStats]);

  const { nakkaMatches, nakkaSyncState, refreshNakkaHistory } = useNakkaPlayerHistory(nakkaPlayerId);

  useEffect(() => {
    const local = loadCompletedAdHocMatchesForProfile(
      profile.id,
      profile.nickname || profile.fullName,
      isOwner
    );
    setAdHocMatches(local);
  }, [profile.id, profile.nickname, profile.fullName, isOwner]);

  const matches = useMemo(() => {
    if (adHocMatches.length === 0) return initialData.matches;
    const existingIds = new Set(initialData.matches.map((m) => m.id));
    const uniqueAdHoc = adHocMatches.filter((m) => !existingIds.has(m.id));
    return [...initialData.matches, ...uniqueAdHoc].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [initialData.matches, adHocMatches]);

  const dartifyCareerStats = useMemo(() => {
    if (adHocMatches.length === 0) return initialData.careerStats;
    return calculatePlayerCareerStats(initialData.tournaments, matches);
  }, [initialData.careerStats, initialData.tournaments, matches, adHocMatches.length]);

  const careerStats = useMemo(
    () => combineHeroCareerStats(dartifyCareerStats, matches, nakkaMatches, nakkaStats),
    [dartifyCareerStats, matches, nakkaMatches, nakkaStats]
  );

  // Sync active tournaments with local session cache for persistent bar & quick resume
  useEffect(() => {
    if (!isOwner || !tournaments) return;
    const active = tournaments.filter(
      (t) => t.tournamentStatus === 'open' || t.tournamentStatus === 'in_progress'
    );
    for (const tourn of active) {
      recordActiveTournamentSession({
        tournamentId: tourn.tournamentId,
        tournamentSlug: tourn.tournamentSlug || tourn.tournamentId,
        tournamentName: tourn.tournamentName,
        status: tourn.tournamentStatus,
        playerId: profile.id,
        playerNickname: profile.nickname || profile.fullName,
        joinedAt: tourn.joinedAt,
      });
    }
  }, [isOwner, tournaments, profile.id, profile.nickname, profile.fullName]);

  // Organizer Application Status Notifications (Catch-up on load)
  useEffect(() => {
    if (!isOwner || !profile.id) return;

    const status = profile.organizerStatus;
    if (!status || status === 'none' || status === 'pending') return;

    const storageKey = `dartify_notified_organizer_status_${profile.id}_${status}`;
    const alreadyNotified = window.localStorage.getItem(storageKey);
    if (alreadyNotified) return;

    const venue = profile.organizerApplication?.venueName || profile.venueName || '';

    if (status === 'approved') {
      addNotification({
        type: 'advancement',
        title: t('organizerSection.notifApprovedTitle'),
        message: t('organizerSection.notifApprovedDesc', { venue }),
        actionUrl: '/dashboard',
        actionLabel: t('organizerSection.goToConsoleBtn'),
      });
      window.localStorage.setItem(storageKey, 'true');
    } else if (status === 'rejected') {
      const reason = profile.organizerRejectionReason || profile.organizerApplication?.rejectionReason;
      addNotification({
        type: 'system',
        title: t('organizerSection.notifRejectedTitle'),
        message: reason
          ? t('organizerSection.notifRejectedReasonDesc', { reason })
          : t('organizerSection.notifRejectedDesc'),
        actionUrl: '/player?tab=settings',
        actionLabel: t('organizerSection.viewRequestBtn'),
      });
      window.localStorage.setItem(storageKey, 'true');
    }
  }, [isOwner, profile.id, profile.organizerStatus, profile.organizerApplication, profile.venueName, profile.organizerRejectionReason, addNotification, t]);

  // Realtime listener for live status updates while viewing dashboard
  useEffect(() => {
    if (!isOwner || !profile.id) return;

    const unsubscribe = subscribeToUserOrganizerApplication(profile.id, (updatedApp) => {
      const venue = updatedApp.venue_name;
      const storageKey = `dartify_notified_organizer_status_${profile.id}_${updatedApp.status}`;

      if (updatedApp.status === 'approved') {
        addNotification({
          type: 'advancement',
          title: t('organizerSection.notifApprovedTitle'),
          message: t('organizerSection.notifApprovedDesc', { venue }),
          actionUrl: '/dashboard',
          actionLabel: t('organizerSection.goToConsoleBtn'),
        });
        window.localStorage.setItem(storageKey, 'true');
        refreshUserAccess();
      } else if (updatedApp.status === 'rejected') {
        addNotification({
          type: 'system',
          title: t('organizerSection.notifRejectedTitle'),
          message: updatedApp.rejection_reason
            ? t('organizerSection.notifRejectedReasonDesc', { reason: updatedApp.rejection_reason })
            : t('organizerSection.notifRejectedDesc'),
          actionUrl: '/player?tab=settings',
          actionLabel: t('organizerSection.viewRequestBtn'),
        });
        window.localStorage.setItem(storageKey, 'true');
        refreshUserAccess();
      }
    });

    return unsubscribe;
  }, [isOwner, profile.id, addNotification, t]);

  const handleSelectTab = (tab: TabKey) => {
    if (tab === activeTab) return;
    startTransition(() => {
      setActiveTab(tab);
    });
  };

  const leagues = initialData.leagues || [];
  const activeLeague = leagues.find((l) => l.seasonStatus === 'in_progress') || leagues[0] || null;
  const existingTournamentSlugs = tournaments.map((t) => t.tournamentSlug);

  return (
    <AppFrame>
      <AppHeader
        context={profile.fullName || profile.nickname || t('title')}
        isAuthenticated={isOwner ? true : undefined}
        backHref={!isOwner ? '/player' : undefined}
        backLabel={!isOwner ? t('backToMyDashboard') : undefined}
        isOrganizer={isOwner ? (profile.role === 'admin' || (profile.role === 'organizer' && profile.organizerStatus === 'approved')) : undefined}
        isAdmin={isOwner ? profile.role === 'admin' : undefined}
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

        {/* Organizer Application Pending Notification Banner */}
        {isOwner && (profile.organizerStatus === 'pending' || profile.organizerApplication?.status === 'pending') && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-950 dark:text-amber-200">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                <Clock className="size-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold leading-tight truncate">
                  {t('organizerSection.bannerPendingTitle')}
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  {t('organizerSection.bannerPendingDesc', {
                    venue: profile.organizerApplication?.venueName || profile.venueName || '',
                  })}
                </span>
              </div>
            </div>

            {activeTab !== 'settings' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSelectTab('settings')}
                className="h-8 rounded-xl border-amber-500/40 hover:bg-amber-500/20 text-xs font-semibold shrink-0 gap-1.5 self-end sm:self-center"
              >
                <span>{t('organizerSection.viewRequestBtn')}</span>
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </div>
        )}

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
              <PlayerStatsTab
                stats={careerStats}
                tournaments={tournaments}
                matches={matches}
                nakkaPlayerId={nakkaPlayerId}
                nakkaStats={nakkaStats}
                nakkaMatches={nakkaMatches}
                nakkaSyncState={nakkaSyncState}
                onRefreshNakka={refreshNakkaHistory}
                isOwner={isOwner}
              />
            )}
            {isOwner && activeTab === 'settings' && (
              <PlayerProfileTab
                profile={{ ...profile, nakkaPlayerId, nakkaStats }}
                onNakkaConnectionChange={(nextId, nextStats) => {
                  setNakkaPlayerId(nextId);
                  setNakkaStats(nextStats);
                }}
              />
            )}
          </div>
        </div>
      </PageContainer>
    </AppFrame>
  );
}
