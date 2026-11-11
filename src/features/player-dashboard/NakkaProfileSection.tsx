'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Globe,
  Search,
  Download,
  RotateCw,
  Trash2,
  Loader2,
  User,
  ExternalLink,
  Sparkles,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { InlineNotice } from '@/components/InlineNotice';
import { StatusBadge } from '@/components/StatusBadge';
import type { NakkaProfileSnapshot } from '@/domain/player/stats';
import type { NakkaPlayerStats } from '@/domain/integrations/nakka/types';
import { getNakkaProfileUrl } from '@/domain/integrations/nakka/mapper';
import {
  fetchNakkaPlayerStatsAction,
  importNakkaPlayerStatsAction,
  unlinkNakkaPlayerStatsAction,
} from '@/app/actions/nakka';

interface NakkaProfileSectionProps {
  initialNakkaPlayerId?: string | null;
  initialNakkaStats?: NakkaProfileSnapshot | null;
  currentNickname?: string | null;
  fullName?: string | null;
  onNicknameUpdated?: (nickname: string) => void;
  onNakkaConnectionChange?: (
    nakkaPlayerId: string | null,
    nakkaStats: NakkaProfileSnapshot | null
  ) => void;
}

export function NakkaProfileSection({
  initialNakkaPlayerId = null,
  initialNakkaStats = null,
  currentNickname = '',
  fullName = '',
  onNicknameUpdated,
  onNakkaConnectionChange,
}: NakkaProfileSectionProps) {
  const t = useTranslations('PlayerDashboard.settings');

  const suggestedName = (fullName?.trim() || currentNickname?.trim()) ?? '';
  const [nakkaInput, setNakkaInput] = useState(
    initialNakkaPlayerId ?? (!initialNakkaPlayerId ? suggestedName : '')
  );
  const [linkedId, setLinkedId] = useState<string | null>(initialNakkaPlayerId ?? null);
  const [stats, setStats] = useState<NakkaProfileSnapshot | null>(initialNakkaStats ?? null);
  const [previewStats, setPreviewStats] = useState<NakkaPlayerStats | null>(null);

  const [loadingFetch, setLoadingFetch] = useState(false);
  const [loadingImport, setLoadingImport] = useState(false);
  const [loadingUnlink, setLoadingUnlink] = useState(false);
  const [shouldImportNickname, setShouldImportNickname] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleFetch = async (queryOverride?: string) => {
    const rawQuery = typeof queryOverride === 'string' ? queryOverride : nakkaInput;
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    if (typeof queryOverride === 'string') {
      setNakkaInput(queryOverride);
    }

    setLoadingFetch(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setPreviewStats(null);

    try {
      const res = await fetchNakkaPlayerStatsAction(trimmed);
      if (res.error || !res.stats) {
        setErrorMessage(res.error || t('nakkaNotFound'));
      } else {
        setPreviewStats(res.stats);
        if (res.stats.name && res.stats.name !== currentNickname) {
          setShouldImportNickname(true);
        }
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : t('nakkaNotFound'));
    } finally {
      setLoadingFetch(false);
    }
  };

  const handleImport = async (idToImport: string) => {
    setLoadingImport(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await importNakkaPlayerStatsAction(idToImport, {
        importNickname: shouldImportNickname,
      });

      if (res.error || !res.stats) {
        setErrorMessage(res.error || 'Failed to import Nakka player stats.');
      } else {
        setStats(res.stats);
        setLinkedId(res.stats.nakkaId);
        setPreviewStats(null);
        onNakkaConnectionChange?.(res.stats.nakkaId, res.stats);
        if (res.updatedNickname && onNicknameUpdated) {
          onNicknameUpdated(res.updatedNickname);
        }
        setSuccessMessage(t('nakkaImportSuccess'));
        setTimeout(() => setSuccessMessage(null), 3500);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import Nakka player stats.');
    } finally {
      setLoadingImport(false);
    }
  };

  const handleRefresh = async () => {
    if (!linkedId) return;
    await handleImport(linkedId);
  };

  const handleUnlink = async () => {
    setLoadingUnlink(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await unlinkNakkaPlayerStatsAction();
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setLinkedId(null);
        setStats(null);
        setPreviewStats(null);
        setNakkaInput('');
        onNakkaConnectionChange?.(null, null);
        setSuccessMessage(t('nakkaUnlinkSuccess'));
        setTimeout(() => setSuccessMessage(null), 3500);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to unlink Nakka profile.');
    } finally {
      setLoadingUnlink(false);
    }
  };

  const displayStats = previewStats || stats;

  return (
    <div className="rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
      {/* 1. Header with integrated StatusBadge */}
      <div className="px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Globe className="size-5 text-primary shrink-0" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              {t('nakkaSectionTitle')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t('nakkaSectionDesc')}
            </p>
          </div>
        </div>

        {linkedId && (
          <StatusBadge tone="positive" className="shrink-0 whitespace-nowrap">
            {t('nakkaLinkedBadge', { id: linkedId })}
          </StatusBadge>
        )}
      </div>

      {/* 2. Status Notices (Inline alerts) */}
      {(errorMessage || successMessage) && (
        <div className="px-5 pt-4 sm:px-6">
          {errorMessage && <InlineNotice tone="error">{errorMessage}</InlineNotice>}
          {successMessage && <InlineNotice tone="success">{successMessage}</InlineNotice>}
        </div>
      )}

      {/* 3. Auto-detected Suggestion Strip (Divided row, no nested boxes or boxed icons) */}
      {!linkedId && suggestedName && !previewStats && (
        <div className="px-5 py-3.5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 bg-muted/[0.04]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="size-4 text-primary shrink-0" />
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {t('suggestedProfileTitle')}
                </span>
                <StatusBadge tone="brand">
                  {t('autoDetectedBadge')}
                </StatusBadge>
              </div>
              <span className="hidden sm:inline text-xs text-muted-foreground/60">•</span>
              <p className="text-xs text-muted-foreground truncate">
                {t('suggestedProfileDesc', { name: suggestedName })}
              </p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleFetch(suggestedName)}
            disabled={loadingFetch}
            className="h-8 rounded-xl px-3 text-xs font-semibold shrink-0 gap-1.5 cursor-pointer border-border/60 hover:bg-muted/30"
          >
            {loadingFetch ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>{t('fetchingNakka')}</span>
              </>
            ) : (
              <>
                <Globe className="size-3.5 text-muted-foreground" />
                <span>{t('linkSuggestedBtn', { name: suggestedName })}</span>
              </>
            )}
          </Button>
        </div>
      )}

      {/* 4. Search & Connection Input Bar */}
      <div className="p-5 sm:p-6 flex flex-col gap-2">
        <Label htmlFor="nakka-player-input" className="text-xs font-semibold text-foreground">
          {t('nakkaIdLabel')}
        </Label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Globe className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="nakka-player-input"
              value={nakkaInput}
              onChange={(e) => setNakkaInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleFetch();
                }
              }}
              placeholder={t('nakkaIdPlaceholder')}
              className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-sm font-mono"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => handleFetch()}
            disabled={loadingFetch || !nakkaInput.trim()}
            className="h-11 px-5 rounded-xl font-bold shrink-0 gap-2 cursor-pointer"
          >
            {loadingFetch ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{t('fetchingNakka')}</span>
              </>
            ) : (
              <>
                <Search className="size-4" />
                <span>{t('fetchNakkaBtn')}</span>
              </>
            )}
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          {t('nakkaIdHelp')}
        </p>
      </div>

      {/* 5. Divided Stats & Metrics Section (Dividers over nested boxes) */}
      {displayStats && (
        <div className="flex flex-col border-t border-border/40">
          {/* Identity Subheader */}
          <div className="px-5 py-3 sm:px-6 bg-muted/[0.04] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <User className="size-4 text-primary shrink-0" />
              <span className="font-bold text-sm text-foreground truncate">
                {displayStats.name}
              </span>
              {previewStats && (
                <StatusBadge tone="brand">
                  {t('previewBadge')}
                </StatusBadge>
              )}
              <a
                href={getNakkaProfileUrl(displayStats.name || displayStats.nakkaId)}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-primary transition-colors ml-1 inline-flex items-center"
                title="Open on Nakka"
              >
                <ExternalLink className="size-3" />
              </a>
            </div>

            {stats && 'importedAt' in stats && stats.importedAt && !previewStats && (
              <span className="text-[11px] text-muted-foreground font-mono">
                {t('nakkaLastUpdated', {
                  date: new Date(stats.importedAt).toLocaleDateString(),
                })}
              </span>
            )}
          </div>

          {/* Zero Online Matches Notice */}
          {previewStats && previewStats.totalMatchesWon === 0 && previewStats.threeDartAvg === 0 && (
            <div className="px-5 py-3 sm:px-6 border-t border-border/40">
              <InlineNotice tone="information">
                {t('noNakkaMatchesNotice')}
              </InlineNotice>
            </div>
          )}

          {/* Canonical Divided Metric Strip */}
          <div className="flex items-stretch divide-x divide-border/40 border-t border-b border-border/40 bg-muted/[0.02] text-center overflow-x-auto stylized-scrollbar py-4 sm:py-5">
            {/* 3-Dart Avg */}
            <div className="flex-1 min-w-[125px] sm:min-w-[140px] px-3 sm:px-4 flex flex-col items-center justify-center gap-1">
              <span className="font-mono font-black text-xl sm:text-2xl text-foreground">
                {displayStats.threeDartAvg.toFixed(2)}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-tight sm:tracking-normal text-center max-w-[130px] leading-tight">
                {t('avg3')}
              </span>
            </div>

            {/* First 9 Avg */}
            {displayStats.firstNineAvg !== undefined && (
              <div className="flex-1 min-w-[125px] sm:min-w-[140px] px-3 sm:px-4 flex flex-col items-center justify-center gap-1">
                <span className="font-mono font-black text-xl sm:text-2xl text-foreground">
                  {displayStats.firstNineAvg.toFixed(2)}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-tight sm:tracking-normal text-center max-w-[130px] leading-tight">
                  {t('first9Avg')}
                </span>
              </div>
            )}

            {/* Highest Finish */}
            {displayStats.highestFinish !== undefined && (
              <div className="flex-1 min-w-[125px] sm:min-w-[140px] px-3 sm:px-4 flex flex-col items-center justify-center gap-1">
                <span className="font-mono font-black text-xl sm:text-2xl text-primary">
                  {displayStats.highestFinish}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-tight sm:tracking-normal text-center max-w-[130px] leading-tight">
                  {t('highestFinish')}
                </span>
              </div>
            )}

            {/* 180s */}
            <div className="flex-1 min-w-[125px] sm:min-w-[140px] px-3 sm:px-4 flex flex-col items-center justify-center gap-1">
              <span className="font-mono font-black text-xl sm:text-2xl text-foreground">
                {displayStats.oneEighties}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-tight sm:tracking-normal text-center max-w-[130px] leading-tight">
                {t('oneEighties')}
              </span>
            </div>

            {/* Legs Won */}
            {displayStats.totalLegsWon !== undefined && (
              <div className="flex-1 min-w-[125px] sm:min-w-[140px] px-3 sm:px-4 flex flex-col items-center justify-center gap-1">
                <span className="font-mono font-black text-xl sm:text-2xl text-foreground">
                  {displayStats.totalLegsWon}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-tight sm:tracking-normal text-center max-w-[130px] leading-tight">
                  {t('legsWon')}
                </span>
              </div>
            )}

            {/* Matches Won */}
            {displayStats.totalMatchesWon !== undefined && (
              <div className="flex-1 min-w-[125px] sm:min-w-[140px] px-3 sm:px-4 flex flex-col items-center justify-center gap-1">
                <span className="font-mono font-black text-xl sm:text-2xl text-foreground">
                  {displayStats.totalMatchesWon}
                </span>
                <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-tight sm:tracking-normal text-center max-w-[130px] leading-tight">
                  {t('matchesWon')}
                </span>
              </div>
            )}
          </div>

          {/* Action Bar (Import / Sync Options or Refresh & Unlink) */}
          {previewStats ? (
            <div className="px-5 py-3.5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/[0.04]">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <Checkbox
                  id="update-nickname-check"
                  checked={shouldImportNickname}
                  onCheckedChange={(checked) => setShouldImportNickname(!!checked)}
                />
                <span className="text-xs text-foreground font-medium">
                  {t('updateNicknameOption', { name: previewStats.name })}
                </span>
              </label>

              <Button
                type="button"
                onClick={() => handleImport(previewStats.nakkaId)}
                disabled={loadingImport}
                className="h-9 px-4 rounded-xl font-bold gap-2 shrink-0 cursor-pointer"
              >
                {loadingImport ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>{t('importingNakka')}</span>
                  </>
                ) : (
                  <>
                    <Download className="size-4" />
                    <span>{t('importNakkaBtn')}</span>
                  </>
                )}
              </Button>
            </div>
          ) : linkedId ? (
            <div className="px-5 py-3 sm:px-6 flex items-center justify-end gap-2 bg-muted/[0.04]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={loadingImport}
                className="h-8 rounded-xl px-3 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <RotateCw className={`size-3.5 ${loadingImport ? 'animate-spin' : ''}`} />
                <span>{t('refreshNakkaBtn')}</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleUnlink}
                disabled={loadingUnlink}
                className="h-8 rounded-xl px-3 text-xs font-semibold text-destructive hover:bg-destructive/10 gap-1.5 cursor-pointer"
              >
                {loadingUnlink ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Trash2 className="size-3.5" />
                )}
                <span>{t('unlinkBtn')}</span>
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
