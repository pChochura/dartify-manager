'use client';

import { AlertCircle, ClipboardList, Loader2, Plus, UserPlus, X } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { BulkNameAnalysis } from '@/domain/tournament/roster';
import type { Translator } from './model';

interface Props {
  t: Translator;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isFull: boolean;
  maxPlayers: number;
  remainingSlots: number;
  text: string;
  onTextChange: (text: string) => void;
  analysis: BulkNameAnalysis;
  error: string | null;
  isAdding: boolean;
  onSubmit: () => void;
  trigger?: React.ReactNode;
}

/** Paste-a-list dialog with live validation of the entered nicknames. */
export function BulkAddDialog({
  t,
  open,
  onOpenChange,
  isFull,
  maxPlayers,
  remainingSlots,
  text,
  onTextChange,
  analysis,
  error,
  isAdding,
  onSubmit,
  trigger,
}: Props) {
  const { uniqueNames, hasInternalDuplicates, conflictsWithExisting, exceedsCapacity, willReachLimit } = analysis;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {trigger || (
          <Button 
            type="button"
            variant="outline" 
            size="sm" 
            disabled={isFull}
            className="h-9 px-3 rounded-xl gap-1.5 text-xs font-semibold border-border/60 hover:bg-muted/40 enabled:active:scale-[0.96] shrink-0"
            title={t('playersManagement.bulkAdd')}
          >
            <ClipboardList className="size-3.5 text-muted-foreground" />
            <span className="hidden sm:inline">{t('playersManagement.bulkAdd')}</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-w-md w-full rounded-2xl sm:rounded-3xl border border-border/50 bg-card/40 backdrop-blur-xl shadow-2xl p-0 overflow-hidden flex flex-col min-h-0"
      >
        {/* Divided Header */}
        <div className="px-5 py-4 border-b border-border/40 bg-muted/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <UserPlus className="size-5 text-muted-foreground shrink-0" />
            <DialogTitle className="font-extrabold text-base sm:text-lg text-foreground tracking-tight truncate">
              {t('playersManagement.bulkAddTitle')}
            </DialogTitle>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            aria-label={t('playersManagement.cancel') || 'Anuluj'}
            className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="size-5" />
          </Button>
        </div>

        <div className="p-5 flex flex-col gap-3 min-w-0 w-full overflow-y-auto max-h-[70vh]">
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed -mt-1">
            {t('playersManagement.bulkAddDesc')}
          </DialogDescription>

          <Textarea
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder={t('playersManagement.bulkAddPlaceholder')}
            rows={6}
            className={`font-mono text-base sm:text-sm leading-relaxed w-full min-w-0 rounded-xl bg-background/60 transition-colors ${
              willReachLimit
                ? 'border-amber-500/80 focus-visible:ring-amber-500/30'
                : exceedsCapacity
                ? 'border-destructive/80'
                : 'border-border/60'
            }`}
          />

          {/* Live Preview Info */}
          {uniqueNames.length > 0 && (
            <div className="flex flex-col gap-1.5 text-xs min-w-0 w-full">
              <div className="flex items-center justify-between text-muted-foreground px-1 min-w-0 gap-2 font-mono text-[11px]">
                <span className="truncate">{t('playersManagement.bulkAddCount', { count: uniqueNames.length })}</span>
                <span className="shrink-0">{t('playersManagement.slotsRemaining', { count: remainingSlots })}</span>
              </div>

              {willReachLimit && !exceedsCapacity && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2 min-w-0">
                  <AlertCircle className="size-4 shrink-0" />
                  <span className="min-w-0 break-words">
                    {t('playersManagement.willReachLimitNotice', { count: uniqueNames.length, max: maxPlayers }) ||
                      `Ta lista zapełni turniej do maksymalnego limitu (${uniqueNames.length} z ${maxPlayers}).`}
                  </span>
                </div>
              )}

              {hasInternalDuplicates && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2 min-w-0">
                  <AlertCircle className="size-4 shrink-0" />
                  <span className="min-w-0 break-words">{t('playersManagement.duplicateInList')}</span>
                </div>
              )}

              {conflictsWithExisting.length > 0 && (
                <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2 min-w-0">
                  <AlertCircle className="size-4 shrink-0" />
                  <span className="min-w-0 break-words">{t('playersManagement.nicknameTaken', { name: conflictsWithExisting.join(', ') })}</span>
                </div>
              )}

              {exceedsCapacity && (
                <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{t('playersManagement.capacityReached', { max: maxPlayers })}</span>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Divided Footer */}
        <div className="px-5 py-3.5 border-t border-border/40 bg-muted/5 flex items-center justify-end gap-2.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold"
          >
            {t('playersManagement.cancel') || 'Anuluj'}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onSubmit}
            disabled={
              uniqueNames.length === 0 || 
              exceedsCapacity || 
              conflictsWithExisting.length > 0 || 
              isAdding
            }
            className="h-10 px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs enabled:active:scale-[0.96]"
          >
            {isAdding ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{t('playersManagement.bulkAdding')}</span>
              </>
            ) : (
              <>
                <Plus className="size-4" />
                <span>{t('playersManagement.bulkAddSubmit', { count: uniqueNames.length })}</span>
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
