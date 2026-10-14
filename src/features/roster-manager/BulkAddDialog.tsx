'use client';

import { AlertCircle, ClipboardList, Loader2, Plus, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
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
              variant="outline" 
              size="sm" 
              disabled={isFull}
              className="rounded-xl gap-2 text-xs sm:text-sm h-10 sm:h-11 px-3.5 border-border/80 hover:bg-muted/50 font-semibold enabled:active:scale-[0.96]"
            >
              <ClipboardList className="w-4 h-4 text-primary" />
              <span>{t('playersManagement.bulkAdd')}</span>
            </Button>
          )}
        </DialogTrigger>
        <DialogContent className="max-w-md w-full overflow-x-hidden min-w-0 box-border">
          <DialogHeader className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold min-w-0">
              <UserPlus className="w-5 h-5 text-primary shrink-0" />
              <span className="truncate">{t('playersManagement.bulkAddTitle')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              {t('playersManagement.bulkAddDesc')}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3 py-2 min-w-0 w-full">
            <Textarea
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              placeholder={t('playersManagement.bulkAddPlaceholder')}
              rows={6}
              className={`font-mono text-base sm:text-sm leading-relaxed w-full min-w-0 transition-colors ${
                willReachLimit
                  ? 'border-amber-500/80 focus-visible:ring-amber-500/30'
                  : exceedsCapacity
                  ? 'border-destructive/80'
                  : ''
              }`}
            />

            {/* Live Preview Info */}
            {uniqueNames.length > 0 && (
              <div className="flex flex-col gap-1.5 text-xs min-w-0 w-full">
                <div className="flex items-center justify-between text-muted-foreground px-1 min-w-0 gap-2">
                  <span className="truncate">{t('playersManagement.bulkAddCount', { count: uniqueNames.length })}</span>
                  <span className="shrink-0">{t('playersManagement.slotsRemaining', { count: remainingSlots })}</span>
                </div>

                {willReachLimit && !exceedsCapacity && (
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="min-w-0 break-words">
                      {t('playersManagement.willReachLimitNotice', { count: uniqueNames.length, max: maxPlayers }) ||
                        `Ta lista zapełni turniej do maksymalnego limitu (${uniqueNames.length} z ${maxPlayers}).`}
                    </span>
                  </div>
                )}

                {hasInternalDuplicates && (
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="min-w-0 break-words">{t('playersManagement.duplicateInList')}</span>
                  </div>
                )}

                {conflictsWithExisting.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="min-w-0 break-words">{t('playersManagement.nicknameTaken', { name: conflictsWithExisting.join(', ') })}</span>
                  </div>
                )}

                {exceedsCapacity && (
                  <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{t('playersManagement.capacityReached', { max: maxPlayers })}</span>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-10 sm:h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {t('playersManagement.cancel') || 'Cancel'}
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
              className="h-10 sm:h-11 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs"
            >
              {isAdding ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('playersManagement.bulkAdding')}</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>{t('playersManagement.bulkAddSubmit', { count: uniqueNames.length })}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
  );
}
