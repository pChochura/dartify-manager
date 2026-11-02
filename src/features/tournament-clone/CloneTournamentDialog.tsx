'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Copy,
  Loader2,
  Calendar,
  Clock,
  Info,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  } from '@/components/ui/dialog';
import { cloneTournamentAction } from '@/app/dashboard/tournaments/actions';
import {
  toDateTimeLocalString,
  fromDateTimeLocalString,
  calculateOffsetDeadline,
} from '@/domain/tournament/schedule';
import type { DashboardTournamentItem } from '@/features/organizer-dashboard/OrganizerDashboardTabs';
import type { TournamentRow } from '@/types/rows';

interface CloneTournamentDialogProps {
  tournamentId: string;
  tournamentName: string;
  tournament?: DashboardTournamentItem | TournamentRow;
  trigger?: React.ReactNode;
}

export function CloneTournamentDialog({
  tournamentId,
  tournamentName,
  tournament,
  trigger,
}: CloneTournamentDialogProps) {
  const router = useRouter();
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');

  const [open, setOpen] = useState(false);
  const copySuffix = t('cloneDialog.copySuffix');
  const [name, setName] = useState(`${tournamentName} ${copySuffix}`);
  const [startsAt, setStartsAt] = useState('');
  const [checkInDeadline, setCheckInDeadline] = useState('');
  const [isCloning, setIsCloning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      setName(`${tournamentName} ${copySuffix}`);
      setError(null);
      if (tournament?.starts_at) {
        const d = new Date(tournament.starts_at);
        if (!isNaN(d.getTime())) {
          while (d.getTime() <= Date.now()) {
            d.setDate(d.getDate() + 7);
          }
          const startsStr = toDateTimeLocalString(d);
          setStartsAt(startsStr);
          const deadlineIso = calculateOffsetDeadline(d, 15);
          setCheckInDeadline(deadlineIso ? toDateTimeLocalString(deadlineIso) : '');
        } else {
          setStartsAt('');
          setCheckInDeadline('');
        }
      } else {
        setStartsAt('');
        setCheckInDeadline('');
      }
    }
    setOpen(nextOpen);
  };

  const getBracketLabel = (bracket?: string | null) => {
    if (!bracket) return '';
    switch (bracket) {
      case 'single_elimination':
        return t('brackets.single_elimination');
      case 'double_elimination':
        return t('brackets.double_elimination');
      case 'round_robin':
        return t('brackets.round_robin');
      case 'groups':
        return t('brackets.groups');
      default:
        return bracket;
    }
  };

  const getModeLabel = (mode?: string | null) => {
    if (!mode) return '';
    switch (mode) {
      case '501':
        return t('modes.501');
      case '301':
        return t('modes.301');
      case '701':
        return t('modes.701');
      case 'cricket':
        return t('modes.cricket');
      default:
        return mode;
    }
  };

  const handleClone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsCloning(true);
    setError(null);

    try {
      const res = await cloneTournamentAction(tournamentId, {
        name: name.trim(),
        startsAt: startsAt ? fromDateTimeLocalString(startsAt) : null,
        checkInDeadline: (startsAt && checkInDeadline) ? fromDateTimeLocalString(checkInDeadline) : null,
      });
      if (res?.error) {
        setError(res.error);
        setIsCloning(false);
      } else if (res?.tournamentId) {
        setOpen(false);
        const sourceName = res.sourceTournamentName || tournamentName;
        router.push(
          `/dashboard/tournaments/${res.tournamentId}/edit?cloned=true&sourceName=${encodeURIComponent(sourceName)}`
        );
      } else {
        setError('Failed to clone tournament. Please try again.');
        setIsCloning(false);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to clone tournament. Please try again.');
      setIsCloning(false);
    }
  };

  return (
    <>
      {trigger ? (
        <span
          onClick={(e) => {
            e.stopPropagation();
            handleOpen(true);
          }}
          className="inline-flex cursor-pointer"
        >
          {trigger}
        </span>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handleOpen(true)}
          className="rounded-control gap-1.5 text-xs font-semibold border-border/70 hover:bg-muted/40"
          title={t('cloneBtn')}
        >
          <Copy className="size-3.5 text-muted-foreground" />
          <span>{t('cloneBtn')}</span>
        </Button>
      )}

      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogContent
          size="md"
          onPointerDownOutside={(e) => {
            const target = e.target as HTMLElement | null;
            if (target?.closest?.('[data-date-time-picker-popup]')) {
              e.preventDefault();
              return;
            }
            e.preventDefault();
            setOpen(false);
          }}
          onInteractOutside={(e) => {
            const target = e.target as HTMLElement | null;
            if (target?.closest?.('[data-date-time-picker-popup]')) {
              e.preventDefault();
              return;
            }
            e.preventDefault();
            setOpen(false);
          }}
        >
          <DialogHeader
            icon={<Copy />}
            title={t('cloneDialog.title')}
            description={t('cloneDialog.desc')}
            onClose={() => setOpen(false)}
          />

          <form onSubmit={handleClone} className="flex flex-col flex-1 min-h-0">
            <DialogBody className="flex flex-col gap-4">
              {error && (
                <div className="p-3 rounded-control bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                  {error}
                </div>
              )}

              {tournament && (
                <div className="rounded-surface border border-border/40 bg-muted/5 overflow-hidden">
                  <div className="px-3 py-1.5 bg-muted/20 border-b border-border/40">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('cloneDialog.clonedSpecsTitle')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-border/40 divide-y sm:divide-y-0 text-center">
                    <div className="p-2.5 flex flex-col items-center justify-center">
                      <span className="text-xs sm:text-sm font-bold text-foreground">
                        {getModeLabel(tournament.game_mode)}
                      </span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">
                        {t('cloneDialog.specsGameMode')}
                      </span>
                    </div>
                    <div className="p-2.5 flex flex-col items-center justify-center">
                      <span className="text-xs sm:text-sm font-bold text-foreground truncate max-w-full">
                        {getBracketLabel(tournament.bracket_type)}
                      </span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">
                        {t('cloneDialog.specsBracket')}
                      </span>
                    </div>
                    <div className="p-2.5 flex flex-col items-center justify-center">
                      <span className="text-xs sm:text-sm font-bold font-mono text-foreground">
                        {tournament.boards_count}
                      </span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">
                        {t('cloneDialog.specsBoards')}
                      </span>
                    </div>
                    <div className="p-2.5 flex flex-col items-center justify-center">
                      <span className="text-xs sm:text-sm font-bold font-mono text-foreground">
                        {tournament.max_players}
                      </span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">
                        {t('cloneDialog.specsPlayers')}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Tournament Name */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`clone-name-${tournamentId}`} className="text-xs font-semibold text-foreground">
                  {t('cloneDialog.nameLabel')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id={`clone-name-${tournamentId}`}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={60}
                  disabled={isCloning}
                  className="h-10 text-sm"
                  autoFocus
                />
              </div>

              {/* Start Date & Check-in Date (2 columns side by side, strictly identical heights and alignment) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`clone-starts-${tournamentId}`} className="text-xs font-semibold text-foreground flex items-center gap-1.5 h-5 min-w-0">
                    <Calendar className="size-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{t('cloneDialog.dateLabel')}</span>
                  </Label>
                  <DateTimePicker
                    id={`clone-starts-${tournamentId}`}
                    mode="datetime"
                    value={startsAt}
                    onChange={(nextVal) => {
                      setStartsAt(nextVal);
                      if (!nextVal) {
                        setCheckInDeadline('');
                      } else if (!checkInDeadline) {
                        const deadlineIso = calculateOffsetDeadline(nextVal, 15);
                        if (deadlineIso) setCheckInDeadline(toDateTimeLocalString(deadlineIso));
                      }
                    }}
                    disabled={isCloning}
                    className="h-10 text-sm font-mono w-full"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`clone-deadline-${tournamentId}`} className="text-xs font-semibold text-foreground flex items-center gap-1.5 h-5 min-w-0">
                    <Clock className="size-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{t('cloneDialog.checkInDeadlineLabel')}</span>
                  </Label>
                  <DateTimePicker
                    id={`clone-deadline-${tournamentId}`}
                    mode="datetime"
                    value={checkInDeadline}
                    onChange={(nextVal) => setCheckInDeadline(nextVal)}
                    disabled={isCloning}
                    className="h-10 text-sm font-mono w-full"
                  />
                </div>
              </div>

              {/* Draft Notice */}
              <div className="rounded-control border border-amber-500/25 bg-amber-500/[0.08] p-3 text-xs flex items-start gap-2.5 text-amber-600 dark:text-amber-400">
                <Info className="size-4 shrink-0 mt-0.5" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold text-foreground text-xs">{t('cloneDialog.draftNoticeTitle')}</span>
                  <span className="text-muted-foreground text-[11px] leading-relaxed">{t('cloneDialog.draftNoticeDesc')}</span>
                </div>
              </div>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isCloning}
                onClick={() => setOpen(false)}
              >
                {tCommon('cancel')}
              </Button>

              <Button
                type="submit"
                variant="default"
                disabled={isCloning || !name.trim()}
              >
                {isCloning ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    <span>{t('cloneDialog.submitting')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span>{t('cloneDialog.submit')}</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
