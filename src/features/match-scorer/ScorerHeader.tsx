'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Maximize, Minimize, Menu, Target } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TooltipGuide } from '@/components/ui/tooltip';

interface ScorerHeaderProps {
  title: string;
  boardNumber?: number;
  tournamentName?: string;
  refereeName?: string | null;
  backHref?: string;
  onBack?: (e: React.MouseEvent) => void;
  onOpenMenu: () => void;
  onOpenBoardSwitcher?: () => void;
  isLanConnected?: boolean;
  lanRttMs?: number | null;
  isOffline?: boolean;
}

export function ScorerHeader({
  title,
  boardNumber,
  tournamentName,
  refereeName,
  backHref,
  onBack,
  onOpenMenu,
  onOpenBoardSwitcher,
  isLanConnected,
  lanRttMs,
  isOffline,
}: ScorerHeaderProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const t = useTranslations('MatchScorer');
  const tBoard = useTranslations('Tournament.boardPanel');
  const tCommon = useTranslations('Common');

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // browser may block fullscreen request
    }
  };

  return (
    <header className="h-14 border-b border-border/60 bg-background/75 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 select-none">
      <div className="flex items-center gap-2.5 min-w-0">
        {backHref ? (
          <TooltipGuide content={tCommon('back')}>
            <Button
              asChild
              variant="outline"
              size="icon"
              className="size-9 rounded-xl border-border/50 bg-transparent hover:bg-muted/30 text-foreground shrink-0"
            >
              <Link
                href={backHref}
                onClick={onBack}
                aria-label={tCommon('back')}
              >
                <ArrowLeft className="size-4" />
              </Link>
            </Button>
          </TooltipGuide>
        ) : onBack ? (
          <TooltipGuide content={tCommon('back')}>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={onBack}
              className="size-9 rounded-xl border-border/50 bg-transparent hover:bg-muted/30 text-foreground shrink-0"
              aria-label={tCommon('back')}
            >
              <ArrowLeft className="size-4" />
            </Button>
          </TooltipGuide>
        ) : null}

        {boardNumber != null && (
          onOpenBoardSwitcher ? (
            <button
              type="button"
              onClick={onOpenBoardSwitcher}
              className="h-9 px-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs sm:text-sm font-black font-mono shrink-0 hover:bg-primary/20 transition-all flex items-center gap-1.5 cursor-pointer"
              title={tBoard('switchBoard')}
              aria-label={tBoard('switchBoard')}
            >
              <Target className="size-3.5" />
              <span>#{boardNumber}</span>
            </button>
          ) : (
            <span className="h-9 px-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs sm:text-sm font-black font-mono shrink-0 flex items-center justify-center">
              #{boardNumber}
            </span>
          )
        )}

        <div className="flex items-baseline gap-2 min-w-0">
          <h1 className="font-extrabold text-sm sm:text-base tracking-tight text-foreground truncate">
            {title}
          </h1>
          {tournamentName && (
            <>
              <span className="text-muted-foreground/40 text-xs hidden sm:inline">•</span>
              <span className="text-xs text-muted-foreground truncate max-w-[160px] sm:max-w-xs hidden sm:inline">
                {tournamentName}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {refereeName && (
          <div className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-card border border-border/60 text-xs font-semibold text-foreground shrink-0 shadow-xs">
            <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
              {t('refereeShort')}:
            </span>
            <span className="text-foreground font-black truncate max-w-[80px] sm:max-w-[140px]">
              {refereeName}
            </span>
          </div>
        )}

        {isLanConnected ? (
          <TooltipGuide content={t('lanTooltip')}>
            <div className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-primary/40 bg-primary/10 text-primary text-xs font-semibold shrink-0 cursor-default">
              <span className="size-2 rounded-full bg-primary animate-pulse" />
              <span className="font-mono text-[11px] font-bold">LAN{lanRttMs ? ` ${lanRttMs}ms` : ''}</span>
            </div>
          </TooltipGuide>
        ) : isOffline ? (
          <TooltipGuide content={t('offlineBannerDesc')}>
            <div className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive text-xs font-semibold shrink-0 cursor-default">
              <span className="size-2 rounded-full bg-destructive" />
              <span className="text-[11px] font-bold">{t('offlineStatus')}</span>
            </div>
          </TooltipGuide>
        ) : (
          <TooltipGuide content={t('cloudTooltip')}>
            <div className="flex items-center gap-1.5 h-9 px-2 rounded-xl border border-border/40 bg-muted/20 text-muted-foreground text-xs font-medium shrink-0 cursor-default">
              <span className="size-2 rounded-full bg-muted-foreground/60" />
              <span className="text-[11px] hidden sm:inline">{t('cloudRelay')}</span>
            </div>
          </TooltipGuide>
        )}

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={toggleFullscreen}
          className="size-9 rounded-xl border-border/50 bg-transparent hover:bg-muted/30 text-foreground"
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onOpenMenu}
          className="size-9 rounded-xl border-border/50 bg-transparent hover:bg-muted/30 text-foreground"
          aria-label="Menu"
        >
          <Menu className="size-4" />
        </Button>
      </div>
    </header>
  );
}
