'use client';

import React, { useState, useTransition } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Sliders, Eye, Users } from '@/components/icons';
import { BoardMonitor } from '@/features/board-monitor/BoardMonitor';
import { TournamentBracket } from '@/features/tournament-bracket/TournamentBracket';
import { ManualPlayerManager } from '@/features/roster-manager/ManualPlayerManager';
import { parseRegistrationFieldsJson } from '@/domain/tournament/registration-fields';
import type { TournamentPhase } from '@/domain/tournament/phases';
import type { BoardDispatchMode } from '@/domain/tournament/board-allocation';
import type { BoardRow, MatchRow, PlayerRow, TournamentRow } from '@/types/rows';
import { cn } from '@/lib/utils';

export type PerspectiveMode = 'organizer' | 'viewer' | 'roster';

interface TournamentPerspectiveViewProps {
  tournament: TournamentRow;
  initialBoards: BoardRow[];
  initialMatches: MatchRow[];
  players: PlayerRow[];
  archivedPlayers?: PlayerRow[];
  configuredPhases: TournamentPhase[];
}

export function TournamentPerspectiveView({
  tournament,
  initialBoards,
  initialMatches,
  players,
  archivedPlayers,
  configuredPhases,
}: TournamentPerspectiveViewProps) {
  const t = useTranslations('Tournament');
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const viewParam = searchParams.get('view') as PerspectiveMode | null;
  const initialMode: PerspectiveMode = viewParam === 'viewer' || viewParam === 'roster' ? viewParam : 'organizer';

  const [mode, setMode] = useState<PerspectiveMode>(initialMode);
  const [isPending, startTransition] = useTransition();

  const handleSelectMode = (newMode: PerspectiveMode) => {
    if (newMode === mode) return;
    startTransition(() => {
      setMode(newMode);
      const params = new URLSearchParams(searchParams.toString());
      if (newMode === 'organizer') {
        params.delete('view');
      } else {
        params.set('view', newMode);
      }
      const query = params.toString();
      router.replace(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
    });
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
              : t('roster.perspectiveRosterDesc')}
          </span>
        </div>

        <div
          className="flex items-center gap-1.5 bg-transparent border-0 p-0 self-start sm:self-auto max-w-full overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label={t('perspective')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'organizer'}
            onClick={() => handleSelectMode('organizer')}
            className={cn(
              'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap',
              mode === 'organizer'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
            )}
          >
            <Sliders className="size-3.5 shrink-0" />
            <span>{t('perspectiveOrganizer')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'viewer'}
            onClick={() => handleSelectMode('viewer')}
            className={cn(
              'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap',
              mode === 'viewer'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
            )}
          >
            <Eye className="size-3.5 shrink-0" />
            <span>{t('perspectiveViewer')}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'roster'}
            onClick={() => handleSelectMode('roster')}
            className={cn(
              'flex items-center gap-2 h-9 px-3.5 text-xs font-semibold rounded-xl transition-all cursor-pointer shrink-0 whitespace-nowrap',
              mode === 'roster'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
            )}
          >
            <Users className="size-3.5 shrink-0" />
            <span>{t('roster.tabTitle')}</span>
          </button>
        </div>
      </div>

      {/* Perspective Views */}
      <div className="relative">
        {isPending && (
          <div className="absolute -top-4 left-0 right-0 h-0.5 bg-primary/20 overflow-hidden z-10">
            <div className="h-full bg-primary animate-pulse w-full" />
          </div>
        )}

        <div
          key={mode}
          className={cn(
            "flex flex-col gap-10 motion-safe:animate-in motion-safe:fade-in-50 motion-safe:duration-200 transition-opacity",
            isPending && "opacity-70"
          )}
        >
          {mode === 'organizer' && (
            <section aria-label={t('perspectiveOrganizer')}>
              <BoardMonitor
                tournamentId={tournament.id}
                tournamentName={tournament.name}
                tournamentPassword={tournament.password}
                tournamentStatus={tournament.status}
                gameMode={tournament.game_mode}
                phases={configuredPhases}
                initialBoards={initialBoards}
                matches={initialMatches}
                players={players}
                legsToWin={tournament.legs_to_win}
                initialAutoAssignBoards={tournament.auto_assign_boards ?? true}
                initialBoardDispatchMode={(tournament.board_dispatch_mode as BoardDispatchMode) ?? 'dynamic'}
              />
            </section>
          )}

          {mode === 'viewer' && (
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

          {mode === 'roster' && (
            <section aria-label={t('roster.tabTitle')}>
              <ManualPlayerManager
                tournamentId={tournament.id}
                players={players}
                archivedPlayers={archivedPlayers}
                maxPlayers={tournament.max_players}
                isOpen={tournament.status === 'open'}
                tournamentStatus={tournament.status}
                registrationFields={parseRegistrationFieldsJson(tournament.registration_fields)}
              />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
