'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Check, Target, Layers } from '@/components/icons';

export interface DivisionBoardPickerProps {
  totalVenueBoards: number;
  selectedBoards: number[] | null; // null means Shared Pool (all venue boards)
  onChange: (boards: number[] | null) => void;
  otherDivisionsAllocations?: Array<{ divisionName: string; boards: number[] | null }>;
  disabled?: boolean;
}

export function DivisionBoardPicker({
  totalVenueBoards,
  selectedBoards,
  onChange,
  otherDivisionsAllocations = [],
  disabled = false,
}: DivisionBoardPickerProps) {
  const t = useTranslations('Tournament.divisions');

  const isShared = selectedBoards === null || selectedBoards === undefined;
  const venueBoards = Array.from({ length: Math.max(totalVenueBoards, 1) }, (_, i) => i + 1);

  const handleToggleBoard = (boardNumber: number) => {
    if (disabled) return;
    const current = selectedBoards ?? [];
    if (current.includes(boardNumber)) {
      const next = current.filter((b) => b !== boardNumber);
      onChange(next.length === 0 ? null : next);
    } else {
      onChange([...current, boardNumber].sort((a, b) => a - b));
    }
  };

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Mode Switcher: Shared Pool vs Specific Boards */}
      <div className="flex flex-wrap items-center gap-1.5 p-0 bg-transparent">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(null)}
          className={cn(
            'h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all',
            isShared
              ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
              : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
          )}
        >
          <Layers className="size-3.5 text-primary" />
          <span>{t('allBoardsShared')}</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (isShared) {
              onChange([1]); // start with board 1 as default specific selection
            }
          }}
          className={cn(
            'h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all',
            !isShared
              ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
              : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
          )}
        >
          <Target className="size-3.5 text-primary" />
          <span>{t('specificBoards')}</span>
          {!isShared && selectedBoards && (
            <span className="text-[11px] font-mono text-primary font-bold">
              ({selectedBoards.length})
            </span>
          )}
        </button>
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
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(venueBoards)}
                className="text-[11px] text-primary hover:text-primary/80 font-semibold transition-colors"
              >
                {t('selectAll')}
              </button>
              <span className="text-muted-foreground/40 text-[10px]">|</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange([])}
                className="text-[11px] text-muted-foreground hover:text-foreground transition-colors"
              >
                {t('clearAll')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {venueBoards.map((boardNum) => {
              const isSelected = selectedBoards?.includes(boardNum);
              // Find other divisions claiming this board
              const claimingDivisions = otherDivisionsAllocations.filter(
                (d) => d.boards && d.boards.includes(boardNum)
              );

              return (
                <button
                  key={boardNum}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleToggleBoard(boardNum)}
                  className={cn(
                    'h-8 min-w-10 px-2 rounded-xl text-xs font-mono font-bold flex flex-col items-center justify-center transition-all border',
                    isSelected
                      ? 'bg-card text-foreground font-bold shadow-xs border-2 border-primary ring-1 ring-primary/20 text-primary'
                      : 'bg-card/40 text-muted-foreground border-border/60 hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  <div className="flex items-center gap-1">
                    <span>#{boardNum}</span>
                    {isSelected && <Check className="size-3 text-primary stroke-[2.5]" />}
                  </div>
                  {claimingDivisions.length > 0 && !isSelected && (
                    <span className="text-[9px] font-sans font-normal text-muted-foreground/70 truncate max-w-[40px]">
                      {claimingDivisions[0].divisionName}
                    </span>
                  )}
                </button>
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
