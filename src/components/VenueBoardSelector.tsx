'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Check, Flame, Lock, Tv, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface AllocatedBoardInfo {
  boardNumber: number;
  tournamentId: string;
  tournamentName: string;
  tournamentStatus?: string;
}

export interface VenueBoardSelectorProps {
  venueBoardsCount: number;
  allocatedBoards: AllocatedBoardInfo[];
  selectedBoardNumbers: number[];
  onChange: (selected: number[]) => void;
  disabled?: boolean;
  idPrefix?: string;
}

export function VenueBoardSelector({
  venueBoardsCount,
  allocatedBoards,
  selectedBoardNumbers,
  onChange,
  disabled = false,
  idPrefix = 'venue-boards',
}: VenueBoardSelectorProps) {
  const t = useTranslations('Tournament');

  const allocatedMap = new Map<number, AllocatedBoardInfo>();
  allocatedBoards.forEach((b) => allocatedMap.set(b.boardNumber, b));

  const maxAllocated = allocatedBoards.reduce((max, b) => Math.max(max, b.boardNumber), 0);
  const totalBoards = Math.max(venueBoardsCount, maxAllocated, 1);

  const boardItems = Array.from({ length: totalBoards }, (_, idx) => {
    const boardNumber = idx + 1;
    const allocation = allocatedMap.get(boardNumber);
    const isAllocated = Boolean(allocation);
    const isSelected = selectedBoardNumbers.includes(boardNumber);
    return {
      boardNumber,
      isAllocated,
      allocation,
      isSelected,
    };
  });

  const availableBoards = boardItems.filter((b) => !b.isAllocated);
  const allFreeSelected = availableBoards.length > 0 && availableBoards.every((b) => b.isSelected);

  const handleToggleBoard = (boardNumber: number, isAllocated: boolean) => {
    if (disabled || isAllocated) return;
    if (selectedBoardNumbers.includes(boardNumber)) {
      onChange(selectedBoardNumbers.filter((n) => n !== boardNumber));
    } else {
      onChange([...selectedBoardNumbers, boardNumber].sort((a, b) => a - b));
    }
  };

  const handleSelectAllFree = () => {
    if (disabled) return;
    onChange(availableBoards.map((b) => b.boardNumber));
  };

  const handleDeselectAll = () => {
    if (disabled) return;
    onChange([]);
  };

  return (
    <div className="flex flex-col gap-3.5 w-full">
      {/* Hidden Form Inputs for automatic FormData serialization */}
      <input type="hidden" name="boards_count" value={selectedBoardNumbers.length} />
      <input type="hidden" name="board_numbers" value={JSON.stringify(selectedBoardNumbers)} />

      {/* Header with Title and Fast Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Flame className="size-4 text-primary shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('venueBoards.label')}
          </span>
          <Badge variant="outline" className="font-mono text-[11px] font-bold border-border/60">
            {selectedBoardNumbers.length} / {availableBoards.length} {t('venueBoards.available')}
          </Badge>
        </div>

        {/* Quick select/clear buttons */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleSelectAllFree}
            disabled={disabled || availableBoards.length === 0 || allFreeSelected}
            className="h-7 px-2.5 rounded-lg text-xs font-semibold border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t('venueBoards.selectAll')}
          </button>
          <span className="text-border/60">•</span>
          <button
            type="button"
            onClick={handleDeselectAll}
            disabled={disabled || selectedBoardNumbers.length === 0}
            className="h-7 px-2.5 rounded-lg text-xs font-semibold border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t('venueBoards.deselectAll')}
          </button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">
        {t('venueBoards.desc')}
      </p>

      {/* Warning when 0 free boards exist */}
      {availableBoards.length === 0 && (
        <div className="flex items-start gap-3 p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-200 text-xs">
          <AlertCircle className="size-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{t('venueBoards.noFreeBoards')}</p>
        </div>
      )}

      {/* Boards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {boardItems.map(({ boardNumber, isAllocated, allocation, isSelected }) => {
          return (
            <button
              key={boardNumber}
              id={`${idPrefix}-board-${boardNumber}`}
              type="button"
              disabled={disabled || isAllocated}
              onClick={() => handleToggleBoard(boardNumber, isAllocated)}
              className={`group relative flex flex-col justify-between p-3 rounded-xl border text-left transition-all ${
                isAllocated
                  ? 'bg-muted/5 border-dashed border-border/40 opacity-70 cursor-not-allowed'
                  : isSelected
                  ? 'bg-card text-foreground border-primary shadow-xs ring-1 ring-primary/40'
                  : 'bg-muted/10 border-border/40 text-muted-foreground hover:bg-muted/20 hover:text-foreground hover:border-border/80 cursor-pointer'
              }`}
            >
              {/* Top row: Board number & custom round indicator */}
              <div className="flex items-center justify-between w-full mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Tv className={`size-3.5 shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                  <span className="font-mono font-bold text-xs text-foreground truncate">
                    {t('venueBoards.boardNumber', { number: boardNumber })}
                  </span>
                </div>

                {/* Circular indicator matching Dartify design system */}
                <div
                  className={`size-5 rounded-full flex items-center justify-center shrink-0 border transition-all ${
                    isAllocated
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                      : isSelected
                      ? 'border-primary bg-primary text-primary-foreground font-bold shadow-xs'
                      : 'border-border/60 bg-transparent group-hover:border-foreground/60'
                  }`}
                >
                  {isAllocated ? (
                    <Lock className="size-2.5" />
                  ) : isSelected ? (
                    <Check className="size-3 stroke-[3]" />
                  ) : null}
                </div>
              </div>

              {/* Bottom metadata / Status badge */}
              <div className="mt-auto w-full pt-1.5 border-t border-border/20">
                {isAllocated && allocation ? (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                      {t('venueBoards.allocatedTo', { tournament: allocation.tournamentName })}
                    </span>
                  </div>
                ) : isSelected ? (
                  <span className="text-[11px] font-semibold text-primary">
                    {t('venueBoards.selected')}
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t('venueBoards.available')}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
