'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Maximize, Menu, Minimize, Target, X } from '@/components/icons';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { useDismissOnBack } from '@/hooks/useDismissOnBack';
import { lockPageScroll } from '@/lib/browser/scroll-lock';
import type { Translator } from './model';

interface IdleHeaderProps {
  boardNumber?: number | null;
  tournamentName: string;
  onLock?: () => void;
  onOpenBoardSwitcher?: () => void;
  backHref?: string;
  t: Translator;
}

export function IdleHeader({
  boardNumber,
  tournamentName,
  onOpenBoardSwitcher,
  backHref,
  t,
}: IdleHeaderProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const tNav = useTranslations('Nav');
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

  // Close overlay on back button / swipe gesture
  useDismissOnBack({
    isOpen: menuOpen,
    onDismiss: () => setMenuOpen(false),
  });

  // Handle ESC key and scroll lock for menu sheet
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const unlockScroll = lockPageScroll();
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unlockScroll();
    };
  }, [menuOpen]);

  return (
    <>
      <header className="h-14 border-b border-border/60 bg-background/75 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 select-none">
        {/* Left: Board Identification & Tournament Name */}
        <div className="flex items-center gap-2.5 min-w-0">
          {backHref && (
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="size-9 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 shrink-0"
              title={tCommon('back')}
              aria-label={tCommon('back')}
            >
              <Link href={backHref} replace>
                <ArrowLeft className="size-4 rtl:-scale-x-100" />
              </Link>
            </Button>
          )}
          {boardNumber != null && (
            onOpenBoardSwitcher ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenBoardSwitcher}
                className="font-mono text-xs sm:text-sm font-black px-2.5 py-1 h-auto rounded-lg bg-primary/10 border-primary/25 text-primary shrink-0 hover:bg-primary/20 hover:text-primary transition-all flex items-center gap-1.5 cursor-pointer"
                title={t('switchBoard')}
                aria-label={t('switchBoard')}
              >
                <Target className="size-3.5" />
                <span>#{boardNumber}</span>
              </Button>
            ) : (
              <span className="font-mono text-xs sm:text-sm font-black px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/25 text-primary shrink-0 flex items-center gap-1.5">
                <Target className="size-3.5" />
                <span>#{boardNumber}</span>
              </span>
            )
          )}
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="font-extrabold text-sm sm:text-base tracking-tight text-foreground truncate">
              {boardNumber != null ? t('boardTitle', { number: boardNumber }) : tournamentName}
            </h1>
            <span className="text-muted-foreground/40 text-xs hidden sm:inline">•</span>
            <span className="text-xs text-muted-foreground truncate max-w-[160px] sm:max-w-xs hidden sm:inline">
              {tournamentName}
            </span>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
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
            onClick={() => setMenuOpen(true)}
            className="size-9 rounded-xl border-border/50 bg-transparent hover:bg-muted/30 text-foreground"
            aria-label={tNav('openMenu')}
          >
            <Menu className="size-4" />
          </Button>
        </div>
      </header>

      {/* Menu Sheet */}
      {menuOpen && (
        <div className="fixed inset-0 z-50">
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity animate-in fade-in-0 duration-150"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label={tNav('navigation')}
            className="fixed inset-x-3 sm:inset-x-auto sm:right-6 top-3 sm:w-[380px] max-h-[calc(100vh-1.5rem)] overflow-y-auto rounded-3xl border border-border/60 bg-card/95 p-5 backdrop-blur-2xl flex flex-col gap-4 animate-in fade-in-0 zoom-in-95 duration-150 z-50 select-none stylized-scrollbar"
          >
            {/* Header: Station & Close */}
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex items-center gap-2.5">
                {boardNumber != null ? (
                  <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-primary/10 border border-primary/25 text-primary">
                    #{boardNumber}
                  </span>
                ) : (
                  <span className="font-mono text-xs font-black p-1 rounded-lg bg-primary/10 border border-primary/25 text-primary flex items-center justify-center">
                    <Target className="size-3.5" />
                  </span>
                )}
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold truncate text-foreground">
                    {boardNumber != null ? t('boardTitle', { number: boardNumber }) : tournamentName}
                  </span>
                  {boardNumber != null && (
                    <span className="text-[10px] text-muted-foreground truncate max-w-[200px]">
                      {tournamentName}
                    </span>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMenuOpen(false)}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0 shadow-none"
                aria-label={tNav('closeMenu')}
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Theme & Language Utilities */}
            <div className="pt-2 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-muted-foreground">
                  {tCommon('theme')}
                </span>
                <ThemeToggle />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-muted-foreground">
                  {tCommon('language')}
                </span>
                <LanguageSwitcher />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
