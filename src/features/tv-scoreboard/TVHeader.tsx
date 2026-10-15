'use client';

import React from 'react';
import {
  ArrowDownUp,
  Cast,
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Tv,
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
  const modes: TVViewMode[] = hasGroups
    ? ['split', 'boards', 'groups', 'bracket', 'queue']
    : ['split', 'boards', 'bracket', 'queue'];

  return (
    <header className="h-16 border-b border-border/50 bg-background/80 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Brand & Tournament Name */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <DartifyLogo size={32} />
          <span className="text-xs font-black tracking-widest text-foreground uppercase">
            DARTIFY TV
          </span>
        </div>

        <div className="h-5 w-px bg-border/60 hidden sm:block shrink-0" />

        {/* Tournament Title */}
        <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate max-w-sm sm:max-w-md lg:max-w-xl text-foreground">
          {tournament.name}
        </h1>
      </div>

      {/* Center: View Switcher Tabs (when in progress) */}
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
              <Tv className="w-3.5 h-3.5" />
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
              <Clock className="w-3.5 h-3.5 text-primary" />
              <span>{currentTime}</span>
            </div>
          </div>
        ) : (
          <>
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
                  {autoRotate ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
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
                  <ArrowDownUp className="w-3.5 h-3.5" />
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
                  <Cast className="w-3.5 h-3.5" />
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
              <Clock className="w-3.5 h-3.5 text-primary" />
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
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </Button>
            </TooltipGuide>

            <ThemeToggle />
            <LanguageSwitcher />
          </>
        )}
      </div>
    </header>
  );
}
