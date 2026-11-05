'use client';

import React, { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Check, Target, Layers, Lock } from '@/components/icons';
import type { AllocatedBoardInfo } from '@/components/VenueBoardSelector';

export interface DivisionBoardPickerProps {
  totalVenueBoards: number;
  selectedBoards: number[] | null; // null means Shared Pool (all venue boards)
  onChange: (boards: number[] | null) => void;
  otherDivisionsAllocations?: Array<{ divisionName: string; boards: number[] | null }>;
  allocatedBoards?: AllocatedBoardInfo[];
  disabled?: boolean;
}

export function DivisionBoardPicker({
  totalVenueBoards,
  selectedBoards,
  onChange,
  otherDivisionsAllocations = [],
  allocatedBoards = [],
  disabled = false,
}: DivisionBoardPickerProps) {
  const t = useTranslations('Tournament.divisions');

  const allocatedMap = useMemo(() => {
    const map = new Map<number, AllocatedBoardInfo>();
    allocatedBoards.forEach((b) => map.set(b.boardNumber, b));
    return map;
  }, [allocatedBoards]);

  const maxAllocated = useMemo(() => {
    return allocatedBoards.reduce((max, b) => Math.max(max, b.boardNumber), 0);
  }, [allocatedBoards]);

  const maxSelected = useMemo(() => {
    return (selectedBoards || []).reduce((max, b) => Math.max(max, b), 0);
  }, [selectedBoards]);

  const maxOther = useMemo(() => {
    return otherDivisionsAllocations.reduce((max, d) => {
      const dMax = (d.boards || []).reduce((m, b) => Math.max(m, b), 0);
      return Math.max(max, dMax);
    }, 0);
  }, [otherDivisionsAllocations]);

  const isShared = selectedBoards === null || selectedBoards === undefined;
  const totalBoardsCount = Math.max(totalVenueBoards, maxAllocated, maxSelected, maxOther, 1);
  const venueBoards = Array.from({ length: totalBoardsCount }, (_, i) => i + 1);
  const availableVenueBoards = venueBoards.filter((b) => !allocatedMap.has(b));

  const handleToggleBoard = (boardNumber: number) => {
    if (disabled || allocatedMap.has(boardNumber)) return;
    const current = selectedBoards ?? [];
    if (current.includes(boardNumber)) {
      const next = current.filter((b) => b !== boardNumber);
      onChange(next);
    } else {
      onChange([...current, boardNumber].sort((a, b) => a - b));
    }
  };

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Mode Switcher: Shared Pool vs Specific Boards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => onChange(null)}
          className={cn(
            'h-9 px-3.5 rounded-xl text-xs font-semibold gap-2 w-full',
            isShared
              ? 'bg-card text-foreground font-semibold shadow-xs border-border/60 hover:bg-card hover:text-foreground'
              : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
          )}
        >
          <Layers className="size-3.5 text-primary" />
          <span>{t('allBoardsShared')}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            if (isShared || !selectedBoards || selectedBoards.length === 0) {
              const firstFree = availableVenueBoards[0] ?? venueBoards[0] ?? 1;
              onChange([firstFree]);
            }
          }}
          className={cn(
            'h-9 px-3.5 rounded-xl text-xs font-semibold gap-2 w-full',
            !isShared
              ? 'bg-card text-foreground font-semibold shadow-xs border-border/60 hover:bg-card hover:text-foreground'
              : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
          )}
        >
          <Target className="size-3.5 text-primary" />
          <span>{t('specificBoards')}</span>
          {!isShared && selectedBoards && selectedBoards.length > 0 && (
            <span className="text-[11px] font-mono text-primary font-bold">
              ({selectedBoards.length})
            </span>
          )}
        </Button>
      </div>

      {/* Board Selector Grid / Strip (shown when specific boards are chosen) */}
      {!isShared && (
        <div className="flex flex-col gap-2 pt-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {t('assignedBoardsSummary', {
                count: selectedBoards?.length || 0,
                total: totalVenueBoards,
              })}
            </span>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || (availableVenueBoards.length === 0 && venueBoards.length === 0)}
                onClick={() => onChange(availableVenueBoards.length > 0 ? availableVenueBoards : venueBoards)}
                className="h-auto p-0 text-[11px] text-primary hover:text-primary/80 font-semibold hover:bg-transparent"
              >
                {t('selectAll')}
              </Button>
              <span className="text-muted-foreground/40 text-[10px]">|</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || !selectedBoards || selectedBoards.length === 0}
                onClick={() => onChange([])}
                className="h-auto p-0 text-[11px] text-muted-foreground hover:text-foreground hover:bg-transparent"
              >
                {t('clearAll')}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5 pt-0.5 w-full">
            {venueBoards.map((boardNum) => {
              const allocation = allocatedMap.get(boardNum);
              const isOccupied = Boolean(allocation);
              const isSelected = selectedBoards?.includes(boardNum) && !isOccupied;
              // Find other divisions claiming this board
              const claimingDivisions = otherDivisionsAllocations.filter(
                (d) => d.boards && d.boards.includes(boardNum)
              );

              return (
                <Button
                  key={boardNum}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disabled || isOccupied}
                  onClick={() => handleToggleBoard(boardNum)}
                  title={
                    isOccupied && allocation
                      ? t('boardOccupied', { number: boardNum, tournament: allocation.tournamentName })
                      : undefined
                  }
                  className={cn(
                    'h-11 w-full px-1.5 py-1 rounded-xl text-xs font-mono font-bold flex flex-col items-center justify-center gap-0.5 whitespace-normal leading-none',
                    isOccupied
                      ? 'bg-muted/10 border-dashed border-border/40 opacity-60 cursor-not-allowed text-muted-foreground'
                      : isSelected
                      ? 'bg-card text-foreground font-bold shadow-xs border-2 border-primary ring-1 ring-primary/20 text-primary'
                      : 'bg-muted/20 text-muted-foreground border-border/40 hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                  )}
                >
                  <div className="flex items-center gap-1">
                    <span>#{boardNum}</span>
                    {isOccupied ? (
                      <Lock className="size-2.5 text-amber-400 shrink-0" />
                    ) : isSelected ? (
                      <Check className="size-3 text-primary stroke-[2.5]" />
                    ) : null}
                  </div>
                  {isOccupied && allocation ? (
                    <span
                      className="text-[8px] font-sans font-medium text-amber-400/90 truncate max-w-full px-1 leading-tight text-center"
                      title={allocation.tournamentName}
                    >
                      {allocation.tournamentName}
                    </span>
                  ) : claimingDivisions.length > 0 && !isSelected ? (
                    <span
                      className="text-[9px] font-sans font-normal text-muted-foreground/80 truncate max-w-full px-1 leading-tight text-center"
                      title={claimingDivisions[0].divisionName}
                    >
                      {claimingDivisions[0].divisionName}
                    </span>
                  ) : null}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {isShared && (
        <p className="text-xs text-muted-foreground italic leading-relaxed">
          {t('sharedPoolDesc')}
        </p>
      )}
    </div>
  );
}
