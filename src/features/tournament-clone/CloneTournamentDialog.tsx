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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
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
          className="rounded-xl gap-1.5 text-xs font-semibold border-border/70 hover:bg-muted/40"
          title={t('cloneBtn')}
        >
          <Copy className="size-3.5 text-muted-foreground" />
          <span>{t('cloneBtn')}</span>
        </Button>
      )}

      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogContent
          className="max-w-md sm:max-w-lg"
          onPointerDownOutside={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
          onInteractOutside={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
        >
          <DialogHeader onClose={() => setOpen(false)}>
            <DialogTitle className="flex items-center gap-2.5">
              <Copy className="size-5 text-muted-foreground shrink-0" />
              <span>{t('cloneDialog.title')}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleClone} className="flex flex-col flex-1 min-h-0">
            <DialogBody className="flex flex-col gap-4 py-4">
              <DialogDescription className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t('cloneDialog.desc')}
              </DialogDescription>

              {error && (
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                  {error}
                </div>
              )}

              {/* Inherited Settings Table */}
              {tournament && (
                <div className="rounded-xl border border-border/50 bg-card/25 overflow-hidden">
                  <div className="px-3.5 py-2 bg-muted/20 border-b border-border/40 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('cloneDialog.clonedSpecsTitle')}
                    </span>
                  </div>
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-border/30">
                      <tr>
                        <td className="px-3.5 py-2 text-muted-foreground font-medium w-1/3">
                          {t('cloneDialog.specsGameMode')}
                        </td>
                        <td className="px-3.5 py-2 font-semibold text-foreground text-right">
                          {getModeLabel(tournament.game_mode)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2 text-muted-foreground font-medium w-1/3">
                          {t('cloneDialog.specsBracket')}
                        </td>
                        <td className="px-3.5 py-2 font-semibold text-foreground text-right">
                          {getBracketLabel(tournament.bracket_type)}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2 text-muted-foreground font-medium w-1/3">
                          {t('cloneDialog.specsBoards')}
                        </td>
                        <td className="px-3.5 py-2 font-semibold text-foreground text-right font-mono">
                          {tournament.boards_count}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2 text-muted-foreground font-medium w-1/3">
                          {t('cloneDialog.specsPlayers')}
                        </td>
                        <td className="px-3.5 py-2 font-semibold text-foreground text-right font-mono">
                          {tournament.max_players}
                        </td>
                      </tr>
                    </tbody>
                  </table>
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
                  className="h-9 rounded-xl bg-background/60 text-sm"
                  autoFocus
                />
              </div>

              {/* Start Date & Check-in Date (2 columns side by side without preset buttons) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`clone-starts-${tournamentId}`} className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-muted-foreground shrink-0" />
                    <span>{t('cloneDialog.dateLabel')}</span>
                  </Label>
                  <Input
                    id={`clone-starts-${tournamentId}`}
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setStartsAt(nextVal);
                      if (!nextVal) {
                        setCheckInDeadline('');
                      } else if (!checkInDeadline) {
                        const deadlineIso = calculateOffsetDeadline(nextVal, 15);
                        if (deadlineIso) setCheckInDeadline(toDateTimeLocalString(deadlineIso));
                      }
                    }}
                    disabled={isCloning}
                    className="h-9 rounded-xl bg-background/60 text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`clone-deadline-${tournamentId}`} className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Clock className="size-3.5 text-muted-foreground shrink-0" />
                    <span>{t('cloneDialog.checkInDeadlineLabel')}</span>
                  </Label>
                  <Input
                    id={`clone-deadline-${tournamentId}`}
                    type="datetime-local"
                    value={checkInDeadline}
                    onChange={(e) => setCheckInDeadline(e.target.value)}
                    disabled={isCloning}
                    className="h-9 rounded-xl bg-background/60 text-xs sm:text-sm font-mono"
                  />
                </div>
              </div>

              {/* Draft Notice */}
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.08] p-3 text-xs flex items-start gap-2.5 text-amber-600 dark:text-amber-400">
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
                size="sm"
                disabled={isCloning}
                onClick={() => setOpen(false)}
                className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
              >
                {tCommon('cancel')}
              </Button>

              <Button
                type="submit"
                size="sm"
                disabled={isCloning || !name.trim()}
                className="h-9 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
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
