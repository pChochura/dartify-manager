'use client';

import React from 'react';
import { Tv, Maximize2, Minimize2, Play, Pause, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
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
  isFullscreen: boolean;
  currentTime: string;
  onSelectView: (mode: TVViewMode) => void;
  onToggleAutoRotate: () => void;
  onToggleFullscreen: () => void;
}

export function TVHeader({
  t,
  tournament,
  isOffline,
  viewMode,
  autoRotate,
  isFullscreen,
  currentTime,
  onSelectView,
  onToggleAutoRotate,
  onToggleFullscreen,
}: TVHeaderProps) {
  return (
    <header className="border-b border-border/50 bg-background/80 backdrop-blur-md px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Brand & Tournament Name */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs">
            <Tv className="w-4 h-4 text-primary" />
          </div>
          <span className="text-xs font-black tracking-widest text-primary uppercase">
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
        <div className="hidden md:flex items-center gap-1 bg-muted/30 border border-border/50 p-1 rounded-2xl shadow-xs shrink-0">
          {(['split', 'boards', 'bracket', 'queue'] as TVViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => {
                onSelectView(mode);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold tracking-wide uppercase transition-all enabled:active:scale-[0.96] ${
                viewMode === mode
                  ? 'bg-primary text-primary-foreground shadow-xs font-extrabold'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
              }`}
            >
              {t(`views.${mode}`)}
            </button>
          ))}
        </div>
      )}

      {/* Right: Auto-rotate, Clock & Fullscreen */}
      <div className="flex items-center gap-2.5 shrink-0">
        {tournament.status === 'in_progress' && (
          <TooltipGuide content={t('autoRotate')}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleAutoRotate()}
              aria-label={t('autoRotate')}
              className={`h-8 rounded-xl text-xs gap-1.5 px-2.5 border-border/60 transition-colors duration-300 enabled:active:scale-[0.96] ${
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

        {/* Offline Resiliency Status Indicator */}
        {isOffline && (
          <div
            className="flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 rounded-xl text-amber-300 text-xs font-black shadow-inner animate-pulse"
            title="Praca w trybie lokalnego bufora (Offline Resilient)"
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span className="hidden sm:inline">Offline Cache</span>
          </div>
        )}

        {/* Clock Display */}
        <div className="hidden sm:flex items-center gap-1.5 bg-card/40 border border-border/50 px-2.5 py-1 rounded-xl text-xs sm:text-sm font-mono font-bold text-foreground shadow-xs">
          <Clock className="w-3.5 h-3.5 text-primary" />
          <span>{currentTime}</span>
        </div>

        <TooltipGuide content={isFullscreen ? t('exitFullscreen') : t('fullscreen')}>
          <Button
            variant="outline"
            size="icon"
            onClick={onToggleFullscreen}
            className="w-8 h-8 rounded-xl border-border/60 bg-card/40 text-muted-foreground hover:text-foreground enabled:active:scale-[0.96]"
            aria-label={isFullscreen ? t('exitFullscreen') : t('fullscreen')}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </Button>
        </TooltipGuide>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
