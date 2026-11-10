'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Shield, Plus, ArrowRight, Settings, Lock, Info, Trash2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';
import { TournamentCard } from '@/components/TournamentCard';
import { StatusBadge } from '@/components/StatusBadge';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabsCount } from '@/components/ui/tabs';
import { LeagueDetailsOverlay } from './LeagueDetailsOverlay';
import { ArchivedLeaguesSection } from './ArchivedLeaguesSection';
import { cn } from '@/lib/utils';
import type { League } from '@/domain/league/types';

interface Props {
  leagues: League[];
  archivedLeagues?: League[];
  onLeagueDeleted?: (leagueId: string) => void;
  onLeagueRestored?: (league: League) => void;
  onLeaguePermanentlyDeleted?: (leagueId: string) => void;
}

export function OrganizerLeaguesSection({
  leagues,
  archivedLeagues = [],
  onLeagueDeleted,
  onLeagueRestored,
  onLeaguePermanentlyDeleted,
}: Props) {
  const t = useTranslations('Leagues');
  const [subTab, setSubTab] = useState<'active' | 'trash'>('active');
  const [localLeagues, setLocalLeagues] = useState<League[]>(leagues);
  const [localArchived, setLocalArchived] = useState<League[]>(archivedLeagues);
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setLocalLeagues(leagues);
  }, [leagues]);

  useEffect(() => {
    setLocalArchived(archivedLeagues);
  }, [archivedLeagues]);

  const handleLeagueDeleted = (leagueId: string) => {
    const target = localLeagues.find((l) => l.id === leagueId);
    if (!target) return;

    setExitingIds((prev) => new Set(prev).add(leagueId));
    setTimeout(() => {
      setLocalLeagues((prev) => prev.filter((l) => l.id !== leagueId));
      setLocalArchived((prev) => [{ ...target, deletedAt: new Date().toISOString() }, ...prev]);
      setExitingIds((prev) => {
        const next = new Set(prev);
        next.delete(leagueId);
        return next;
      });
      onLeagueDeleted?.(leagueId);
    }, 180);
  };

  const handleLeagueRestored = (league: League) => {
    setLocalArchived((prev) => prev.filter((l) => l.id !== league.id));
    setLocalLeagues((prev) => [{ ...league, deletedAt: null }, ...prev]);
    onLeagueRestored?.(league);
  };

  const handleLeaguePermanentlyDeleted = (leagueId: string) => {
    setLocalArchived((prev) => prev.filter((l) => l.id !== leagueId));
    onLeaguePermanentlyDeleted?.(leagueId);
  };

  return (
    <Tabs
      value={subTab}
      onValueChange={(val) => setSubTab(val as 'active' | 'trash')}
      className="flex flex-col gap-6"
    >
      {/* Top action row with Tier 2 Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0 sm:h-9">
        <div className="flex items-center gap-2 shrink-0">
          <Shield className="size-5 text-muted-foreground" />
          <h2 className="text-lg font-bold">{t('yourLeagues')}</h2>
          <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-xs font-mono font-semibold text-muted-foreground">
            {localLeagues.length}
          </span>
        </div>

        {/* Tier 2 Filter Tabs */}
        <TabsList
          size="sm"
          className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center justify-start sm:justify-end"
        >
          <TabsTrigger value="active">
            <Shield className="size-3.5" />
            <span>{t('activeLeaguesTab')}</span>
            <TabsCount>{localLeagues.length}</TabsCount>
          </TabsTrigger>
          <TabsTrigger value="trash">
            <Trash2 className="size-3.5 group-data-[state=active]/tabs-trigger:text-destructive" />
            <span>{t('trash.tabTitle') || 'Kosz'}</span>
            {localArchived.length > 0 && (
              <TabsCount className="text-destructive/80 group-data-[state=active]/tabs-trigger:text-destructive">
                {localArchived.length}
              </TabsCount>
            )}
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="active" className="mt-0 outline-none">
        {/* Leagues grid with Ghost Card */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {localLeagues.map((league) => (
            <div
              key={league.id}
              className={cn(
                'transition-all duration-200 ease-out origin-center flex flex-col h-full',
                exitingIds.has(league.id) && 'opacity-0 scale-95 pointer-events-none -translate-y-1'
              )}
            >
              <TournamentCard
                className="h-full"
                href={`/leagues/${league.slug}`}
                title={league.name}
                status={
                  <StatusBadge tone="positive">
                    {league.format === 'circuit' ? t('formatCircuit') : t('formatRoundRobin')}
                  </StatusBadge>
                }
                identifier={
                  league.isPrivate ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-600/30 dark:border-amber-500/20 font-mono">
                      <Lock className="size-3 shrink-0" />
                      <span>{t('privateLeagueBadge')}</span>
                    </span>
                  ) : null
                }
                metadata={
                  <div className="flex flex-col gap-1.5 w-full">
                    {league.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {league.description}
                      </p>
                    )}
                    <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground/80">
                      <span>/{league.slug}</span>
                      <span>•</span>
                      <span>{league.allowGuests ? t('guestsWelcomeBadge') : t('membersOnlyBadge')}</span>
                    </div>
                  </div>
                }
                actions={
                  <>
                    <div className="flex items-center gap-1.5">
                      <LeagueDetailsOverlay
                        league={league}
                        onDeleted={() => handleLeagueDeleted(league.id)}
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

                      <TooltipGuide content={t('editLeague')}>
                        <Button
                          asChild
                          size="icon"
                          variant="outline"
                          className="size-8 rounded-xl border-border/60 bg-card hover:bg-card hover:border-border text-foreground/80 hover:text-foreground shadow-xs enabled:active:scale-[0.96]"
                          aria-label={t('editLeague')}
                        >
                          <Link href={`/dashboard/leagues/${league.id}/edit`}>
                            <Settings className="size-3.5" />
                          </Link>
                        </Button>
                      </TooltipGuide>
                    </div>

                    <Button
                      asChild
                      size="sm"
                      className="rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
                    >
                      <Link href={`/leagues/${league.slug}`}>
                        <span>{t('viewStandings')}</span>
                        <ArrowRight className="size-3.5 rtl:-scale-x-100" />
                      </Link>
                    </Button>
                  </>
                }
              />
            </div>
          ))}

          {/* Ghost Card to create a new league */}
          <Link
            href="/dashboard/leagues/new"
            className="flex min-h-[200px] flex-col items-center justify-center gap-3.5 rounded-xl border-2 border-dashed border-border/60 bg-muted/10 hover:bg-muted/20 hover:border-primary/50 transition-all p-6 text-center group cursor-pointer"
          >
            <div className="size-12 rounded-2xl bg-muted/30 border border-border/40 group-hover:border-primary/40 group-hover:bg-primary/10 flex items-center justify-center transition-colors">
              <Plus className="size-6 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <div className="flex flex-col gap-1 items-center">
              <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                {t('createLeague')}
              </span>
              <span className="text-xs text-muted-foreground max-w-xs leading-relaxed text-center">
                {t('createLeagueGhostDesc')}
              </span>
            </div>
          </Link>
        </div>
      </TabsContent>

      <TabsContent value="trash" className="mt-0 outline-none">
        <ArchivedLeaguesSection
          archivedLeagues={localArchived}
          onRestored={handleLeagueRestored}
          onPermanentlyDeleted={handleLeaguePermanentlyDeleted}
        />
      </TabsContent>
    </Tabs>
  );
}
