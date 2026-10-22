'use client';

import { Layers, Minus, Plus, Loader2, Check } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { Translator } from './model';
import type { MatchRow } from '@/types/rows';

interface Props {
  tModal: Translator;
  match: MatchRow;
  legsToWin: number;
  onSetLegsToWin: (val: number) => void;
  applyToAllPending: boolean;
  onSetApplyToAllPending: (val: boolean) => void;
  isSaving: boolean;
  saved: boolean;
  onSave: () => void;
}

const PRESET_LEGS = [1, 2, 3, 4, 5];

export function MatchFormatSection({
  tModal,
  match,
  legsToWin,
  onSetLegsToWin,
  applyToAllPending,
  onSetApplyToAllPending,
  isSaving,
  saved,
  onSave,
}: Props) {
  const bestOf = legsToWin * 2 - 1;
  const isMatchPending = match.status === 'pending';

  return (
    <div className="px-5 py-4 flex flex-col gap-3.5 min-w-0">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 shrink-0">
          <Layers className="size-3.5 text-primary" />
          {tModal('formatSection')}
        </span>

        <Badge
          variant="outline"
          className="font-mono text-[10px] font-bold text-foreground border-border/50 bg-card/40 px-2 py-0.5 shrink-0"
        >
          {tModal('legsToWinLabel', { bestOf })}
        </Badge>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Quick select pills and Stepper */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Stepper */}
          <div className="flex items-center h-9 rounded-xl bg-card border border-border/70 p-0.5 shadow-2xs">
            <button
              type="button"
              disabled={legsToWin <= 1 || isSaving}
              onClick={() => onSetLegsToWin(Math.max(1, legsToWin - 1))}
              className="size-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="font-mono font-bold text-xs px-2.5 min-w-[28px] text-center text-foreground">
              {legsToWin}
            </span>
            <button
              type="button"
              disabled={legsToWin >= 21 || isSaving}
              onClick={() => onSetLegsToWin(Math.min(21, legsToWin + 1))}
              className="size-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Plus className="size-3.5" />
            </button>
          </div>

          {/* Quick presets */}
          <div className="grid grid-cols-5 sm:flex items-center gap-1 flex-1 sm:flex-initial">
            {PRESET_LEGS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isSaving}
                onClick={() => onSetLegsToWin(preset)}
                className={cn(
                  'h-8 px-2.5 rounded-xl text-xs font-mono font-semibold transition-colors duration-150 border flex items-center justify-center text-center w-full sm:w-auto cursor-pointer',
                  legsToWin === preset
                    ? 'bg-card text-foreground font-bold border-border/60 shadow-xs'
                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                )}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Action button */}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isSaving}
          onClick={onSave}
          className="h-9 px-3.5 rounded-xl border-border/50 text-xs font-semibold gap-1.5 shrink-0 enabled:active:scale-[0.97] cursor-pointer"
        >
          {isSaving ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>{tModal('savingLegs')}</span>
            </>
          ) : saved ? (
            <>
              <Check className="size-3.5 text-emerald-400" />
              <span className="text-emerald-400">{tModal('legsUpdatedSuccess')}</span>
            </>
          ) : (
            <span>{tModal('saveLegsBtn')}</span>
          )}
        </Button>
      </div>

      {/* Apply to all pending matches checkbox */}
      {isMatchPending && (
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            if (!isSaving) onSetApplyToAllPending(!applyToAllPending);
          }}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              if (!isSaving) onSetApplyToAllPending(!applyToAllPending);
            }
          }}
          className="flex items-center gap-2 cursor-pointer select-none pt-0.5 text-xs text-muted-foreground hover:text-foreground transition-colors outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 rounded-lg"
        >
          <Checkbox
            checked={applyToAllPending}
            onCheckedChange={(checked) => onSetApplyToAllPending(Boolean(checked))}
            onClick={(e) => e.stopPropagation()}
            disabled={isSaving}
            tabIndex={-1}
          />
          <span>{tModal('applyToAllPendingLabel')}</span>
        </div>
      )}
    </div>
  );
}
