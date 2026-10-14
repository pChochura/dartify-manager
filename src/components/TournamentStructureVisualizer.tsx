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
    <div className={cn("flex flex-col gap-5 rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-4 sm:p-5 shadow-xs", className)}>
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary shadow-xs">
          <Layers className="size-4" />
        </div>
        <div className="flex flex-col">
          <h3 className="text-sm font-bold tracking-tight text-foreground">
            {translate('visualizer.title', 'Podgląd struktury turnieju')}
          </h3>
          <p className="text-xs text-muted-foreground">
            {translate('visualizer.subtitle', 'Dynamiczna kalkulacja faz, meczów i czasu trwania')}
          </p>
        </div>
      </div>

      {/* Pacing Quick Metrics - Single Divided Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/40 border-y border-border/40 py-2.5">
        <div className="flex flex-col items-center justify-center text-center p-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Target className="size-3.5 text-primary" />
            <span>{translate('visualizer.matches', 'meczów')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">{pacing.totalMatches}</span>
        </div>

        <div className="flex flex-col items-center justify-center text-center p-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="size-3.5 text-blue-400" />
            <span>{translate('visualizer.players', 'graczy')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">{playerCount}</span>
        </div>

        <div className="flex flex-col items-center justify-center text-center p-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Layers className="size-3.5 text-amber-400" />
            <span>{translate('visualizer.boards', 'tarcz')}</span>
          </div>
          <div className="flex items-baseline gap-1 font-mono">
            <span className="text-base sm:text-lg font-bold tabular-nums text-foreground">{pacing.boardsCount}</span>
            <span className="text-[11px] text-muted-foreground">({pacing.estimatedRounds} {translate('visualizer.rounds', 'kolejek')})</span>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center text-center p-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3.5 text-emerald-400" />
            <span>{translate('visualizer.duration', 'czas')}</span>
          </div>
          <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">{formatMinutes(pacing.estimatedMinutes)}</span>
        </div>
      </div>

      {/* Warnings Banner if any */}
      {warnings.length > 0 && (
        <div className="flex flex-col gap-1.5 border-y border-amber-500/30 bg-amber-500/10 py-2.5 px-3 text-xs text-amber-500 dark:text-amber-400">
          {warnings.map((warning, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      )}

      {/* Stages Flow - Divided sections without nested card boxes */}
      <div className="flex flex-col gap-6">
        {stages.map((stage, stageIdx) => {
          const isLastStage = stageIdx === stages.length - 1;

          return (
            <div key={stage.phaseIndex} className="flex flex-col gap-3">
              {/* Stage Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex size-5 items-center justify-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">
                    {stageIdx + 1}
                  </span>
                  <span className="font-bold text-sm text-foreground">{stage.name}</span>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground uppercase">
                    {stage.format.replace('_', ' ')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                    {stage.gameMode.toUpperCase()}
                  </span>
                  <span>•</span>
                  <span>{translate('visualizer.firstToLegs', `First to ${stage.legsToWin} legs`, { count: stage.legsToWin })}</span>
                  {stage.hasGroupReferees && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <Scale className="size-3" />
                        <span>{translate('visualizer.groupReferees', 'Group stage refereeing')}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Groups Display - Divided without nested boxes */}
              {stage.groups && stage.groups.length > 0 && (
                <div className={cn(
                  "grid gap-4",
                  sidebar ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
                )}>
                  {stage.groups.map((group) => (
                    <div key={group.index} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs pb-1 border-b border-border/40">
                        <span className="font-bold text-foreground">
                          {group.letter ? translate('visualizer.groupLetter', `Group ${group.letter}`, { letter: group.letter }) : group.name}
                        </span>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {group.matchesCount} {translate('visualizer.matchesShort', 'matches')}
                        </span>
                      </div>

                      {/* Visual slots list with dividers */}
                      <div className="divide-y divide-border/20">
                        {Array.from({ length: group.size }, (_, slotIdx) => {
                          const isQualifier = slotIdx < group.qualifiersCount;
                          return (
                            <div
                              key={slotIdx}
                              className="flex items-center justify-between py-1 text-xs"
                            >
                              <span className={cn(
                                "flex items-center gap-1.5",
                                isQualifier ? "text-foreground font-medium" : "text-muted-foreground"
                              )}>
                                <span className={cn(
                                  "size-1.5 rounded-full shrink-0",
                                  isQualifier ? "bg-emerald-400" : "bg-muted-foreground/30"
                                )} />
                                <span>{translate('visualizer.position', `Position #${slotIdx + 1}`, { slot: slotIdx + 1 })}</span>
                              </span>
                              {isQualifier ? (
                                <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider font-mono">
                                  {translate('visualizer.advanceQ', `Advance Q${slotIdx + 1}`, { slot: slotIdx + 1 })}
                                </span>
                              ) : (
                                <span className="text-[10px] text-muted-foreground/40 font-mono">—</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Bracket Display - Single Divided Strip */}
              {stage.bracket && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{translate('visualizer.bracketSize', `Bracket size: ${stage.bracket.bracketSize} slots`, { size: stage.bracket.bracketSize })}</span>
                    {stage.bracket.byes > 0 && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                          {translate('visualizer.byes', `${stage.bracket.byes} Byes (BYE)`, { count: stage.bracket.byes })}
                        </span>
                      </>
                    )}
                    <span>•</span>
                    <span>{translate('visualizer.totalRounds', `${stage.bracket.totalRounds} rounds`, { count: stage.bracket.totalRounds })}</span>
                  </div>

                  {/* Divided Rounds Strip */}
                  <div className={cn(
                    "grid divide-x divide-border/40 border-y border-border/40 py-2",
                    sidebar ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
                  )}>
                    {stage.bracket.rounds.map((round) => (
                      <div
                        key={round.roundNumber}
                        className="flex flex-col items-center justify-center text-center px-2 py-1 min-w-0"
                      >
                        <div className="flex items-center justify-center gap-1 text-xs font-semibold text-foreground truncate max-w-full">
                          {round.roundNumber === stage.bracket?.totalRounds && (
                            <Trophy className="size-3 text-amber-400 shrink-0" />
                          )}
                          <span className="truncate">
                            {round.roundTitleKey ? translate('bracket.' + round.roundTitleKey, round.roundName) : round.roundName}
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground font-mono">
                          {round.matchesCount} {translate('visualizer.matchesShort', 'matches')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Transition arrow to next stage */}
              {!isLastStage && (
                <div className="flex items-center justify-center gap-2 py-2 text-xs font-medium text-muted-foreground border-t border-dashed border-border/40">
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
