'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Maximize, Minimize, Menu, Target } from '@/components/icons';
import { Button } from '@/components/ui/button';

interface ScorerHeaderProps {
  title: string;
  boardNumber?: number;
  tournamentName?: string;
  refereeName?: string | null;
  backHref?: string;
  onBack?: (e: React.MouseEvent) => void;
  onOpenMenu: () => void;
  onOpenBoardSwitcher?: () => void;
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
}: ScorerHeaderProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const t = useTranslations('MatchScorer');
  const tBoard = useTranslations('Tournament.boardPanel');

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
          <Link
            href={backHref}
            onClick={onBack}
            className="size-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="size-5" />
          </Link>
        ) : onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="size-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="size-5" />
          </button>
        ) : null}

        {boardNumber != null && (
          onOpenBoardSwitcher ? (
            <button
              type="button"
              onClick={onOpenBoardSwitcher}
              className="font-mono text-xs sm:text-sm font-black px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/25 text-primary shrink-0 hover:bg-primary/20 transition-all flex items-center gap-1.5 cursor-pointer"
              title={tBoard('switchBoard')}
              aria-label={tBoard('switchBoard')}
            >
              <Target className="size-3.5" />
              <span>#{boardNumber}</span>
            </button>
          ) : (
            <span className="font-mono text-xs sm:text-sm font-black px-2.5 py-0.5 rounded-lg bg-primary/10 border border-primary/25 text-primary shrink-0">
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
