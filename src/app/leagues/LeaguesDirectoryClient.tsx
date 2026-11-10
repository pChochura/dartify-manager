'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { TournamentCard } from '@/components/TournamentCard';
import {
  ArrowRight,
  Calendar,
  Search,
  Shield,
  Users,
  X,
} from '@/components/icons';
import { NakkaLeaguesSection } from '@/features/organizer-dashboard/NakkaDashboardSections';
import { useUserAccess } from '@/hooks/useUserAccess';
import type { League, LeagueFormat } from '@/domain/league/types';

interface LeaguesDirectoryClientProps {
  initialLeagues: League[];
  canImport?: boolean;
}

type LeagueFormatFilter = 'all' | LeagueFormat;

export function LeaguesDirectoryClient({ initialLeagues, canImport: canImportProp }: LeaguesDirectoryClientProps) {
  const t = useTranslations('Leagues');
  const locale = useLocale();
  const { isOrganizer, isAdmin } = useUserAccess();
  const canImport = canImportProp ?? (isOrganizer || isAdmin);
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: 'short' }),
    [locale]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<LeagueFormatFilter>('all');

  const formatCounts = useMemo(() => {
    let circuit = 0;
    let roundRobin = 0;

    for (const league of initialLeagues) {
      if (league.format === 'circuit') circuit++;
      else if (league.format === 'round_robin') roundRobin++;
    }

    return {
      all: initialLeagues.length,
      circuit,
      round_robin: roundRobin,
    };
  }, [initialLeagues]);

  const filteredLeagues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return initialLeagues.filter((league) => {
      // Format filter
      if (formatFilter !== 'all' && league.format !== formatFilter) {
        return false;
      }

      // Search query filter
      if (q) {
        const matchesName = league.name.toLowerCase().includes(q);
        const matchesDesc = league.description?.toLowerCase().includes(q) ?? false;
        const matchesSlug = league.slug.toLowerCase().includes(q);
        if (!matchesName && !matchesDesc && !matchesSlug) {
          return false;
        }
      }

      return true;
    });
  }, [initialLeagues, searchQuery, formatFilter]);

  const hasActiveFilters = searchQuery.trim() !== '' || formatFilter !== 'all';

  const handleClearFilters = () => {
    setSearchQuery('');
    setFormatFilter('all');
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

        {/* Format Filter Pills */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto p-0 bg-transparent flex-wrap sm:flex-nowrap">
          {(
            [
              { id: 'all', label: t('filterAll'), count: formatCounts.all },
              { id: 'circuit', label: t('filterCircuit'), count: formatCounts.circuit },
              { id: 'round_robin', label: t('filterRoundRobin'), count: formatCounts.round_robin },
            ] as const
          ).map((filter) => {
            const isSelected = formatFilter === filter.id;
            return (
              <Button
                key={filter.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFormatFilter(filter.id)}
                className={cn(
                  'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 flex-1 sm:flex-none justify-center sm:justify-start',
                  isSelected
                    ? 'bg-card text-foreground font-semibold shadow-xs border-border/60 hover:bg-card hover:text-foreground'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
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
      </div>

      {/* Available Leagues Header and Results Count */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            <span>{t('availableLeagues')}</span>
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
              {t('filterResultsCount', { count: filteredLeagues.length })}
            </span>
          </div>
        </div>

        {initialLeagues.length === 0 ? (
          <EmptyState
            icon={<Shield className="size-6 text-muted-foreground" />}
            title={t('emptyTitle')}
            description={t('emptyDescription')}
          />
        ) : filteredLeagues.length === 0 ? (
          <EmptyState
            icon={<Search className="size-6 text-muted-foreground" />}
            title={t('noFilteredLeaguesTitle')}
            description={t('noFilteredLeaguesDesc')}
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
            {filteredLeagues.map((league) => {
              const formattedDate = league.createdAt
                ? dateFormatter.format(new Date(league.createdAt))
                : null;

              return (
                <TournamentCard
                  key={league.id}
                  href={`/leagues/${league.slug}`}
                  title={league.name}
                  image={league.logoUrl}
                  status={
                    <StatusBadge tone="positive">
                      {league.format === 'circuit'
                        ? t('formatCircuit')
                        : t('formatRoundRobin')}
                    </StatusBadge>
                  }
                  metadata={
                    <div className="flex flex-col gap-2 w-full">
                      {league.description ? (
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {league.description}
                        </p>
                      ) : null}
                      <div className="flex items-center gap-3 flex-wrap">
                        {formattedDate ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-foreground/85 font-mono font-medium">
                            <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                            <span>{formattedDate}</span>
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                          <Users className="size-3.5 text-muted-foreground/70 shrink-0" />
                          <span>
                            {league.allowGuests
                              ? t('guestsWelcomeBadge')
                              : t('membersOnlyBadge')}
                          </span>
                        </span>
                      </div>
                    </div>
                  }
                  actions={
                    <div className="flex items-center justify-end w-full">
                      <Button
                        asChild
                        size="sm"
                        className="h-9 rounded-xl gap-1.5 font-bold text-xs px-4 bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
                        data-prevent-card-click="true"
                      >
                        <Link
                          href={`/leagues/${league.slug}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span>{t('viewStandings')}</span>
                          <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                        </Link>
                      </Button>
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Connected Nakka (n01) Leagues */}
      <div className="pt-2">
        <NakkaLeaguesSection
          keyword={searchQuery}
          showVenueSettingsLink={false}
          canImport={canImport}
        />
      </div>
    </div>
  );
}
