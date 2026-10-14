'use client';

import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Layers,
  Scale,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import {
  calculateStructurePreview,
  type StructurePreview,
} from '@/domain/tournament/structure-preview';
import type { TournamentPhase } from '@/domain/tournament/phases';
import { cn } from '@/lib/utils';

interface TournamentStructureVisualizerProps {
  playerCount: number;
  boardsCount: number;
  phases: TournamentPhase[];
  baseGameMode: string;
  baseLegsToWin: number;
  tournamentHasGroupReferees?: boolean;
  t?: (key: string, values?: Record<string, string | number>) => string;
  className?: string;
  unboxed?: boolean;
  sidebar?: boolean;
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `~${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining > 0 ? `~${hours}h ${remaining}m` : `~${hours}h`;
}

export function TournamentStructureVisualizer({
  playerCount,
  boardsCount,
  phases,
  baseGameMode,
  baseLegsToWin,
  tournamentHasGroupReferees = true,
  t,
  className,
  unboxed = false,
  sidebar = false,
}: TournamentStructureVisualizerProps) {
  const preview: StructurePreview = useMemo(() => {
    return calculateStructurePreview({
      playerCount,
      boardsCount,
      phases,
      baseGameMode,
      baseLegsToWin,
      tournamentHasGroupReferees,
    });
  }, [playerCount, boardsCount, phases, baseGameMode, baseLegsToWin, tournamentHasGroupReferees]);

  const { stages, pacing, warnings } = preview;

  const translate = (key: string, fallback: string, values?: Record<string, string | number>) => {
    if (t) {
      const res = t(key, values);
      if (res && res !== key) return res;
    }
    let text = fallback;
    if (values) {
      for (const [k, v] of Object.entries(values)) {
        text = text.replace(`{${k}}`, String(v));
      }
    }
    return text;
  };

  return (
    <div className={cn("flex flex-col gap-4 rounded-2xl border border-border/50 bg-card/20 p-4 sm:p-5 shadow-xs backdrop-blur-xs", unboxed && "border-0 bg-transparent p-0 shadow-none backdrop-blur-none", className)}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary">
            <Layers className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight text-foreground">
              {translate('visualizer.title', 'Podgląd struktury turnieju')}
            </h3>
            <p className="text-xs text-muted-foreground">
              {translate('visualizer.subtitle', 'Dynamiczna kalkulacja faz, meczów i czasu trwania')}
            </p>
          </div>
        </div>

        {/* Pacing Quick Pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-background/50 px-2.5 py-1 font-mono font-medium text-foreground">
            <Target className="size-3.5 text-primary" />
            <span>
              {pacing.totalMatches} {translate('visualizer.matches', 'meczów')}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-background/50 px-2.5 py-1 font-mono font-medium text-foreground">
            <Users className="size-3.5 text-blue-400" />
            <span>
              {playerCount} {translate('visualizer.players', 'graczy')}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-background/50 px-2.5 py-1 font-mono font-medium text-foreground">
            <Layers className="size-3.5 text-amber-400" />
            <span>
              {pacing.boardsCount} {translate('visualizer.boards', 'tarcz')} ({pacing.estimatedRounds} {translate('visualizer.rounds', 'kolejek')})
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-background/50 px-2.5 py-1 font-mono font-medium text-foreground">
            <Clock className="size-3.5 text-emerald-400" />
            <span>{formatMinutes(pacing.estimatedMinutes)}</span>
          </div>
        </div>
      </div>

      {/* Warnings Banner if any */}
      {warnings.length > 0 && (
        <div className="flex flex-col gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500 dark:text-amber-400">
          {warnings.map((warning, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      )}

      {/* Stages Flow */}
      <div className="flex flex-col gap-4">
        {stages.map((stage, stageIdx) => {
          const isLastStage = stageIdx === stages.length - 1;

          return (
            <div key={stage.phaseIndex} className="flex flex-col gap-3">
              {/* Stage Card */}
              <div className="rounded-xl border border-border/40 bg-card/30 p-3.5 sm:p-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex size-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">
                      {stageIdx + 1}
                    </span>
                    <span className="font-semibold text-sm text-foreground">{stage.name}</span>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground uppercase">
                      {stage.format.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="rounded-md bg-muted/50 px-2 py-0.5 font-mono">
                      {stage.gameMode.toUpperCase()}
                    </span>
                    <span>•</span>
                    <span>{translate('visualizer.firstToLegs', `First to ${stage.legsToWin} legs`, { count: stage.legsToWin })}</span>
                    {stage.hasGroupReferees && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Scale className="size-3" />
                          <span>{translate('visualizer.groupReferees', 'Group stage refereeing')}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Groups Display */}
                {stage.groups && stage.groups.length > 0 && (
                  <div className={cn(
                    "mt-3 grid gap-2.5",
                    sidebar ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                  )}>
                    {stage.groups.map((group) => (
                      <div
                        key={group.index}
                        className="flex flex-col gap-2 rounded-lg border border-border/40 bg-muted/15 p-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">
                            {group.letter ? translate('visualizer.groupLetter', `Group ${group.letter}`, { letter: group.letter }) : group.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {group.matchesCount} {translate('visualizer.matchesShort', 'matches')}
                          </span>
                        </div>

                        {/* Visual slots */}
                        <div className="flex flex-col gap-1 text-[11px]">
                          {Array.from({ length: group.size }, (_, slotIdx) => {
                            const isQualifier = slotIdx < group.qualifiersCount;
                            return (
                              <div
                                key={slotIdx}
                                className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                                  isQualifier
                                    ? 'bg-emerald-500/10 text-emerald-400 font-medium border border-emerald-500/20'
                                    : 'bg-muted/30 text-muted-foreground'
                                }`}
                              >
                                <span>{translate('visualizer.position', `Position #${slotIdx + 1}`, { slot: slotIdx + 1 })}</span>
                                {isQualifier && (
                                  <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider">
                                    {translate('visualizer.advanceQ', `Advance Q${slotIdx + 1}`, { slot: slotIdx + 1 })}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bracket Display */}
                {stage.bracket && (
                  <div className="mt-3 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{translate('visualizer.bracketSize', `Bracket size: ${stage.bracket.bracketSize} slots`, { size: stage.bracket.bracketSize })}</span>
                      {stage.bracket.byes > 0 && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-400">
                            {translate('visualizer.byes', `${stage.bracket.byes} Byes (BYE)`, { count: stage.bracket.byes })}
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <span>{translate('visualizer.totalRounds', `${stage.bracket.totalRounds} rounds`, { count: stage.bracket.totalRounds })}</span>
                    </div>

                    <div className={cn(
                      "grid gap-2",
                      sidebar ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
                    )}>
                      {stage.bracket.rounds.map((round) => (
                        <div
                          key={round.roundNumber}
                          className="flex flex-col gap-1 rounded-lg border border-border/40 bg-muted/15 p-2 text-center"
                        >
                          <div className="flex items-center justify-center gap-1 text-xs font-semibold text-foreground">
                            {round.roundNumber === stage.bracket?.totalRounds && (
                              <Trophy className="size-3 text-amber-400" />
                            )}
                            <span className="truncate">{round.roundTitleKey ? translate('bracket.' + round.roundTitleKey, round.roundName) : round.roundName}</span>
                          </div>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {round.matchesCount} {translate('visualizer.matchesShort', 'matches')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Transition arrow to next stage */}
              {!isLastStage && (
                <div className="flex items-center justify-center gap-2 py-1 text-xs font-medium text-muted-foreground">
                  <span>{translate('visualizer.advanceToNextStage', `Advance ${stage.advancingPlayers} players to next phase`, { count: stage.advancingPlayers })}</span>
                  <ArrowRight className="size-3.5 text-primary" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
