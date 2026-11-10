'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  ArrowDownUp,
  ArrowLeft,
  Cast,
  Clock,
  Maximize2,
  Menu,
  Minimize2,
  Pause,
  Play,
  Radio,
  Tv,
  Wifi,
  WifiOff,
  X,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/StatusBadge';
import { TooltipGuide } from '@/components/ui/tooltip';
import { lockPageScroll } from '@/lib/browser/scroll-lock';
import { DartifyLogo } from '@/components/DartifyLogo';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import { useDismissOnBack } from '@/hooks/useDismissOnBack';
import { cn } from '@/lib/utils';
import type { TVViewMode, TVCompletedViewMode } from './useTvPresentation';
import type { Translator } from './model';
import type { TournamentRow } from '@/types/rows';

interface TVHeaderProps {
  t: Translator;
  tournament: TournamentRow;
  isOffline: boolean;
  viewMode: TVViewMode;
  completedViewMode?: TVCompletedViewMode;
  autoRotate: boolean;
  autoScroll?: boolean;
  isCastReceiver?: boolean;
  isCasting?: boolean;
  isCastConnecting?: boolean;
  deviceName?: string | null;
  isFullscreen: boolean;
  currentTime: string;
  hasGroups?: boolean;
  hasBracket?: boolean;
  isNakkaLive?: boolean;
  lanConnectedCount?: number;
  isIdle?: boolean;
  onSelectView: (mode: TVViewMode) => void;
  onSelectCompletedView?: (mode: TVCompletedViewMode) => void;
  onToggleAutoRotate: () => void;
  onToggleAutoScroll?: () => void;
  onToggleFullscreen: () => void;
  onOpenCast?: () => void;
  onStopCast?: () => void;
}

export function TVHeader({
  t,
  tournament,
  isOffline,
  viewMode,
  completedViewMode,
  autoRotate,
  autoScroll = true,
  isCastReceiver = false,
  isCasting = false,
  isCastConnecting = false,
  deviceName = null,
  isFullscreen,
  currentTime,
  hasGroups = false,
  hasBracket = true,
  isNakkaLive = false,
  lanConnectedCount,
  isIdle = false,
  onSelectView,
  onSelectCompletedView,
  onToggleAutoRotate,
  onToggleAutoScroll,
  onToggleFullscreen,
  onOpenCast,
  onStopCast,
}: TVHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const tNav = useTranslations('Nav');
  const tTourn = useTranslations('Tournament');

  // Close overlay on back button / swipe gesture
  useDismissOnBack({
    isOpen: mobileMenuOpen,
    onDismiss: () => setMobileMenuOpen(false),
  });

  // Close overlay on Escape and lock body scroll
  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const unlockScroll = lockPageScroll();
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unlockScroll();
    };
  }, [mobileMenuOpen]);

  const modes: TVViewMode[] = hasGroups
    ? ['split', 'boards', 'groups', 'bracket']
    : ['split', 'boards', 'bracket'];

  return (
    <>
      <header className="min-h-16 pt-safe border-b border-border/50 bg-background/80 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4 shrink-0 z-30">
        {/* Left: Brand & Tournament Name */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* Back Button to Tournaments List */}
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 px-2.5 sm:px-3 rounded-xl border-border/60 bg-card/40 hover:bg-card/70 text-foreground shrink-0"
          >
            <Link href="/tv" className="flex items-center gap-1.5" aria-label={t('backToTournaments')}>
              <ArrowLeft className="size-4 shrink-0" />
              <span className="hidden sm:inline text-xs font-bold tracking-tight">
                {t('backToTournaments')}
              </span>
            </Link>
          </Button>

          <div className="h-5 w-px bg-border/60 shrink-0" />

          <div className="flex items-center gap-2 shrink-0">
            <DartifyLogo size={32} />
            <span className="text-xs font-black tracking-widest text-foreground uppercase hidden md:inline">
              DARTIFY TV
            </span>
          </div>

          <div className="h-5 w-px bg-border/60 hidden md:block shrink-0" />

          {/* Tournament Title */}
          <h1 className="text-sm sm:text-base md:text-lg font-extrabold tracking-tight truncate max-w-[150px] sm:max-w-md lg:max-w-xl text-foreground">
            {tournament.name}
          </h1>

          {tournament.division_name && (
            <span className="hidden sm:inline-flex items-center text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg bg-primary/10 border border-primary/25 text-primary shrink-0">
              {(() => {
                const key = resolveDivisionSemanticKey(tournament.division_name);
                if (key === 'open') return tTourn('divisions.divisionOpen');
                if (key === 'women') return tTourn('divisions.divisionWomen');
                if (key === 'juniors') return tTourn('divisions.divisionJuniors');
                if (key === 'lucky_loser') return tTourn('divisions.divisionLuckyLoser');
                return tournament.division_name;
              })()}
            </span>
          )}

          {isNakkaLive && (
            <StatusBadge tone="brand" className="hidden sm:inline-flex">
              <Radio className="size-3 shrink-0" />
              {tTourn('status.nakkaLive')}
            </StatusBadge>
          )}

          {/* Current View Indicator Badge */}
          {tournament.status === 'in_progress' && (
            <span className="hidden sm:inline-flex items-center text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-xl bg-card/60 border border-border/50 text-muted-foreground shrink-0">
              {t(`views.${viewMode}`)}
            </span>
          )}
          {tournament.status === 'completed' && completedViewMode && (
            <span className="hidden sm:inline-flex items-center text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-xl bg-card/60 border border-border/50 text-muted-foreground shrink-0">
              {t(`completedViews.${completedViewMode}`)}
            </span>
          )}
        </div>

        {/* Right Controls: Max 2 options + Menu button on all screen sizes */}
        <div className={cn("flex items-center gap-2 shrink-0 transition-opacity duration-500", isIdle && "opacity-25 hover:opacity-100 focus-within:opacity-100")}>
          {/* In Cast Receiver Kiosk mode, present a clean non-interactive broadcast header */}
          {isCastReceiver ? (
            <div className="flex items-center gap-2">
              <div className="h-9 flex items-center gap-1.5 px-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs font-extrabold">
                <Tv className="size-3.5" />
                <span className="uppercase tracking-wider">
                  {t('castReceiverBadge')}
                </span>
              </div>

              {/* Offline Resiliency Status Indicator */}
              {isOffline && (
                <div
                  className="h-9 flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 px-3 rounded-xl text-amber-700 dark:text-amber-300 text-xs font-black"
                  title={t('offlineCacheTooltip')}
                >
                  <WifiOff className="size-3.5 text-amber-500 shrink-0" />
                  <span className="hidden sm:inline">{t('offlineCache')}</span>
                </div>
              )}

              {/* Clock Display */}
              <div className="h-9 flex items-center gap-2 bg-card/40 border border-border/50 px-3 rounded-xl text-xs sm:text-sm font-mono font-bold text-foreground">
                <Clock className="size-3.5 text-primary" />
                <span suppressHydrationWarning>{currentTime}</span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {/* Option 1: Fullscreen Toggle */}
              <TooltipGuide content={isFullscreen ? t('exitFullscreen') : t('fullscreen')}>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={onToggleFullscreen}
                  className="h-9 w-9 rounded-xl border-border/60 bg-card/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
                  aria-label={isFullscreen ? t('exitFullscreen') : t('fullscreen')}
                >
                  {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                </Button>
              </TooltipGuide>

              {/* Option 2: Auto-Rotate (when tournament is in progress or completed) */}
              {(tournament.status === 'in_progress' || tournament.status === 'completed') && (
                <TooltipGuide content={t('autoRotate')}>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={onToggleAutoRotate}
                    aria-label={t('autoRotate')}
                    className={`h-9 w-9 rounded-xl border-border/60 transition-colors enabled:active:scale-[0.96] ${
                      autoRotate
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : 'bg-card/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {autoRotate ? <Pause className="size-3.5" /> : <Play className="size-3.5 fill-current" />}
                  </Button>
                </TooltipGuide>
              )}

              {/* Active Casting Badge (Click to disconnect or open Cast dialog) */}
              {isCasting && onOpenCast && (
                <TooltipGuide content={t('castDialog.stopCasting')}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onStopCast || onOpenCast}
                    className="h-9 hidden md:inline-flex items-center gap-1.5 px-3 rounded-xl bg-primary/10 border border-primary/30 text-primary text-xs font-bold hover:bg-primary/15 enabled:active:scale-[0.98]"
                  >
                    <Tv className="size-3.5" />
                    <span className="truncate max-w-[140px]">
                      {t('castingActive', { device: deviceName || 'Chromecast' })}
                    </span>
                  </Button>
                </TooltipGuide>
              )}

              {/* Option 3: Cast to TV */}
              {onOpenCast && (
                <TooltipGuide
                  content={
                    isCasting
                      ? t('castingActive', { device: deviceName || 'Chromecast' })
                      : t('castToTv')
                  }
                >
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={onOpenCast}
                    aria-label={t('castToTv')}
                    className={`h-9 w-9 rounded-xl border-border/60 transition-colors enabled:active:scale-[0.96] ${
                      isCasting
                        ? 'bg-primary/15 border-primary/40 text-primary font-semibold'
                        : isCastConnecting
                        ? 'bg-primary/10 border-primary/30 text-primary'
                        : 'bg-card/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Cast className="size-4" />
                  </Button>
                </TooltipGuide>
              )}

              {/* Menu Button (Available on all screen sizes) */}
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setMobileMenuOpen(true)}
                className="h-9 w-9 rounded-xl border-border/60 bg-card/30 hover:bg-card/70 text-foreground"
                aria-label={t('tvMenu')}
              >
                <Menu className="size-4" />
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* TV Menu Sheet (All screen sizes) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop Blur */}
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity animate-in fade-in-0 duration-150"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Sliding Dialog Sheet */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('tvMenu')}
            className="fixed inset-x-3 sm:inset-x-auto sm:right-6 top-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:w-[420px] max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto rounded-3xl border border-border/60 bg-card/95 p-5 pb-6 backdrop-blur-2xl flex flex-col gap-4 animate-in fade-in-0 zoom-in-95 duration-150 z-50 select-none stylized-scrollbar"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex items-center gap-2.5 min-w-0">
                <DartifyLogo size={28} />
                <div className="flex flex-col min-w-0">
                  <span className="text-[10px] font-mono font-bold tracking-widest text-primary uppercase">
                    DARTIFY TV
                  </span>
                  <span className="text-sm font-bold text-foreground truncate max-w-[200px]">
                    {tournament.name}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileMenuOpen(false)}
                className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0 flex items-center justify-center cursor-pointer border-0"
                aria-label={tNav('closeMenu')}
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Section 1: View Modes (when in progress) */}
            {tournament.status === 'in_progress' && (
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t('viewMode')}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {modes.map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        onSelectView(mode);
                        setMobileMenuOpen(false);
                      }}
                      className={`h-11 px-3.5 rounded-xl text-xs font-bold tracking-wide flex items-center justify-between border transition-all enabled:active:scale-[0.97] ${
                        viewMode === mode
                          ? 'bg-card text-foreground font-semibold border-border/50'
                          : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      }`}
                    >
                      <span className="truncate">{t(`views.${mode}`)}</span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Section 1b: Completed View Modes (when finished) */}
            {tournament.status === 'completed' && (
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t('viewMode')}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(hasBracket
                    ? (['podium', 'winner', 'table', 'bracket'] as const)
                    : (['podium', 'winner', 'table'] as const)
                  ).map((mode) => (
                    <Button
                      key={mode}
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        onSelectCompletedView?.(mode);
                        setMobileMenuOpen(false);
                      }}
                      className={`h-11 px-3.5 rounded-xl text-xs font-bold tracking-wide flex items-center justify-between border transition-all enabled:active:scale-[0.97] ${
                        completedViewMode === mode
                          ? 'bg-card text-foreground font-semibold border-border/50'
                          : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      }`}
                    >
                      <span className="truncate">{t(`completedViews.${mode}`)}</span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Section 2: Display & Presentation Controls */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('displayControls')}
              </span>

              <div className="flex flex-col gap-2">
                {/* Auto-Rotate */}
                {(tournament.status === 'in_progress' || tournament.status === 'completed') && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onToggleAutoRotate()}
                    className={cn(
                      'h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between w-full border transition-all enabled:active:scale-[0.97]',
                      autoRotate
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      {autoRotate ? <Pause className="size-4" /> : <Play className="size-4 fill-current" />}
                      <span>{t('autoRotate')}</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-background/50 border border-border/40">
                      {autoRotate ? t('autoRotateOn') : t('autoRotateOff')}
                    </span>
                  </Button>
                )}

                {/* Auto-Scroll */}
                {onToggleAutoScroll && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onToggleAutoScroll()}
                    className={cn(
                      'h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between w-full border transition-all enabled:active:scale-[0.97]',
                      autoScroll
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <ArrowDownUp className="size-4" />
                      <span>{t('autoScroll')}</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-background/50 border border-border/40">
                      {autoScroll ? t('autoRotateOn') : t('autoRotateOff')}
                    </span>
                  </Button>
                )}

                {/* Cast to TV */}
                {onOpenCast && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenCast();
                    }}
                    className={cn(
                      'h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between w-full border transition-all enabled:active:scale-[0.97]',
                      isCasting
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : isCastConnecting
                        ? 'bg-primary/10 border-primary/30 text-primary'
                        : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <Cast className="size-4" />
                      <span>{isCasting ? deviceName || t('cast') : t('castToTv')}</span>
                    </div>
                  </Button>
                )}

                {/* Fullscreen */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onToggleFullscreen();
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between w-full border border-border/40 bg-card/30 text-muted-foreground hover:text-foreground transition-all enabled:active:scale-[0.97]"
                >
                  <div className="flex items-center gap-2.5">
                    {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                    <span>{isFullscreen ? t('exitFullscreen') : t('fullscreen')}</span>
                  </div>
                </Button>
              </div>
            </div>

            {/* Connection Status: icon and text only, no colored dots, no distracting colors */}
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-border/40 bg-card/30 text-xs text-muted-foreground">
              <div className="flex items-center gap-2 min-w-0">
                {isOffline ? (
                  <WifiOff className="size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <Wifi className="size-4 shrink-0 text-muted-foreground" />
                )}
                <span className="truncate">
                  {lanConnectedCount != null && lanConnectedCount > 0
                    ? `LAN: ${lanConnectedCount}`
                    : isOffline
                    ? t('offline')
                    : t('cloudSync')}
                </span>
              </div>
            </div>

            {/* Section 3: Status & Theme/Language Settings */}
            <div className="pt-3.5 pb-1 border-t border-border/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                <Clock className="size-3.5 text-primary" />
                <span>{currentTime}</span>
                {isOffline && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold ml-1.5">
                    {t('offline')}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <ThemeToggle />
                <LanguageSwitcher />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
