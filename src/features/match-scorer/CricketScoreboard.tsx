'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Lock } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  CRICKET_TARGETS,
  type CricketTarget,
  type CricketDart,
  type CricketPlayerMarks,
  type CricketTurnResult,
  getCricketTargetStatus,
  canAddCricketDart,
} from '@/domain/match/cricket-engine';

interface CricketScoreboardProps {
  player1Name: string;
  player2Name: string;
  player1Id?: string;
  player2Id?: string;
  player1Score: number;
  player2Score: number;
  player1Marks: CricketPlayerMarks;
  player2Marks: CricketPlayerMarks;
  player1LegsWon?: number;
  player2LegsWon?: number;
  player1Mpr?: number;
  player2Mpr?: number;
  activeThrowerSlot: 1 | 2;
  previewMarksP1?: CricketPlayerMarks;
  previewMarksP2?: CricketPlayerMarks;
  previewScoreP1?: number;
  previewScoreP2?: number;
  previewResult?: CricketTurnResult | null;
  activeDarts?: CricketDart[];
  onTargetPress?: (target: CricketTarget) => void;
  canChangeStarter?: boolean;
  onSelectStarter?: (playerId: string) => void;
  isDoubles?: boolean;
  p1ActiveThrower?: string;
  p2ActiveThrower?: string;
  p1NextThrower?: string;
  p2NextThrower?: string;
  deadTargets?: Set<CricketTarget>;
  className?: string;
}

export function CricketMark({
  marks,
  isPending = false,
  className,
}: {
  marks: number;
  isPending?: boolean;
  className?: string;
}) {
  const count = Math.min(3, Math.max(0, marks));

  return (
    <div
      className={cn(
        'w-6 h-6 sm:w-7 sm:h-7 md:w-9 md:h-9 lg:w-11 lg:h-11 relative flex items-center justify-center transition-all select-none shrink-0',
        isPending && 'scale-110',
        className
      )}
      aria-label={`${count} marks`}
    >
      {count === 0 && (
        <span className="w-1.5 h-1.5 md:w-2 lg:w-2.5 rounded-full bg-muted-foreground/30" />
      )}

      {count === 1 && (
        <span
          className={cn(
            'w-4 sm:w-5 md:w-6.5 lg:w-8 h-0.5 md:h-1 lg:h-1.5 rounded-full rotate-45 transition-colors',
            isPending ? 'bg-primary' : 'bg-foreground'
          )}
        />
      )}

      {count === 2 && (
        <>
          <span
            className={cn(
              'absolute w-4 sm:w-5 md:w-6.5 lg:w-8 h-0.5 md:h-1 lg:h-1.5 rounded-full rotate-45 transition-colors',
              isPending ? 'bg-primary' : 'bg-foreground'
            )}
          />
          <span
            className={cn(
              'absolute w-4 sm:w-5 md:w-6.5 lg:w-8 h-0.5 md:h-1 lg:h-1.5 rounded-full -rotate-45 transition-colors',
              isPending ? 'bg-primary' : 'bg-foreground'
            )}
          />
        </>
      )}

      {count >= 3 && (
        <div
          className={cn(
            'w-5 h-5 sm:w-6 sm:h-6 md:w-8 md:h-8 lg:w-10 lg:h-10 rounded-full border-2 md:border-[2.5px] lg:border-3 flex items-center justify-center relative transition-colors',
            isPending
              ? 'border-primary bg-primary/10'
              : 'border-primary/80 bg-primary/5'
          )}
        >
          <span className="absolute w-3.5 sm:w-4 md:w-5.5 lg:w-7 h-0.5 md:h-1 lg:h-1.5 bg-primary rounded-full rotate-45" />
          <span className="absolute w-3.5 sm:w-4 md:w-5.5 lg:w-7 h-0.5 md:h-1 lg:h-1.5 bg-primary rounded-full -rotate-45" />
        </div>
      )}
    </div>
  );
}

export function CricketScoreboard({
  player1Name,
  player2Name,
  player1Id,
  player2Id,
  player1Score,
  player2Score,
  player1Marks,
  player2Marks,
  player1LegsWon = 0,
  player2LegsWon = 0,
  player1Mpr = 0,
  player2Mpr = 0,
  activeThrowerSlot,
  previewMarksP1,
  previewMarksP2,
  previewScoreP1,
  previewScoreP2,
  previewResult,
  activeDarts,
  onTargetPress,
  canChangeStarter = false,
  onSelectStarter,
  isDoubles = false,
  p1ActiveThrower,
  p2ActiveThrower,
  p1NextThrower,
  p2NextThrower,
  deadTargets = new Set(),
  className,
}: CricketScoreboardProps) {
  const tCricket = useTranslations('MatchScorer.cricket');
  const tScorer = useTranslations('MatchScorer');

  const displayP1Score = previewScoreP1 ?? player1Score;
  const displayP2Score = previewScoreP2 ?? player2Score;
  const displayP1Marks = previewMarksP1 ?? player1Marks;
  const displayP2Marks = previewMarksP2 ?? player2Marks;

  const pendingPointsByTarget = React.useMemo(() => {
    const map = new Map<CricketTarget, number>();
    if (!previewResult) return map;
    for (const d of previewResult.dartSummaries) {
      if (d.target !== 'miss' && d.points > 0) {
        map.set(d.target, (map.get(d.target) ?? 0) + d.points);
      }
    }
    return map;
  }, [previewResult]);

  return (
    <div
      className={cn(
        'w-full flex-1 min-h-0 flex flex-col justify-between select-none',
        className
      )}
    >
      {/* Top Hero Scoreboard: 2 Halves Spanning the Whole Width (X01 Web Chalkboard Style) */}
      <div className="w-full border-b border-border/40 grid grid-cols-2 divide-x divide-border/40 shrink-0 bg-background/70 select-none">
        {/* Player 1 Half */}
        <div
          onClick={() => {
            if (canChangeStarter && activeThrowerSlot !== 1) {
              onSelectStarter?.(player1Id ?? 'p1');
            }
          }}
          className={cn(
            'p-2.5 sm:p-4 md:p-5 border-b-2 flex flex-col justify-between relative overflow-hidden transition-colors',
            activeThrowerSlot === 1
              ? 'bg-card border-b-primary shadow-xs'
              : 'bg-transparent border-b-transparent',
            canChangeStarter && activeThrowerSlot !== 1 && 'cursor-pointer hover:bg-muted/30 active:scale-[0.99]'
          )}
        >
          {/* Top Line: Thrower Dot + Name + Legs Won */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <span
                className={cn(
                  'size-3 sm:size-3.5 md:size-4 rounded-full bg-primary shrink-0 inline-block transition-opacity',
                  activeThrowerSlot === 1 ? 'opacity-100' : 'opacity-0'
                )}
                title={activeThrowerSlot === 1 ? 'Current thrower' : undefined}
                aria-hidden={activeThrowerSlot !== 1}
              />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'text-base sm:text-xl md:text-2xl lg:text-3xl font-black truncate leading-normal py-0.5 tracking-tight',
                      activeThrowerSlot === 1 ? 'text-foreground' : 'text-foreground/80'
                    )}
                  >
                    {player1Name}
                  </span>
                </div>
                {isDoubles && (
                  <span className="text-xs sm:text-sm font-semibold truncate text-muted-foreground mt-0.5">
                    {activeThrowerSlot === 1 && p1ActiveThrower
                      ? tScorer('activeThrower', { name: p1ActiveThrower })
                      : p1NextThrower
                      ? tScorer('nextThrower', { name: p1NextThrower })
                      : null}
                  </span>
                )}
              </div>
            </div>
            <span className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-mono font-black text-foreground shrink-0">
              {player1LegsWon}
            </span>
          </div>

          {/* Huge Running Score: Readable from afar */}
          <div className="py-1 text-center relative flex items-center justify-center">
            <div
              className={cn(
                'font-mono font-black leading-none tracking-tight text-5xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl',
                activeThrowerSlot === 1 ? 'text-foreground' : 'text-foreground/85'
              )}
            >
              {displayP1Score}
            </div>
            {canChangeStarter && activeThrowerSlot !== 1 && (
              <div className="absolute bottom-0 translate-y-1/2 left-1/2 -translate-x-1/2 pointer-events-none z-10 whitespace-nowrap">
                <span className="text-xs uppercase font-mono font-bold tracking-wider text-primary border border-primary/40 rounded-full px-3 py-0.5 bg-background/90 backdrop-blur-xs shadow-xs">
                  {tScorer('tapToStart')}
                </span>
              </div>
            )}
          </div>

          {/* Bottom Line: MPR Stat */}
          <div className="flex items-baseline gap-1.5 font-mono text-xs sm:text-sm md:text-base">
            <span className="font-bold text-muted-foreground uppercase tracking-wider">
              {tCricket('mpr')}:
            </span>
            <span className="font-black text-foreground tracking-tight">
              {player1Mpr.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Player 2 Half */}
        <div
          onClick={() => {
            if (canChangeStarter && activeThrowerSlot === 1) {
              onSelectStarter?.(player2Id ?? 'p2');
            }
          }}
          className={cn(
            'p-2.5 sm:p-4 md:p-5 border-b-2 flex flex-col justify-between relative overflow-hidden transition-colors',
            activeThrowerSlot === 2
              ? 'bg-card border-b-primary shadow-xs'
              : 'bg-transparent border-b-transparent',
            canChangeStarter && activeThrowerSlot === 1 && 'cursor-pointer hover:bg-muted/30 active:scale-[0.99]'
          )}
        >
          {/* Top Line: Thrower Dot + Name + Legs Won */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <span
                className={cn(
                  'size-3 sm:size-3.5 md:size-4 rounded-full bg-primary shrink-0 inline-block transition-opacity',
                  activeThrowerSlot === 2 ? 'opacity-100' : 'opacity-0'
                )}
                title={activeThrowerSlot === 2 ? 'Current thrower' : undefined}
                aria-hidden={activeThrowerSlot !== 2}
              />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'text-base sm:text-xl md:text-2xl lg:text-3xl font-black truncate leading-normal py-0.5 tracking-tight',
                      activeThrowerSlot === 2 ? 'text-foreground' : 'text-foreground/80'
                    )}
                  >
                    {player2Name}
                  </span>
                </div>
                {isDoubles && (
                  <span className="text-xs sm:text-sm font-semibold truncate text-muted-foreground mt-0.5">
                    {activeThrowerSlot === 2 && p2ActiveThrower
                      ? tScorer('activeThrower', { name: p2ActiveThrower })
                      : p2NextThrower
                      ? tScorer('nextThrower', { name: p2NextThrower })
                      : null}
                  </span>
                )}
              </div>
            </div>
            <span className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-mono font-black text-foreground shrink-0">
              {player2LegsWon}
            </span>
          </div>

          {/* Huge Running Score: Readable from afar */}
          <div className="py-1 text-center relative flex items-center justify-center">
            <div
              className={cn(
                'font-mono font-black leading-none tracking-tight text-5xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl',
                activeThrowerSlot === 2 ? 'text-foreground' : 'text-foreground/85'
              )}
            >
              {displayP2Score}
            </div>
            {canChangeStarter && activeThrowerSlot === 1 && (
              <div className="absolute bottom-0 translate-y-1/2 left-1/2 -translate-x-1/2 pointer-events-none z-10 whitespace-nowrap">
                <span className="text-xs uppercase font-mono font-bold tracking-wider text-primary border border-primary/40 rounded-full px-3 py-0.5 bg-background/90 backdrop-blur-xs shadow-xs">
                  {tScorer('tapToStart')}
                </span>
              </div>
            )}
          </div>

          {/* Bottom Line: MPR Stat */}
          <div className="flex items-baseline gap-1.5 font-mono text-xs sm:text-sm md:text-base">
            <span className="font-bold text-muted-foreground uppercase tracking-wider">
              {tCricket('mpr')}:
            </span>
            <span className="font-black text-foreground tracking-tight">
              {player2Mpr.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Cricket Ladder: Full-Width Clean Table Rows (High Hover Contrast, Symmetrical Layout) */}
      <div className="w-full flex-1 min-h-0 flex flex-col justify-between divide-y divide-border/30 select-none overflow-hidden">
        {CRICKET_TARGETS.map((target) => {
          const status = getCricketTargetStatus(target, displayP1Marks, displayP2Marks);
          const isDead = deadTargets.has(target) || status === 'dead';
          const p1MarksCount = displayP1Marks[target] ?? 0;
          const p2MarksCount = displayP2Marks[target] ?? 0;

          const pendingPoints = pendingPointsByTarget.get(target) ?? 0;
          const p1PendingPoints = activeThrowerSlot === 1 && pendingPoints > 0 ? pendingPoints : 0;
          const p2PendingPoints = activeThrowerSlot === 2 && pendingPoints > 0 ? pendingPoints : 0;

          const p1IsPending =
            (previewMarksP1 && previewMarksP1[target] !== player1Marks[target]) ||
            p1PendingPoints > 0;
          const p2IsPending =
            (previewMarksP2 && previewMarksP2[target] !== player2Marks[target]) ||
            p2PendingPoints > 0;

          const hitsThisTurn = activeDarts
            ? activeDarts.filter((d) => d !== 'miss' && d.target === target).length
            : 0;
          const isPendingTarget = activeThrowerSlot === 1 ? p1IsPending : p2IsPending;

          const targetLabel = target === 25 ? tCricket('bull') : String(target);
          const canClickTarget = !isDead && canAddCricketDart(activeDarts ?? [], { target, multiplier: 1 });

          return (
            <Button
              key={target}
              type="button"
              variant="ghost"
              static
              disabled={!canClickTarget}
              onClick={() => canClickTarget && onTargetPress?.(target)}
              className={cn(
                'w-full flex-1 min-h-0 px-3 sm:px-6 md:px-8 lg:px-12 grid grid-cols-[1fr_80px_1fr] sm:grid-cols-[1fr_100px_1fr] md:grid-cols-[1fr_130px_1fr] lg:grid-cols-[1fr_160px_1fr] items-center hover:bg-muted/35 active:bg-muted/50 transition-none select-none cursor-pointer rounded-none border-0 shadow-none group',
                isDead && 'opacity-40 bg-muted/5 cursor-not-allowed hover:bg-muted/5',
                !isDead && !canClickTarget && 'opacity-35 cursor-not-allowed hover:bg-transparent'
              )}
            >
              {/* P1 Column Cell */}
              <div className="flex items-center justify-center gap-2 md:gap-4 lg:gap-6 min-w-0">
                <CricketMark marks={p1MarksCount} isPending={p1IsPending} />
                {activeThrowerSlot === 1 && hitsThisTurn > 0 && (
                  <span className="text-[10px] sm:text-xs font-mono font-bold text-primary px-1.5 py-0.5 rounded bg-primary/10 border border-primary/30 shrink-0">
                    ×{hitsThisTurn}
                  </span>
                )}
                {p1PendingPoints > 0 && (
                  <span className="text-xs sm:text-sm md:text-base lg:text-lg font-mono font-black text-primary animate-pulse">
                    +{p1PendingPoints}
                  </span>
                )}
              </div>

              {/* Central Target Block (Rounded pill when standalone) */}
              <div
                className={cn(
                  'h-8 sm:h-9 md:h-11 lg:h-12 px-2 sm:px-4 md:px-6 flex items-center justify-center gap-1.5 font-mono font-black text-base sm:text-lg md:text-xl lg:text-2xl border border-border/40 select-none rounded-lg md:rounded-xl group-hover:border-border/80 group-hover:bg-muted/40 transition-colors',
                  isDead
                    ? 'border-border/20 bg-muted/10 text-muted-foreground line-through'
                    : isPendingTarget
                    ? 'border-primary/60 bg-primary/10 text-primary shadow-xs'
                    : !canClickTarget
                    ? 'border-border/20 bg-muted/10 text-muted-foreground/60'
                    : 'bg-muted/20 text-foreground'
                )}
              >
                {isDead && <Lock className="w-3.5 h-3.5 md:w-4 md:h-4 text-muted-foreground shrink-0" />}
                <span>{targetLabel}</span>
              </div>

              {/* P2 Column Cell */}
              <div className="flex items-center justify-center gap-2 md:gap-4 lg:gap-6 min-w-0">
                {p2PendingPoints > 0 && (
                  <span className="text-xs sm:text-sm md:text-base lg:text-lg font-mono font-black text-primary animate-pulse">
                    +{p2PendingPoints}
                  </span>
                )}
                {activeThrowerSlot === 2 && hitsThisTurn > 0 && (
                  <span className="text-[10px] sm:text-xs font-mono font-bold text-primary px-1.5 py-0.5 rounded bg-primary/10 border border-primary/30 shrink-0">
                    ×{hitsThisTurn}
                  </span>
                )}
                <CricketMark marks={p2MarksCount} isPending={p2IsPending} />
              </div>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
