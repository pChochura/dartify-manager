'use client';

import React from 'react';
import { Tv, Maximize2, Minimize2, Play, Pause, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import type { TVViewMode } from './useTvPresentation';
import type { Database } from '@/types/database';
import type { Translator } from './model';

type TournamentRow = Database['public']['Tables']['tournaments']['Row'];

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
    <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md px-6 py-2.5 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Brand & Tournament Name */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-sm shadow-primary/20">
            <Tv className="w-4 h-4 text-sky-400" />
          </div>
          <span className="text-xs font-black tracking-widest text-primary uppercase">
            DARTIFY TV
          </span>
        </div>

        <div className="h-5 w-px bg-slate-800 hidden sm:block shrink-0" />

        {/* Tournament Title */}
        <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate max-w-sm sm:max-w-md lg:max-w-xl text-white">
          {tournament.name}
        </h1>
      </div>

      {/* Center: View Switcher Tabs (when in progress) */}
      {tournament.status === 'in_progress' && (
        <div className="hidden md:flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-1 rounded-2xl shadow-inner shrink-0">
          {(['split', 'boards', 'bracket', 'queue'] as TVViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => {
                onSelectView(mode);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black tracking-wide uppercase transition-all ${
                viewMode === mode
                  ? 'bg-primary text-white shadow-md shadow-primary/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => onToggleAutoRotate()}
            title={t('autoRotate')}
            className={`h-8 rounded-xl text-xs gap-1.5 px-2.5 border-slate-800 ${
              autoRotate
                ? 'bg-primary/10 border-primary/40 text-primary'
                : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            {autoRotate ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="hidden lg:inline text-xs font-bold">
              {t('autoRotate')}
            </span>
          </Button>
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
        <div className="hidden sm:flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded-xl text-xs sm:text-sm font-mono font-black text-white shadow-inner">
          <Clock className="w-3.5 h-3.5 text-sky-400" />
          <span>{currentTime}</span>
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={onToggleFullscreen}
          className="w-8 h-8 rounded-xl border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
          title={isFullscreen ? t('exitFullscreen') : t('fullscreen')}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </Button>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
