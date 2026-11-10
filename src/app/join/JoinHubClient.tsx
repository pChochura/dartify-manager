'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/EmptyState';
import { getTournamentStatusTone, StatusBadge } from '@/components/StatusBadge';
import { TournamentCard } from '@/components/TournamentCard';
import { useActiveTournamentSession } from '@/hooks/useActiveTournamentSession';
import {
  ArrowRight,
  Calendar,
  Lock,
  QrCode,
  Radio,
  Search,
  Shield,
  Target,
  Users,
  X,
} from '@/components/icons';
import {
  filterTournaments,
  sortTournamentsForDisplay,
  type TournamentFilterCriteria,
  type TournamentGameModeFilter,
  type TournamentStatusFilter,
} from '@/domain/tournament/listing';
import { NakkaTournamentsSection } from '@/features/organizer-dashboard/NakkaDashboardSections';
import { isNakkaTournament } from '@/domain/integrations/nakka/live-sync';
import { useUserAccess } from '@/hooks/useUserAccess';
import type { PublicHubTournament } from '@/infrastructure/supabase/read-models/listing-views';

interface JoinHubClientProps {
  initialTournaments: PublicHubTournament[];
}

export function JoinHubClient({ initialTournaments }: JoinHubClientProps) {
  const t = useTranslations('PlayerJoin');
  const tTourn = useTranslations('Tournament');
  const { isOrganizer, isAdmin } = useUserAccess();
  const canImport = isOrganizer || isAdmin;
  const { activeSessions } = useActiveTournamentSession();
  const locale = useLocale();
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }),
    [locale]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TournamentStatusFilter>('active');
  const [gameModeFilter, setGameModeFilter] = useState<TournamentGameModeFilter>('all');

  const sortedTournaments = useMemo(
    () => sortTournamentsForDisplay(initialTournaments),
    [initialTournaments]
  );

  const statusCounts = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let completed = 0;

    for (const tourn of initialTournaments) {
      if (tourn.status === 'open') open++;
      else if (tourn.status === 'in_progress') inProgress++;
      else if (tourn.status === 'completed') completed++;
    }

    return {
      active: open + inProgress,
      open,
      in_progress: inProgress,
      completed,
    };
  }, [initialTournaments]);

  const filteredTournaments = useMemo(() => {
    const criteria: TournamentFilterCriteria = {
      searchQuery,
      status: statusFilter,
      gameMode: gameModeFilter,
    };
    return filterTournaments(sortedTournaments, criteria);
  }, [sortedTournaments, searchQuery, statusFilter, gameModeFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'active' || gameModeFilter !== 'all';

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('active');
    setGameModeFilter('all');
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Search and Filters Section */}
      <div className="flex flex-col gap-3.5 w-full">
        {/* Full-width Search Input */}
        <div className="relative w-full">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchLabel')}
            className="pl-10 pr-9 h-11 rounded-xl bg-card/50 dark:bg-card/20 border border-border/60 hover:border-border/80 focus-visible:border-primary/60 text-sm font-medium placeholder:text-muted-foreground/60 transition-colors shadow-2xs"
          />
          {searchQuery ? (
            <IconButton
              label={t('clearFilters')}
              size="sm"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 size-7 text-muted-foreground hover:text-foreground [&_svg]:size-4"
            >
              <X />
            </IconButton>
          ) : null}
        </div>

        {/* Unboxed Selectable Filters (Status & Format) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Status Filter Pills */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 w-full sm:w-auto p-0 bg-transparent">
            {(
              [
                { id: 'active', label: t('filterActive'), count: statusCounts.active },
                { id: 'open', label: t('filterOpen'), count: statusCounts.open },
                { id: 'in_progress', label: t('filterInProgress'), count: statusCounts.in_progress, live: true },
                { id: 'completed', label: t('filterCompleted'), count: statusCounts.completed },
              ] as const
            ).map((filter) => {
              const isSelected = statusFilter === filter.id;
              return (
                <Button
                  key={filter.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStatusFilter(filter.id)}
                  className={cn(
                    'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 w-full sm:w-auto',
                    isSelected
                      ? 'bg-card text-foreground font-semibold shadow-xs border-border/60 hover:bg-card hover:text-foreground'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                  )}
                >
                  {'live' in filter && filter.live && filter.count > 0 ? (
                    <span className="size-1.5 rounded-full bg-emerald-500" />
                  ) : null}
                  <span>{filter.label}</span>
                  <span
                    className={cn(
                      'text-[11px] font-mono',
                      isSelected ? 'text-primary font-bold' : 'text-muted-foreground/70'
                    )}
                  >
                    ({filter.count})
                  </span>
                </Button>
              );
            })}
          </div>

          {/* Game Mode Pills */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 w-full sm:w-auto p-0 bg-transparent">
            {(
              [
                { id: 'all', label: t('filterModeAll') },
                { id: '501', label: '501' },
                { id: '301', label: '301' },
                { id: 'cricket', label: 'Cricket' },
              ] as const
            ).map((mode) => {
              const isSelected = gameModeFilter === mode.id;
              return (
                <Button
                  key={mode.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setGameModeFilter(mode.id)}
                  className={cn(
                    'h-8 px-3 rounded-xl text-xs font-medium gap-1 w-full sm:w-auto',
                    isSelected
                      ? 'bg-card text-foreground font-semibold shadow-xs border-border/60 hover:bg-card hover:text-foreground'
                      : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                  )}
                >
                  {mode.label}
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Available Tournaments Header and Results Count */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            <span>{t('availableTournaments')}</span>
          </h3>

          <div className="flex items-center gap-3">
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                className="h-auto p-0 text-xs text-primary hover:text-primary/80 font-semibold hover:bg-transparent"
              >
                {t('clearFilters')}
              </Button>
            ) : null}
            <span className="text-xs text-muted-foreground font-mono font-medium">
              {t('filterResultsCount', { count: filteredTournaments.length })}
            </span>
          </div>
        </div>

        {initialTournaments.length === 0 ? (
          <EmptyState
            icon={<QrCode className="size-6" />}
            title={t('noActiveLobbiesTitle')}
            description={t('noActiveLobbiesDescription')}
          />
        ) : filteredTournaments.length === 0 ? (
          <EmptyState
            icon={<Search className="size-6 text-muted-foreground" />}
            title={t('noFilteredTournamentsTitle')}
            description={t('noFilteredTournamentsDesc')}
            action={
              hasActiveFilters ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearFilters}
                  className="h-9 rounded-xl font-semibold text-xs border-border/60 hover:bg-muted/30 mt-1"
                >
                  {t('clearFilters')}
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTournaments.map((tourn) => {
              const playerCount =
                (tourn.players as unknown as { count: number }[])?.[0]?.count || 0;
              const isOpen = tourn.status === 'open';
              const bracketUrl = `/tournaments/${tourn.public_slug || tourn.id}`;
              const joinUrl = `/join/${tourn.public_slug || tourn.id}`;
              const formattedDate = tourn.starts_at
                ? dateFormatter.format(new Date(tourn.starts_at))
                : null;

              const isParticipant = activeSessions.some(
                (s) => s.tournamentId === tourn.id || s.tournamentSlug === tourn.public_slug
              );

              return (
                <TournamentCard
                  key={tourn.id}
                  href={isParticipant ? joinUrl : bracketUrl}
                  title={tourn.name}
                  image={tourn.venue_image_url}
                  venueName={tourn.venue_name}
                  clubName={tourn.club_name}
                  clubSlug={tourn.club_slug}
                  venueAddress={tourn.venue_address}
                  status={
                    (() => {
                      const isLive = tourn.status === 'in_progress' && isNakkaTournament(tourn.registration_fields);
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
                          tone={getTournamentStatusTone(tourn.status)}
                        >
                          {isOpen
                            ? tTourn('status.open')
                            : tourn.status === 'in_progress'
                            ? tTourn('status.in_progress')
                            : tTourn('status.completed')}
                        </StatusBadge>
                      );
                    })()
                  }
                  metadata={
                    <div className="flex flex-col gap-2 w-full">
                      {formattedDate ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                          <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                          <span>
                            {isOpen
                              ? tTourn('scheduledShortBadge', { date: formattedDate })
                              : formattedDate}
                          </span>
                        </span>
                      ) : null}
                      {tourn.league_info && (!tourn.league_info.is_private || isParticipant) ? (
                        <div className="flex items-center gap-1.5 text-xs font-mono font-medium truncate">
                          {tourn.league_info.is_private ? (
                            <span className="inline-flex items-center gap-1.5 text-muted-foreground truncate">
                              <Lock className="size-3.5 text-amber-500 shrink-0" />
                              <span className="truncate">
                                {tourn.league_info.league_name}
                                {tourn.round_number ? ` • ${tTourn('roundNumber', { round: tourn.round_number })}` : ''}
                              </span>
                            </span>
                          ) : (
                            <Link
                              href={`/leagues/${tourn.league_info.league_slug}`}
                              className="inline-flex items-center gap-1.5 text-primary hover:underline truncate"
                              data-prevent-card-click="true"
                            >
                              <Shield className="size-3.5 shrink-0" />
                              <span className="truncate">
                                {tourn.league_info.league_name}
                                {tourn.round_number ? ` • ${tTourn('roundNumber', { round: tourn.round_number })}` : ''}
                              </span>
                            </Link>
                          )}
                        </div>
                      ) : null}
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                        <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                        <span>
                          {t('livePlayersCount', {
                            count: playerCount,
                            max: tourn.team_format === 'doubles' ? tourn.max_players * 2 : tourn.max_players,
                          })}
                        </span>
                      </span>
                    </div>
                  }
                  actions={
                    <div className="flex items-center justify-end w-full">
                      {isParticipant || isOpen ? (
                        <Button
                          asChild
                          size="sm"
                          className="h-9 rounded-xl gap-1.5 font-bold text-xs px-4 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
                          data-prevent-card-click="true"
                        >
                          <Link
                            href={joinUrl}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span>{isParticipant ? t('resumeGameBtn') : t('joinBtn')}</span>
                            <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                          </Link>
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground group-hover/card:text-primary transition-colors h-9">
                          <span>{t('openBracketHint')}</span>
                          <ArrowRight className="size-3.5 rtl:-scale-x-100 group-hover/card:translate-x-0.5 transition-transform" />
                        </span>
                      )}
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Connected Nakka (n01) Tournaments */}
      <div className="pt-2">
        <NakkaTournamentsSection
          keyword={searchQuery}
          subTab={statusFilter === 'completed' ? 'history' : 'active'}
          showVenueSettingsLink={false}
          canImport={canImport}
        />
      </div>
    </div>
  );
}
