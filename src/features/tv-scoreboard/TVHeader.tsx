'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  ArrowDownUp,
  Cast,
  Clock,
  Maximize2,
  Menu,
  Minimize2,
  Pause,
  Play,
  Tv,
  X,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { DartifyLogo } from '@/components/DartifyLogo';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TooltipGuide } from '@/components/ui/tooltip';
import type { TVViewMode } from './useTvPresentation';
import type { Translator } from './model';
import type { TournamentRow } from '@/types/rows';

interface TVHeaderProps {
  t: Translator;
  tournament: TournamentRow;
  isOffline: boolean;
  viewMode: TVViewMode;
  autoRotate: boolean;
  autoScroll?: boolean;
  isCastReceiver?: boolean;
  isCasting?: boolean;
  isCastConnecting?: boolean;
  deviceName?: string | null;
  isFullscreen: boolean;
  currentTime: string;
  hasGroups?: boolean;
  onSelectView: (mode: TVViewMode) => void;
  onToggleAutoRotate: () => void;
  onToggleAutoScroll?: () => void;
  onToggleFullscreen: () => void;
  onOpenCast?: () => void;
}

export function TVHeader({
  t,
  tournament,
  isOffline,
  viewMode,
  autoRotate,
  autoScroll = true,
  isCastReceiver = false,
  isCasting = false,
  isCastConnecting = false,
  deviceName = null,
  isFullscreen,
  currentTime,
  hasGroups = false,
  onSelectView,
  onToggleAutoRotate,
  onToggleAutoScroll,
  onToggleFullscreen,
  onOpenCast,
}: TVHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const tNav = useTranslations('Nav');

  // Close overlay on Escape and lock body scroll
  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [mobileMenuOpen]);

  const modes: TVViewMode[] = hasGroups
    ? ['split', 'boards', 'groups', 'bracket', 'queue']
    : ['split', 'boards', 'bracket', 'queue'];

  return (
    <>
      <header className="h-16 border-b border-border/50 bg-background/80 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4 shrink-0 z-30">
        {/* Left: Brand & Tournament Name */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <DartifyLogo size={32} />
            <span className="text-xs font-black tracking-widest text-foreground uppercase hidden sm:inline">
              DARTIFY TV
            </span>
          </div>

          <div className="h-5 w-px bg-border/60 hidden sm:block shrink-0" />

          {/* Tournament Title */}
          <h1 className="text-sm sm:text-base md:text-lg font-extrabold tracking-tight truncate max-w-[150px] sm:max-w-md lg:max-w-xl text-foreground">
            {tournament.name}
          </h1>
        </div>

        {/* Center: View Switcher Tabs (Desktop Only) */}
        {tournament.status === 'in_progress' && (
          <div className="h-9 hidden md:flex items-center gap-1.5 bg-transparent border-0 p-0 shrink-0">
            {modes.map((mode) => (
              <button
                key={mode}
                onClick={() => {
                  onSelectView(mode);
                }}
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold tracking-wide uppercase transition-all enabled:active:scale-[0.96] flex items-center justify-center border ${
                  viewMode === mode
                    ? 'bg-card text-foreground font-semibold shadow-xs border-border/50'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                }`}
              >
                {t(`views.${mode}`)}
              </button>
            ))}
          </div>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* In Cast Receiver Kiosk mode, present a clean distraction-free status */}
          {isCastReceiver ? (
            <div className="flex items-center gap-2">
              <div className="h-9 flex items-center gap-1.5 px-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs font-extrabold shadow-xs">
                <Tv className="size-3.5" />
                <span className="hidden sm:inline uppercase tracking-wider">{t('castReceiverBadge')}</span>
              </div>

              {/* Offline Resiliency Status Indicator */}
              {isOffline && (
                <div
                  className="h-9 flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 px-3 rounded-xl text-amber-300 text-xs font-black shadow-inner animate-pulse"
                  title="Praca w trybie lokalnego bufora (Offline Resilient)"
                >
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span className="hidden sm:inline">Offline Cache</span>
                </div>
              )}

              {/* Clock Display */}
              <div className="h-9 flex items-center gap-2 bg-card/40 border border-border/50 px-3 rounded-xl text-xs sm:text-sm font-mono font-bold text-foreground shadow-xs">
                <Clock className="size-3.5 text-primary" />
                <span>{currentTime}</span>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile controls (< md): Max 2 necessary quick options + Hamburger Menu */}
              <div className="flex md:hidden items-center gap-1.5">
                {/* Option 1: Fullscreen Toggle */}
                <Button
                  variant="outline"
                  size="icon"
                  onClick={onToggleFullscreen}
                  className="h-9 w-9 rounded-xl border-border/60 bg-card/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
                  aria-label={isFullscreen ? t('exitFullscreen') : t('fullscreen')}
                >
                  {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                </Button>

                {/* Option 2: Cast (if available) or Auto-Rotate */}
                {onOpenCast ? (
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={onOpenCast}
                    aria-label={t('castToTv')}
                    className={`h-9 w-9 rounded-xl border-border/60 transition-colors enabled:active:scale-[0.96] ${
                      isCasting
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : isCastConnecting
                        ? 'bg-primary/10 border-primary/30 text-primary animate-pulse'
                        : 'bg-card/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Cast className="size-4" />
                  </Button>
                ) : tournament.status === 'in_progress' ? (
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
                    {autoRotate ? <Play className="size-3.5 fill-current" /> : <Pause className="size-3.5" />}
                  </Button>
                ) : null}

                {/* Mobile Menu Button (Hamburger) */}
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setMobileMenuOpen(true)}
                  className="h-9 w-9 rounded-xl border-border/60 bg-card/30 hover:bg-card/70 shadow-xs text-foreground"
                  aria-label={t('tvMenu') || 'Menu'}
                >
                  <Menu className="size-4" />
                </Button>
              </div>

              {/* Desktop controls (>= md): Full inline options */}
              <div className="hidden md:flex items-center gap-2">
                {/* Auto-Rotate Toggle (when in progress) */}
                {tournament.status === 'in_progress' && (
                  <TooltipGuide content={t('autoRotate')}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToggleAutoRotate()}
                      aria-label={t('autoRotate')}
                      className={`h-9 rounded-xl text-xs gap-1.5 px-3 border-border/60 transition-colors duration-300 enabled:active:scale-[0.96] ${
                        autoRotate
                          ? 'bg-primary/15 border-primary/40 text-primary'
                          : 'bg-card/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {autoRotate ? <Play className="size-3.5 fill-current" /> : <Pause className="size-3.5" />}
                      <span className="hidden lg:inline text-xs font-bold">
                        {t('autoRotate')}
                      </span>
                    </Button>
                  </TooltipGuide>
                )}

                {/* Auto-Scroll Toggle */}
                {onToggleAutoScroll && (
                  <TooltipGuide content={autoScroll ? t('autoScrollOn') : t('autoScrollOff')}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToggleAutoScroll()}
                      aria-label={t('autoScroll')}
                      className={`h-9 rounded-xl text-xs gap-1.5 px-3 border-border/60 transition-colors duration-300 enabled:active:scale-[0.96] ${
                        autoScroll
                          ? 'bg-primary/15 border-primary/40 text-primary font-semibold'
                          : 'bg-card/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <ArrowDownUp className="size-3.5" />
                      <span className="hidden 2xl:inline text-xs font-bold">
                        {t('autoScroll')}
                      </span>
                    </Button>
                  </TooltipGuide>
                )}

                {/* Chromecast Button */}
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
                      size="sm"
                      onClick={onOpenCast}
                      aria-label={t('castToTv')}
                      className={`h-9 rounded-xl text-xs gap-1.5 px-3 border-border/60 transition-colors duration-300 enabled:active:scale-[0.96] ${
                        isCasting
                          ? 'bg-primary/15 border-primary/40 text-primary font-semibold shadow-xs'
                          : isCastConnecting
                          ? 'bg-primary/10 border-primary/30 text-primary animate-pulse'
                          : 'bg-card/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Cast className="size-3.5" />
                      <span className="hidden xl:inline text-xs font-bold">
                        {isCasting ? deviceName || t('cast') : t('cast')}
                      </span>
                      {isCasting && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />}
                    </Button>
                  </TooltipGuide>
                )}

                {/* Offline Resiliency Status Indicator */}
                {isOffline && (
                  <div
                    className="h-9 flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 px-3 rounded-xl text-amber-300 text-xs font-black shadow-inner animate-pulse"
                    title="Praca w trybie lokalnego bufora (Offline Resilient)"
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="hidden sm:inline">Offline Cache</span>
                  </div>
                )}

                {/* Clock Display */}
                <div className="h-9 hidden sm:flex items-center gap-2 bg-card/40 border border-border/50 px-3 rounded-xl text-xs sm:text-sm font-mono font-bold text-foreground shadow-xs">
                  <Clock className="size-3.5 text-primary" />
                  <span>{currentTime}</span>
                </div>

                {/* Fullscreen Toggle */}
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

                <ThemeToggle />
                <LanguageSwitcher />
              </div>
            </>
          )}
        </div>
      </header>

      {/* Mobile TV Menu Sheet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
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
            aria-label={t('tvMenu') || 'TV Menu'}
            className="fixed inset-x-3 top-3 max-h-[calc(100vh-1.5rem)] overflow-y-auto rounded-3xl border border-border/60 bg-card/95 p-5 shadow-2xl backdrop-blur-2xl flex flex-col gap-4 animate-in fade-in-0 zoom-in-95 duration-150 z-50 select-none stylized-scrollbar"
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
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(false)}
                className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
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
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        onSelectView(mode);
                        setMobileMenuOpen(false);
                      }}
                      className={`h-11 px-3.5 rounded-xl text-xs font-bold tracking-wide flex items-center justify-between border transition-all enabled:active:scale-[0.97] ${
                        viewMode === mode
                          ? 'bg-card text-foreground font-semibold shadow-xs border-border/50'
                          : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted/30'
                      }`}
                    >
                      <span className="truncate">{t(`views.${mode}`)}</span>
                      {viewMode === mode && (
                        <span className="size-2 rounded-full bg-primary shrink-0 ml-1.5" />
                      )}
                    </button>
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
                {tournament.status === 'in_progress' && (
                  <button
                    type="button"
                    onClick={() => onToggleAutoRotate()}
                    className={`h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border transition-all enabled:active:scale-[0.97] ${
                      autoRotate
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {autoRotate ? <Play className="size-4 fill-current" /> : <Pause className="size-4" />}
                      <span>{t('autoRotate')}</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-background/50 border border-border/40">
                      {autoRotate ? t('autoRotateOn') : t('autoRotateOff')}
                    </span>
                  </button>
                )}

                {/* Auto-Scroll */}
                {onToggleAutoScroll && (
                  <button
                    type="button"
                    onClick={() => onToggleAutoScroll()}
                    className={`h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border transition-all enabled:active:scale-[0.97] ${
                      autoScroll
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <ArrowDownUp className="size-4" />
                      <span>{t('autoScroll')}</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-background/50 border border-border/40">
                      {autoScroll ? t('autoRotateOn') : t('autoRotateOff')}
                    </span>
                  </button>
                )}

                {/* Cast to TV */}
                {onOpenCast && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenCast();
                    }}
                    className={`h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border transition-all enabled:active:scale-[0.97] ${
                      isCasting
                        ? 'bg-primary/15 border-primary/40 text-primary'
                        : isCastConnecting
                        ? 'bg-primary/10 border-primary/30 text-primary animate-pulse'
                        : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Cast className="size-4" />
                      <span>{isCasting ? deviceName || t('cast') : t('castToTv')}</span>
                    </div>
                    {isCasting && <span className="size-2 rounded-full bg-emerald-400" />}
                  </button>
                )}

                {/* Fullscreen */}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onToggleFullscreen();
                  }}
                  className="h-11 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border border-border/40 bg-card/30 text-muted-foreground hover:text-foreground transition-all enabled:active:scale-[0.97]"
                >
                  <div className="flex items-center gap-2.5">
                    {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                    <span>{isFullscreen ? t('exitFullscreen') : t('fullscreen')}</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Section 3: Status & Theme/Language Settings */}
            <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                <Clock className="size-3.5 text-primary" />
                <span>{currentTime}</span>
                {isOffline && (
                  <span className="text-[10px] text-amber-400 font-bold ml-1.5 animate-pulse">
                    Offline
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
