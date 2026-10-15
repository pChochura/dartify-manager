'use client';

import React, { useState } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Sliders, Eye, LayoutGrid } from 'lucide-react';
import { BoardMonitor } from '@/features/board-monitor/BoardMonitor';
import { TournamentBracket } from '@/features/tournament-bracket/TournamentBracket';
import type { TournamentPhase } from '@/domain/tournament/phases';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import { cn } from '@/lib/utils';

export type PerspectiveMode = 'organizer' | 'viewer' | 'combined';

interface TournamentPerspectiveViewProps {
  tournament: TournamentRow;
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  players: PlayerRow[];
  configuredPhases: TournamentPhase[];
}

export function TournamentPerspectiveView({
  tournament,
  initialBoards,
  initialMatches,
  players,
  configuredPhases,
}: TournamentPerspectiveViewProps) {
  const t = useTranslations('Tournament');
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const viewParam = searchParams.get('view') as PerspectiveMode | null;
  const initialMode: PerspectiveMode =
    viewParam === 'viewer'
      ? 'viewer'
      : viewParam === 'combined'
      ? 'combined'
      : 'organizer';

  const [mode, setMode] = useState<PerspectiveMode>(initialMode);

  const handleSelectMode = (newMode: PerspectiveMode) => {
    setMode(newMode);
    const params = new URLSearchParams(searchParams.toString());
    if (newMode === 'organizer') {
      params.delete('view');
    } else {
      params.set('view', newMode);
    }
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Perspective Switcher Strip (Design System Unboxed Tabs) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-4">
        <div className="flex flex-col">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('perspective')}
          </span>
          <span className="text-xs text-muted-foreground/80">
            {mode === 'organizer'
              ? t('perspectiveOrganizerDesc')
              : mode === 'viewer'
              ? t('perspectiveViewerDesc')
              : `${t('perspectiveOrganizerDesc')} • ${t('perspectiveViewerDesc')}`}
          </span>
        </div>

        <div
          className="flex items-center gap-1.5 bg-transparent border-0 p-0 self-start sm:self-auto"
          role="tablist"
          aria-label={t('perspective')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'organizer'}
            onClick={() => handleSelectMode('organizer')}
            className={cn(
              'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all cursor-pointer',
              mode === 'organizer'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
            )}
          >
            <Sliders className="size-3.5" />
            <span>{t('perspectiveOrganizer')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'viewer'}
            onClick={() => handleSelectMode('viewer')}
            className={cn(
              'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all cursor-pointer',
              mode === 'viewer'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
            )}
          >
            <Eye className="size-3.5" />
            <span>{t('perspectiveViewer')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'combined'}
            onClick={() => handleSelectMode('combined')}
            className={cn(
              'hidden md:flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all cursor-pointer',
              mode === 'combined'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
            )}
          >
            <LayoutGrid className="size-3.5" />
            <span>{t('perspectiveCombined')}</span>
          </button>
        </div>
      </div>

      {/* Perspective Views */}
      <div className="flex flex-col gap-10">
        {(mode === 'organizer' || mode === 'combined') && (
          <section aria-label={t('perspectiveOrganizer')}>
            <BoardMonitor
              tournamentId={tournament.id}
              tournamentName={tournament.name}
              initialBoards={initialBoards}
              matches={initialMatches}
              players={players}
              legsToWin={tournament.legs_to_win}
            />
          </section>
        )}

        {(mode === 'viewer' || mode === 'combined') && (
          <section aria-label={t('perspectiveViewer')}>
            <TournamentBracket
              tournamentId={tournament.id}
              tournamentStatus={tournament.status}
              legsToWin={tournament.legs_to_win}
              gameMode={tournament.game_mode}
              initialMatches={initialMatches}
              phases={configuredPhases}
              players={players}
              boards={initialBoards}
            />
          </section>
        )}
      </div>
    </div>
  );
}
