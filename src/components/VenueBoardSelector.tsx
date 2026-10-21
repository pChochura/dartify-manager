'use client';

import React, { useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Flame, Lock, Tv, AlertCircle, Plus, X } from '@/components/icons';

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
  allowTemporaryBoards?: boolean;
}

export function VenueBoardSelector({
  venueBoardsCount,
  allocatedBoards,
  selectedBoardNumbers,
  onChange,
  disabled = false,
  idPrefix = 'venue-boards',
  allowTemporaryBoards = true,
}: VenueBoardSelectorProps) {
  const t = useTranslations('Tournament');

  const [extraBoards, setExtraBoards] = useState<number[]>(() => {
    return selectedBoardNumbers.filter((n) => n > venueBoardsCount);
  });

  const allocatedMap = useMemo(() => {
    const map = new Map<number, AllocatedBoardInfo>();
    allocatedBoards.forEach((b) => map.set(b.boardNumber, b));
    return map;
  }, [allocatedBoards]);

  const maxAllocated = useMemo(() => {
    return allocatedBoards.reduce((max, b) => Math.max(max, b.boardNumber), 0);
  }, [allocatedBoards]);

  const allBoardNumbers = useMemo(() => {
    const numbers = new Set<number>();
    for (let i = 1; i <= Math.max(venueBoardsCount, maxAllocated, 1); i++) {
      numbers.add(i);
    }
    extraBoards.forEach((n) => numbers.add(n));
    selectedBoardNumbers.forEach((n) => {
      if (n > venueBoardsCount) numbers.add(n);
    });
    return Array.from(numbers).sort((a, b) => a - b);
  }, [venueBoardsCount, maxAllocated, extraBoards, selectedBoardNumbers]);

  const boardItems = allBoardNumbers.map((boardNumber) => {
    const allocation = allocatedMap.get(boardNumber);
    const isAllocated = Boolean(allocation);
    const isSelected = selectedBoardNumbers.includes(boardNumber);
    const isTemporary = boardNumber > venueBoardsCount;
    return {
      boardNumber,
      isAllocated,
      allocation,
      isSelected,
      isTemporary,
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

  const handleAddTemporaryBoard = () => {
    if (disabled) return;
    const allKnown = [
      ...Array.from({ length: venueBoardsCount }, (_, i) => i + 1),
      ...allocatedBoards.map((b) => b.boardNumber),
      ...selectedBoardNumbers,
      ...extraBoards,
    ];
    const candidate = (allKnown.length > 0 ? Math.max(...allKnown) : 0) + 1;
    setExtraBoards((prev) => Array.from(new Set([...prev, candidate])).sort((a, b) => a - b));
    onChange(Array.from(new Set([...selectedBoardNumbers, candidate])).sort((a, b) => a - b));
  };

  const handleRemoveTemporaryBoard = (e: React.MouseEvent, boardNumber: number) => {
    e.stopPropagation();
    if (disabled) return;
    setExtraBoards((prev) => prev.filter((n) => n !== boardNumber));
    onChange(selectedBoardNumbers.filter((n) => n !== boardNumber));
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
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Left: Section Label with Flame icon & selection badge */}
        <div className="flex items-center gap-2 min-w-0">
          <Flame className="size-4 text-primary shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            {t('venueBoards.label')}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-muted/30 border border-border/50 text-foreground whitespace-nowrap shrink-0">
            <span>{selectedBoardNumbers.length} / {availableBoards.length}</span>
            <span className="text-[10px] font-sans font-medium text-muted-foreground uppercase tracking-tight">{t('venueBoards.availableCount')}</span>
          </span>
        </div>

        {/* Right: Quick select/clear buttons */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0 ml-auto sm:ml-0">
          <button
            type="button"
            onClick={handleSelectAllFree}
            disabled={disabled || availableBoards.length === 0 || allFreeSelected}
            className="h-7 px-2.5 rounded-lg text-xs font-semibold border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap inline-flex items-center cursor-pointer"
          >
            {t('venueBoards.selectAll')}
          </button>
          <span className="text-border/60 text-xs select-none">•</span>
          <button
            type="button"
            onClick={handleDeselectAll}
            disabled={disabled || selectedBoardNumbers.length === 0}
            className="h-7 px-2.5 rounded-lg text-xs font-semibold border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap inline-flex items-center cursor-pointer"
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
        <div className="flex items-start gap-3 p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-xs">
          <AlertCircle className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed font-medium">{t('venueBoards.noFreeBoards')}</p>
        </div>
      )}

      {/* Boards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {boardItems.map(({ boardNumber, isAllocated, allocation, isSelected, isTemporary }) => {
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
                <div className="flex items-center gap-1.5 min-w-0 pr-2">
                  <Tv className={`size-3.5 shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                  <span className="font-mono font-bold text-xs text-foreground truncate">
                    {t('venueBoards.boardNumber', { number: boardNumber })}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Remove temporary board button */}
                  {isTemporary && !isAllocated && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => handleRemoveTemporaryBoard(e, boardNumber)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          handleRemoveTemporaryBoard(e as unknown as React.MouseEvent, boardNumber);
                        }
                      }}
                      title={t('venueBoards.removeTemporary')}
                      aria-label={t('venueBoards.removeTemporary')}
                      className="size-5 rounded-full flex items-center justify-center text-muted-foreground/80 hover:text-destructive bg-muted/40 hover:bg-destructive/15 transition-colors cursor-pointer shrink-0"
                    >
                      <X className="size-3" />
                    </span>
                  )}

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
              </div>

              {/* Bottom metadata / Status badge */}
              <div className="mt-auto w-full flex items-center justify-between gap-1.5">
                {isAllocated && allocation ? (
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span
                      className="text-[10px] uppercase font-bold text-amber-400 tracking-wider truncate block"
                      title={t('venueBoards.allocatedTo', { tournament: allocation.tournamentName })}
                    >
                      {t('venueBoards.allocatedTo', { tournament: allocation.tournamentName })}
                    </span>
                  </div>
                ) : isSelected ? (
                  <span className="text-[11px] font-semibold text-primary truncate block">
                    {t('venueBoards.selected')}
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-muted-foreground truncate block">
                    {t('venueBoards.available')}
                  </span>
                )}

                {isTemporary && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-primary/10 text-primary border border-primary/20 shrink-0 leading-tight">
                    {t('venueBoards.temporaryBadge')}
                  </span>
                )}
              </div>
            </button>
          );
        })}

        {/* Add board button formatted as a matching card */}
        {allowTemporaryBoards && (
          <button
            type="button"
            disabled={disabled}
            onClick={handleAddTemporaryBoard}
            className="group relative flex flex-col justify-between p-3 rounded-xl border border-dashed border-border/60 hover:border-primary/60 bg-muted/10 hover:bg-primary/5 text-muted-foreground hover:text-foreground transition-all cursor-pointer text-left min-h-[76px]"
          >
            <div className="flex items-center justify-between w-full mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="size-5 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Plus className="size-3 stroke-[2.5]" />
                </div>
                <span className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors truncate">
                  {t('venueBoards.addTemporaryBoard')}
                </span>
              </div>
            </div>

            <div className="mt-auto w-full">
              <span className="text-[11px] font-medium text-muted-foreground group-hover:text-muted-foreground/80 truncate block">
                {t('venueBoards.temporaryBadge')}
              </span>
            </div>
          </button>
        )}
      </div>
    </div>
  );
}
