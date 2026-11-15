'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Swords, Target, Trophy, Dices, Loader2, Users } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { InlineNotice } from '@/components/InlineNotice';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import {
  ALL_TIEBREAK_RESOLUTIONS,
  type GroupTieBreakResolution,
} from '@/domain/tournament/group-advancement';
import { allowGroupTieBreakerAction } from '@/app/dashboard/tournaments/actions';
import type { PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';

interface AllowGroupTieBreakerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentId: string;
  groupNumber: number;
  tiedPlayers: PlayerRow[];
  onSuccess?: (matchId?: string) => void;
}

export function AllowGroupTieBreakerDialog({
  open,
  onOpenChange,
  tournamentId,
  groupNumber,
  tiedPlayers,
  onSuccess,
}: AllowGroupTieBreakerDialogProps) {
  const t = useTranslations('GroupStage');
  const tCommon = useTranslations('Common');

  // Defaults to all three resolution forms enabled
  const [selectedForms, setSelectedForms] = useState<GroupTieBreakResolution[]>([
    ...ALL_TIEBREAK_RESOLUTIONS,
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync state when opening
  React.useEffect(() => {
    if (open) {
      setSelectedForms([...ALL_TIEBREAK_RESOLUTIONS]);
      setErrorMessage(null);
    }
  }, [open]);

  const toggleForm = (form: GroupTieBreakResolution) => {
    setSelectedForms((prev) => {
      if (prev.includes(form)) {
        if (prev.length <= 1) {
          // Keep at least one form selected
          return prev;
        }
        return prev.filter((f) => f !== form);
      }
      return [...prev, form];
    });
  };

  const handleConfirm = async () => {
    if (tiedPlayers.length < 2) return;
    if (selectedForms.length === 0) {
      setErrorMessage(t('minOneFormError'));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await allowGroupTieBreakerAction(
        tournamentId,
        groupNumber,
        tiedPlayers[0].id,
        tiedPlayers[1].id,
        selectedForms
      );

      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      onOpenChange(false);
      if (onSuccess) {
        onSuccess(res.matchId);
      }
    } catch (err) {
      setErrorMessage((err as Error).message || t('minOneFormError'));
      setIsSubmitting(false);
    }
  };

  const p1 = tiedPlayers[0];
  const p2 = tiedPlayers[1];

  const resolutionOptions: Array<{
    id: GroupTieBreakResolution;
    title: string;
    description: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'nine_darts',
      title: t('formNineDarts'),
      description: t('formNineDartsDesc'),
      icon: <Dices className="size-4 text-primary shrink-0" />,
    },
    {
      id: 'bull_off',
      title: t('formBullOff'),
      description: t('formBullOffDesc'),
      icon: <Target className="size-4 text-primary shrink-0" />,
    },
    {
      id: 'golden_leg',
      title: t('formGoldenLeg'),
      description: t('formGoldenLegDesc'),
      icon: <Trophy className="size-4 text-primary shrink-0" />,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader
          icon={<Swords className="size-5 text-muted-foreground shrink-0" />}
          title={t('allowTieBreakTitle')}
          description={t('allowTieBreakDesc')}
          onClose={() => onOpenChange(false)}
        />

        <DialogBody className="gap-5">
          {/* Tied Players Card */}
          <div className="rounded-xl border border-border/40 bg-card/40 p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Users className="size-3.5 text-primary" />
                {t('groupTitle', { letter: formatGroupLetter(groupNumber) })}
              </span>
              <Badge variant="outline" className="text-[11px] font-semibold border-amber-500/30 text-amber-400 bg-amber-500/10">
                {t('tieBreakNeededTitle')}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-3 text-sm font-bold text-foreground">
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate">{p1?.nickname || t('player')}</span>
                {p1?.seed_number && (
                  <span className="text-[10px] text-muted-foreground font-mono">#{p1.seed_number}</span>
                )}
              </div>
              <span className="text-xs uppercase font-extrabold text-muted-foreground shrink-0">{t('vs')}</span>
              <div className="flex items-center gap-2 min-w-0 justify-end">
                <span className="truncate">{p2?.nickname || t('player')}</span>
                {p2?.seed_number && (
                  <span className="text-[10px] text-muted-foreground font-mono">#{p2.seed_number}</span>
                )}
              </div>
            </div>
          </div>

          {/* Form Options Section */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {t('availableForms')}
              </h4>
              <span className="text-[11px] text-muted-foreground">
                {selectedForms.length} / {resolutionOptions.length}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {resolutionOptions.map((opt) => {
                const isChecked = selectedForms.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    onClick={() => toggleForm(opt.id)}
                    className={cn(
                      'flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all',
                      isChecked
                        ? 'border-border/60 bg-card/70 shadow-2xs'
                        : 'border-border/30 bg-muted/10 opacity-70 hover:opacity-100 hover:border-border/50'
                    )}
                  >
                    <div className="pt-0.5">
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={() => toggleForm(opt.id)}
                      />
                    </div>
                    <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
                        {opt.icon}
                        <span>{opt.title}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        {opt.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <InlineNotice tone="error" className="text-xs">
              {errorMessage}
            </InlineNotice>
          )}
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="h-9 font-semibold"
          >
            {tCommon('cancel')}
          </Button>

          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isSubmitting || selectedForms.length === 0}
            onClick={handleConfirm}
            className="h-9 gap-1.5 font-semibold bg-primary text-primary-foreground"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{tCommon('saving')}...</span>
              </>
            ) : (
              <>
                <Swords className="size-4" />
                <span>{t('confirmAllowTieBreak')}</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
