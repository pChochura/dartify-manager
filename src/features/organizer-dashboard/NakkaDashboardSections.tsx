'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import {
  Globe,
  ChevronDown,
  RotateCw,
  Calendar,
  Download,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  Search,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { InlineNotice } from '@/components/InlineNotice';
import { CollapsibleBanner } from '@/components/ui/collapsible-banner';
import {
  getNakkaTournamentStatusTone,
  getNakkaTournamentStatusKey,
} from '@/domain/integrations/nakka/mapper';
import { copyToClipboard } from '@/lib/clipboard';
import type {
  NakkaPublicTournamentItem,
  NakkaPublicLeagueItem,
} from '@/domain/integrations/nakka/types';
import { searchNakkaEventsAction } from '@/app/actions/nakka';
import { ImportWholeNakkaTournamentDialog } from '@/features/tournament-import-export/ImportWholeNakkaTournamentDialog';
import { ImportWholeNakkaLeagueDialog } from '@/features/league-management/ImportWholeNakkaLeagueDialog';
import { useUserAccess } from '@/hooks/useUserAccess';
import { cn } from '@/lib/utils';

// ============================================================================
// Nakka Tournaments Section (Standalone list with local filtering)
// ============================================================================

interface NakkaTournamentsSectionProps {
  keyword?: string;
  subTab?: 'active' | 'history' | 'trash';
  showVenueSettingsLink?: boolean;
  canImport?: boolean;
  onTournamentImported?: (tournamentId: string) => void;
}

export function NakkaTournamentsSection({
  keyword = '',
  subTab = 'active',
  showVenueSettingsLink = true,
  canImport: canImportProp,
  onTournamentImported,
}: NakkaTournamentsSectionProps) {
  const t = useTranslations('Dashboard.nakkaTournaments');
  const router = useRouter();
  const locale = useLocale();
  const { isOrganizer, isAdmin } = useUserAccess();
  const canImport = canImportProp ?? (isOrganizer || isAdmin);

  // Minimized by default
  const [isOpen, setIsOpen] = useState(false);
  const [allTournaments, setAllTournaments] = useState<NakkaPublicTournamentItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Dialog state for importing
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const trimmedKeyword = keyword.trim();

  const dateFormatter = useMemo(() => {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }, [locale]);

  // Download from Nakka API
  const loadTournaments = useCallback(
    async (queryToSearch: string) => {
      const q = queryToSearch.trim();
      if (!q) {
        setAllTournaments([]);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const res = await searchNakkaEventsAction(q);
        if (res.error) {
          setErrorMessage(res.error);
          setAllTournaments([]);
        } else {
          setAllTournaments(res.tournaments || []);
        }
      } catch {
        setErrorMessage(t('fetchError'));
      } finally {
        setIsLoading(false);
      }
    },
    [t]
  );

  // Query whenever trimmedKeyword changes with debounce
  useEffect(() => {
    if (!trimmedKeyword) {
      setAllTournaments([]);
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      loadTournaments(trimmedKeyword);
    }, 350);

    return () => clearTimeout(timer);
  }, [trimmedKeyword, loadTournaments]);

  // Filter locally based on subTab
  const filteredTournaments = useMemo(() => {
    if (subTab === 'history') {
      // 40 = Finished in Nakka
      return allTournaments.filter((item) => item.status === 40);
    }
    if (subTab === 'active') {
      // 10, 20, 25, 30 = Preparing, Accepting entries, Drawing, In progress
      return allTournaments.filter((item) => item.status !== 40);
    }
    return [];
  }, [allTournaments, subTab]);

  const handleCopyId = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    void copyToClipboard(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatEventDate = (tDate?: number, updateTime?: number, createTime?: number) => {
    if (tDate && tDate > 0) {
      return dateFormatter.format(new Date(tDate * 1000));
    }
    if (updateTime && updateTime > 0) {
      const ms = updateTime > 1e11 ? updateTime : updateTime * 1000;
      return dateFormatter.format(new Date(ms));
    }
    if (createTime && createTime > 0) {
      const ms = createTime > 1e11 ? createTime : createTime * 1000;
      return dateFormatter.format(new Date(ms));
    }
    return null;
  };

  // If in Trash tab, do not render Nakka section
  if (subTab === 'trash') {
    return null;
  }

  return (
    <div className="flex flex-col">
      {/* Standalone Section Header matching standard dashboard section titles */}
      <div className="flex items-center justify-between gap-4 min-w-0 sm:h-9">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setIsOpen((prev) => !prev)}
          className="h-auto p-0 hover:bg-transparent font-normal flex items-center gap-2 shrink-0 group text-left cursor-pointer"
        >
          <Globe className="size-5 text-muted-foreground group-hover:text-foreground transition-colors" />
          <h2 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors">
            {t('title')}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-xs font-mono font-semibold text-muted-foreground">
            {filteredTournaments.length}
          </span>
          <ChevronDown
            className={cn(
              'size-4 text-muted-foreground transition-transform duration-200 group-hover:text-foreground',
              isOpen && 'rotate-180'
            )}
          />
        </Button>

        {isOpen && trimmedKeyword ? (
          <TooltipGuide content={t('refreshTooltip')}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => loadTournaments(trimmedKeyword)}
              disabled={isLoading}
              className="size-8 p-0 rounded-xl text-muted-foreground hover:text-foreground"
              aria-label={t('refreshTooltip')}
            >
              <RotateCw className={cn('size-3.5', isLoading && 'animate-spin')} />
            </Button>
          </TooltipGuide>
        ) : null}
      </div>

      {/* Standalone List Body */}
      <CollapsibleBanner open={isOpen} className={cn(isOpen && 'mt-5')}>
        {!trimmedKeyword ? (
          showVenueSettingsLink ? (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/40 bg-muted/10">
              <div className="flex items-start gap-3">
                <Globe className="size-4 text-primary shrink-0 mt-0.5" />
                <div className="flex flex-col">
                  <p className="text-xs font-semibold text-foreground">
                    {t('emptyKeywordTitle')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    {t('emptyKeywordDesc')}
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-xs font-semibold shrink-0">
                <Link href="/dashboard?tab=venue">
                  <span>{t('configureKeywordBtn')}</span>
                </Link>
              </Button>
            </div>
          ) : (
            <EmptyState
              size="compact"
              icon={<Search className="size-5 text-muted-foreground" />}
              title={t('searchInvitationTitle')}
              description={t('searchInvitationDesc')}
            />
          )
        ) : isLoading ? (
          <div className="flex items-center justify-center p-8 gap-2.5 text-xs text-muted-foreground font-semibold">
            <Loader2 className="size-4 text-primary animate-spin" />
            <span>{t('loading')}</span>
          </div>
        ) : errorMessage ? (
          <InlineNotice tone="error">
            {errorMessage}
          </InlineNotice>
        ) : filteredTournaments.length === 0 ? (
          <EmptyState
            size="compact"
            icon={<Globe className="size-5 text-muted-foreground" />}
            title={t('noResults', { keyword: trimmedKeyword })}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTournaments.map((tourney) => {
              const statusKey = getNakkaTournamentStatusKey(tourney.status);
              const statusTone = getNakkaTournamentStatusTone(tourney.status);
              const statusLabel = t(`status.${statusKey}`);
              const formattedDate = formatEventDate(
                tourney.t_date,
                tourney.updateTime,
                tourney.createTime
              );

              return (
                <div
                  key={tourney.tdid}
                  role="link"
                  tabIndex={0}
                  onClick={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (target?.closest('button, a, input, select, textarea')) return;
                    router.push(`/nakka/${encodeURIComponent(tourney.tdid)}`);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const target = e.target as HTMLElement | null;
                      if (target?.closest('button, a, input, select, textarea')) return;
                      router.push(`/nakka/${encodeURIComponent(tourney.tdid)}`);
                    }
                  }}
                  className="group relative flex flex-col justify-between rounded-xl border border-border/60 bg-card p-5 gap-4 hover:border-primary/40 hover:shadow-sm transition-all shadow-xs cursor-pointer text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyId(tourney.tdid, e);
                      }}
                      title={t('copyIdTooltip')}
                      className="h-6 px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-[11px] font-mono text-muted-foreground hover:text-foreground hover:border-border gap-1 font-normal"
                    >
                      <span>{tourney.tdid}</span>
                      {copiedId === tourney.tdid ? (
                        <Check className="size-3 text-primary" />
                      ) : (
                        <Copy className="size-3 opacity-60" />
                      )}
                    </Button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <h4 className="font-bold text-sm text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                      {tourney.title}
                    </h4>

                    {formattedDate && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                        <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                        <span>{formattedDate}</span>
                      </div>
                    )}
                  </div>

                  {canImport && (
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/40">
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTournamentId(tourney.tdid);
                          setIsImportOpen(true);
                        }}
                        className="h-8 rounded-xl font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96]"
                      >
                        <Download className="size-3.5" />
                        <span>{t('import')}</span>
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CollapsibleBanner>

      {/* Whole Tournament Import Dialog */}
      {selectedTournamentId && (
        <ImportWholeNakkaTournamentDialog
          isOpen={isImportOpen}
          onClose={() => {
            setIsImportOpen(false);
            setSelectedTournamentId(null);
          }}
          initialUrlOrId={selectedTournamentId}
          onSuccess={(tournamentId) => {
            setIsImportOpen(false);
            setSelectedTournamentId(null);
            onTournamentImported?.(tournamentId);
          }}
        />
      )}
    </div>
  );
}

// ============================================================================
// Nakka Leagues Section (Standalone list with local caching)
// ============================================================================

interface NakkaLeaguesSectionProps {
  keyword?: string;
  showVenueSettingsLink?: boolean;
  canImport?: boolean;
}

export function NakkaLeaguesSection({
  keyword = '',
  showVenueSettingsLink = true,
  canImport: canImportProp,
}: NakkaLeaguesSectionProps) {
  const t = useTranslations('Dashboard.nakkaLeagues');
  const locale = useLocale();
  const { isOrganizer, isAdmin } = useUserAccess();
  const canImport = canImportProp ?? (isOrganizer || isAdmin);

  // Minimized by default
  const [isOpen, setIsOpen] = useState(false);
  const [leagues, setLeagues] = useState<NakkaPublicLeagueItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(null);

  const trimmedKeyword = keyword.trim();

  const dateFormatter = useMemo(() => {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }, [locale]);

  // Download from Nakka API
  const loadLeagues = useCallback(
    async (queryToSearch: string) => {
      const q = queryToSearch.trim();
      if (!q) {
        setLeagues([]);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const res = await searchNakkaEventsAction(q);
        if (res.error) {
          setErrorMessage(res.error);
          setLeagues([]);
        } else {
          setLeagues(res.leagues || []);
        }
      } catch {
        setErrorMessage(t('fetchError'));
      } finally {
        setIsLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    if (!trimmedKeyword) {
      setLeagues([]);
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      loadLeagues(trimmedKeyword);
    }, 350);

    return () => clearTimeout(timer);
  }, [trimmedKeyword, loadLeagues]);

  const handleCopyId = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    void copyToClipboard(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatEventDate = (updateTime?: number, createTime?: number) => {
    if (updateTime && updateTime > 0) {
      const ms = updateTime > 1e11 ? updateTime : updateTime * 1000;
      return dateFormatter.format(new Date(ms));
    }
    if (createTime && createTime > 0) {
      const ms = createTime > 1e11 ? createTime : createTime * 1000;
      return dateFormatter.format(new Date(ms));
    }
    return null;
  };

  return (
    <div className="flex flex-col">
      {/* Standalone Section Header matching standard dashboard section titles */}
      <div className="flex items-center justify-between gap-4 min-w-0 sm:h-9">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setIsOpen((prev) => !prev)}
          className="h-auto p-0 hover:bg-transparent font-normal flex items-center gap-2 shrink-0 group text-left cursor-pointer"
        >
          <Globe className="size-5 text-muted-foreground group-hover:text-foreground transition-colors" />
          <h2 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors">
            {t('title')}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-xs font-mono font-semibold text-muted-foreground">
            {leagues.length}
          </span>
          <ChevronDown
            className={cn(
              'size-4 text-muted-foreground transition-transform duration-200 group-hover:text-foreground',
              isOpen && 'rotate-180'
            )}
          />
        </Button>

        {isOpen && trimmedKeyword ? (
          <TooltipGuide content={t('refreshTooltip')}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => loadLeagues(trimmedKeyword)}
              disabled={isLoading}
              className="size-8 p-0 rounded-xl text-muted-foreground hover:text-foreground"
              aria-label={t('refreshTooltip')}
            >
              <RotateCw className={cn('size-3.5', isLoading && 'animate-spin')} />
            </Button>
          </TooltipGuide>
        ) : null}
      </div>

      {/* Standalone List Body */}
      <CollapsibleBanner open={isOpen} className={cn(isOpen && 'mt-5')}>
        {!trimmedKeyword ? (
          showVenueSettingsLink ? (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/40 bg-muted/10">
              <div className="flex items-start gap-3">
                <Globe className="size-4 text-primary shrink-0 mt-0.5" />
                <div className="flex flex-col">
                  <p className="text-xs font-semibold text-foreground">
                    {t('emptyKeywordTitle')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    {t('emptyKeywordDesc')}
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm" className="h-8 rounded-xl text-xs font-semibold shrink-0">
                <Link href="/dashboard?tab=venue">
                  <span>{t('configureKeywordBtn')}</span>
                </Link>
              </Button>
            </div>
          ) : (
            <EmptyState
              size="compact"
              icon={<Search className="size-5 text-muted-foreground" />}
              title={t('searchInvitationTitle')}
              description={t('searchInvitationDesc')}
            />
          )
        ) : isLoading ? (
          <div className="flex items-center justify-center p-8 gap-2.5 text-xs text-muted-foreground font-semibold">
            <Loader2 className="size-4 text-primary animate-spin" />
            <span>{t('loading')}</span>
          </div>
        ) : errorMessage ? (
          <InlineNotice tone="error">
            {errorMessage}
          </InlineNotice>
        ) : leagues.length === 0 ? (
          <EmptyState
            size="compact"
            icon={<Globe className="size-5 text-muted-foreground" />}
            title={t('noResults', { keyword: trimmedKeyword })}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {leagues.map((league) => {
              const formattedDate = formatEventDate(league.updateTime, league.createTime);

              return (
                <div
                  key={league.lgid}
                  className="group relative flex flex-col justify-between rounded-xl border border-border/60 bg-card p-5 gap-4 hover:border-primary/40 transition-all shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge tone="brand">{t('leagueBadge')}</StatusBadge>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={(e) => handleCopyId(league.lgid, e)}
                      title={t('copyIdTooltip')}
                      className="h-6 px-2 py-0.5 rounded-full bg-muted/30 border border-border/40 text-[11px] font-mono text-muted-foreground hover:text-foreground hover:border-border gap-1 font-normal"
                    >
                      <span>{league.lgid}</span>
                      {copiedId === league.lgid ? (
                        <Check className="size-3 text-primary" />
                      ) : (
                        <Copy className="size-3 opacity-60" />
                      )}
                    </Button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <h4 className="font-bold text-sm text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                      {league.title}
                    </h4>

                    {formattedDate && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                        <Calendar className="size-3.5 text-muted-foreground/70 shrink-0" />
                        <span>{formattedDate}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/40">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-xl border-border/60 font-semibold text-xs gap-1.5 text-foreground/80 hover:text-foreground"
                    >
                      <a
                        href={`https://nakka.com/n01/league/?id=${encodeURIComponent(
                          league.lgid
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="size-3.5" />
                        <span>{t('openInNakka')}</span>
                      </a>
                    </Button>

                    {canImport ? (
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={() => {
                          setSelectedLeagueId(league.lgid);
                          setIsImportOpen(true);
                        }}
                        className="h-8 rounded-xl font-bold text-xs gap-1.5 shadow-xs enabled:active:scale-[0.96]"
                      >
                        <Download className="size-3.5" />
                        <span>{t('import')}</span>
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CollapsibleBanner>

      <ImportWholeNakkaLeagueDialog
        isOpen={isImportOpen}
        onClose={() => {
          setIsImportOpen(false);
          setSelectedLeagueId(null);
        }}
        initialUrlOrId={selectedLeagueId || undefined}
      />
    </div>
  );
}
