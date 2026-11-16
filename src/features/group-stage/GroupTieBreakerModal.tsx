'use client';

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Swords,
  Target,
  Trophy,
  Dices,
  RotateCcw,
  Check,
  Loader2,
  ExternalLink,
  Crown,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { InlineNotice } from '@/components/InlineNotice';
import {
  ALL_TIEBREAK_RESOLUTIONS,
  type GroupTieBreakResolution,
} from '@/domain/tournament/group-advancement';
import {
  evaluateNineDartsShootout,
  isValidDartScore,
} from '@/domain/tournament/nine-darts-shootout';
import {
  selectTieBreakerFormAction,
  resolveTieBreakerResultAction,
} from '@/app/dashboard/tournaments/actions';
import type { MatchRow, PlayerRow } from '@/types/rows';
import { cn } from '@/lib/utils';

interface GroupTieBreakerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentId: string;
  match: MatchRow;
  tiedPlayers: PlayerRow[];
  allowedForms?: GroupTieBreakResolution[];
  initialSelectedForm?: GroupTieBreakResolution | null;
  onSuccess?: () => void;
}

const QUICK_SCORES = [0, 26, 41, 45, 60, 81, 85, 100, 140, 180];

export function GroupTieBreakerModal({
  open,
  onOpenChange,
  tournamentId,
  match,
  tiedPlayers,
  allowedForms = [...ALL_TIEBREAK_RESOLUTIONS],
  initialSelectedForm,
  onSuccess,
}: GroupTieBreakerModalProps) {
  const router = useRouter();
  const t = useTranslations('GroupStage');
  const tCommon = useTranslations('Common');

  const p1 = tiedPlayers[0];
  const p2 = tiedPlayers[1];

  // Effective allowed forms
  const effectiveAllowedForms = useMemo(() => {
    const raw = match.tiebreaker_forms || allowedForms;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw as GroupTieBreakResolution[];
    }
    return [...ALL_TIEBREAK_RESOLUTIONS];
  }, [match.tiebreaker_forms, allowedForms]);

  // Selected form state
  const [selectedForm, setSelectedForm] = useState<GroupTieBreakResolution | null>(() => {
    if (match.selected_tiebreaker_form) {
      return match.selected_tiebreaker_form as GroupTieBreakResolution;
    }
    if (initialSelectedForm) return initialSelectedForm;
    if (effectiveAllowedForms.length === 1) return effectiveAllowedForms[0];
    return null;
  });

  // 9-Darts Shootout throws state
  const [p1Throws, setP1Throws] = useState<number[]>([]);
  const [p2Throws, setP2Throws] = useState<number[]>([]);
  const [customScore, setCustomScore] = useState<string>('');

  // Bull-off state
  const [bullWinnerId, setBullWinnerId] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const prevOpenRef = React.useRef(false);

  // Sync ONLY on open transition to prevent resetting throws during live background updates
  React.useEffect(() => {
    if (open && !prevOpenRef.current) {
      const activeForm =
        (match.selected_tiebreaker_form as GroupTieBreakResolution) ||
        initialSelectedForm ||
        (effectiveAllowedForms.length === 1 ? effectiveAllowedForms[0] : null);
      setSelectedForm(activeForm);
      setP1Throws([]);
      setP2Throws([]);
      setBullWinnerId(null);
      setCustomScore('');
      setErrorMessage(null);
    }
    prevOpenRef.current = open;
  }, [open, match.selected_tiebreaker_form, initialSelectedForm, effectiveAllowedForms]);

  // Evaluate 9-darts shootout state
  const shootoutState = useMemo(() => {
    if (!p1 || !p2) return null;
    return evaluateNineDartsShootout(p1Throws, p2Throws, p1.id, p2.id);
  }, [p1Throws, p2Throws, p1, p2]);

  // Handle Form Selection
  const handleSelectForm = async (form: GroupTieBreakResolution) => {
    setSelectedForm(form);
    setErrorMessage(null);
    try {
      await selectTieBreakerFormAction(tournamentId, match.id, form);
    } catch (err) {
      // Non-blocking optimistic transition
      console.warn('Form selection sync error:', err);
    }
  };

  // 9-Darts Throw Submission
  const handleAddThrow = (score: number) => {
    if (!isValidDartScore(score)) {
      setErrorMessage(t('enterTurnScore'));
      return;
    }
    if (!shootoutState || shootoutState.isComplete) return;

    setErrorMessage(null);
    if (shootoutState.nextThrowerPlayerId === p1?.id) {
      setP1Throws((prev) => [...prev, score]);
    } else {
      setP2Throws((prev) => [...prev, score]);
    }
    setCustomScore('');
  };

  const handleUndoThrow = () => {
    if (p1Throws.length === 0 && p2Throws.length === 0) return;
    if (p1Throws.length > p2Throws.length) {
      setP1Throws((prev) => prev.slice(0, -1));
    } else {
      setP2Throws((prev) => prev.slice(0, -1));
    }
    setErrorMessage(null);
  };

  // Finalize result handler
  const handleFinalize = async (winnerId: string, form: GroupTieBreakResolution) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await resolveTieBreakerResultAction(tournamentId, match.id, winnerId, {
        form,
        p1Score: form === 'nine_darts' ? shootoutState?.p1Total : undefined,
        p2Score: form === 'nine_darts' ? shootoutState?.p2Total : undefined,
      });

      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      onOpenChange(false);
      if (onSuccess) {
        onSuccess();
      } else {
        router.refresh();
      }
    } catch (err) {
      setErrorMessage((err as Error).message || tCommon('saveError'));
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader
          icon={<Swords className="size-5 text-muted-foreground shrink-0" />}
          title={t('tieBreakModalTitle')}
          description={
            selectedForm
              ? selectedForm === 'nine_darts'
                ? t('formNineDarts')
                : selectedForm === 'bull_off'
                ? t('formBullOff')
                : t('formGoldenLeg')
              : t('chooseResolutionTitle')
          }
          onClose={() => onOpenChange(false)}
        />

        <DialogBody className="gap-5">
          {/* STEP 1: Form Choice (if not selected) */}
          {!selectedForm ? (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('chooseResolutionDesc')}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {effectiveAllowedForms.includes('nine_darts') && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSelectForm('nine_darts')}
                    className="h-auto p-4 rounded-2xl border border-border/50 bg-card/60 hover:bg-card hover:border-primary/60 transition-all flex flex-col items-center text-center gap-2.5 group cursor-pointer whitespace-normal"
                  >
                    <div className="size-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                      <Dices className="size-5" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold text-xs text-foreground">
                        {t('formNineDarts')}
                      </span>
                      <span className="text-[11px] text-muted-foreground line-clamp-2">
                        {t('formNineDartsDesc')}
                      </span>
                    </div>
                  </Button>
                )}

                {effectiveAllowedForms.includes('bull_off') && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSelectForm('bull_off')}
                    className="h-auto p-4 rounded-2xl border border-border/50 bg-card/60 hover:bg-card hover:border-primary/60 transition-all flex flex-col items-center text-center gap-2.5 group cursor-pointer whitespace-normal"
                  >
                    <div className="size-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                      <Target className="size-5" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold text-xs text-foreground">
                        {t('formBullOff')}
                      </span>
                      <span className="text-[11px] text-muted-foreground line-clamp-2">
                        {t('formBullOffDesc')}
                      </span>
                    </div>
                  </Button>
                )}

                {effectiveAllowedForms.includes('golden_leg') && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSelectForm('golden_leg')}
                    className="h-auto p-4 rounded-2xl border border-border/50 bg-card/60 hover:bg-card hover:border-primary/60 transition-all flex flex-col items-center text-center gap-2.5 group cursor-pointer whitespace-normal"
                  >
                    <div className="size-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                      <Trophy className="size-5" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold text-xs text-foreground">
                        {t('formGoldenLeg')}
                      </span>
                      <span className="text-[11px] text-muted-foreground line-clamp-2">
                        {t('formGoldenLegDesc')}
                      </span>
                    </div>
                  </Button>
                )}
              </div>
            </div>
          ) : null}

          {/* STEP 2A: 9-Darts Shootout Console */}
          {selectedForm === 'nine_darts' && shootoutState && (
            <div className="flex flex-col gap-4">
              {/* Header Status Strip */}
              <div className="flex items-center justify-between">
                <Badge
                  variant="outline"
                  className={cn(
                    'font-mono text-xs px-2.5 py-1 rounded-xl',
                    shootoutState.isSuddenDeath
                      ? 'border-amber-500/40 text-amber-400 bg-amber-500/10'
                      : 'border-primary/30 text-primary bg-primary/10'
                  )}
                >
                  {shootoutState.isSuddenDeath
                    ? t('suddenDeath')
                    : t('roundOf', { current: shootoutState.currentRound, total: 3 })}
                </Badge>

                {effectiveAllowedForms.length > 1 && !shootoutState.isComplete && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedForm(null)}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {t('selectTieBreakForm')}
                  </Button>
                )}
              </div>

              {/* Scoreboard Divided Strip */}
              <div className="flex items-stretch divide-x divide-border/40 rounded-2xl border border-border/40 bg-card/40 text-center min-w-0 w-full shadow-2xs overflow-hidden">
                {/* Player 1 Tile */}
                <div
                  className={cn(
                    'flex-1 p-3.5 flex flex-col items-center justify-center gap-1 transition-colors',
                    shootoutState.nextThrowerPlayerId === p1?.id && !shootoutState.isComplete
                      ? 'bg-primary/10'
                      : ''
                  )}
                >
                  <span className="text-xs font-bold text-foreground truncate max-w-[120px] sm:max-w-[160px]">
                    {p1?.nickname}
                  </span>
                  <span className="font-mono font-extrabold text-2xl sm:text-3xl text-foreground leading-tight">
                    {shootoutState.p1Total}
                  </span>
                  <div className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground mt-0.5">
                    {p1Throws.map((sc, idx) => (
                      <span key={idx} className="px-1.5 py-0.5 rounded bg-muted/40 border border-border/30">
                        {sc}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Player 2 Tile */}
                <div
                  className={cn(
                    'flex-1 p-3.5 flex flex-col items-center justify-center gap-1 transition-colors',
                    shootoutState.nextThrowerPlayerId === p2?.id && !shootoutState.isComplete
                      ? 'bg-primary/10'
                      : ''
                  )}
                >
                  <span className="text-xs font-bold text-foreground truncate max-w-[120px] sm:max-w-[160px]">
                    {p2?.nickname}
                  </span>
                  <span className="font-mono font-extrabold text-2xl sm:text-3xl text-foreground leading-tight">
                    {shootoutState.p2Total}
                  </span>
                  <div className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground mt-0.5">
                    {p2Throws.map((sc, idx) => (
                      <span key={idx} className="px-1.5 py-0.5 rounded bg-muted/40 border border-border/30">
                        {sc}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Active Turn or Winner Announcement */}
              {!shootoutState.isComplete ? (
                <div className="flex flex-col gap-3">
                  <div className="text-xs font-semibold text-center text-primary flex items-center justify-center gap-1.5">
                    <Target className="size-4 animate-pulse" />
                    <span>
                      {t('playerToThrow', {
                        name:
                          shootoutState.nextThrowerPlayerId === p1?.id
                            ? p1?.nickname || ''
                            : p2?.nickname || '',
                      })}
                    </span>
                  </div>

                  {/* Preset quick buttons */}
                  <div className="grid grid-cols-5 gap-1.5">
                    {QUICK_SCORES.map((score) => (
                      <Button
                        key={score}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddThrow(score)}
                        className="h-8 font-mono text-xs font-bold bg-card/60 hover:bg-card hover:border-primary/60"
                      >
                        {score}
                      </Button>
                    ))}
                  </div>

                  {/* Custom score input row */}
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={180}
                      placeholder={t('enterTurnScore')}
                      value={customScore}
                      onChange={(e) => setCustomScore(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && customScore !== '') {
                          handleAddThrow(parseInt(customScore, 10));
                        }
                      }}
                      className="flex-1 h-9 px-3 rounded-xl border border-border/50 bg-card/60 text-foreground font-mono text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={customScore === ''}
                      onClick={() => handleAddThrow(parseInt(customScore, 10))}
                      className="h-9 px-4 font-semibold bg-primary text-primary-foreground"
                    >
                      {t('saveThrow')}
                    </Button>
                    {(p1Throws.length > 0 || p2Throws.length > 0) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleUndoThrow}
                        className="h-9 px-2.5 text-muted-foreground"
                        title={t('undoThrow')}
                      >
                        <RotateCcw className="size-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 flex flex-col items-center justify-center text-center gap-2 animate-in fade-in">
                  <div className="size-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <Crown className="size-5" />
                  </div>
                  <span className="text-sm font-bold text-foreground">
                    {t('winnerAnnounce', {
                      name:
                        shootoutState.winnerPlayerId === p1?.id
                          ? p1?.nickname || ''
                          : p2?.nickname || '',
                    })}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() =>
                      shootoutState.winnerPlayerId &&
                      handleFinalize(shootoutState.winnerPlayerId, 'nine_darts')
                    }
                    className="h-9 px-5 mt-1 font-bold bg-primary text-primary-foreground gap-1.5"
                  >
                    {isSubmitting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    <span>{t('finalizeTieBreak')}</span>
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* STEP 2B: Bull Shootout Console */}
          {selectedForm === 'bull_off' && (
            <div className="flex flex-col gap-4">
              <p className="text-xs text-muted-foreground text-center">
                {t('formBullOffDesc')}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => p1 && setBullWinnerId(p1.id)}
                  className={cn(
                    'h-auto p-4 sm:p-5 rounded-2xl border text-center flex flex-col items-center justify-center gap-2 cursor-pointer transition-all whitespace-normal',
                    bullWinnerId === p1?.id
                      ? 'border-primary bg-primary/10 shadow-sm ring-2 ring-primary/25'
                      : 'border-border/60 bg-card/60 hover:bg-card hover:border-border'
                  )}
                >
                  <Target
                    className={cn(
                      'size-8',
                      bullWinnerId === p1?.id ? 'text-primary' : 'text-muted-foreground'
                    )}
                  />
                  <span className="font-bold text-sm text-foreground">
                    {p1?.nickname}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {t('closerToBull')}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => p2 && setBullWinnerId(p2.id)}
                  className={cn(
                    'h-auto p-4 sm:p-5 rounded-2xl border text-center flex flex-col items-center justify-center gap-2 cursor-pointer transition-all whitespace-normal',
                    bullWinnerId === p2?.id
                      ? 'border-primary bg-primary/10 shadow-sm ring-2 ring-primary/25'
                      : 'border-border/60 bg-card/60 hover:bg-card hover:border-border'
                  )}
                >
                  <Target
                    className={cn(
                      'size-8',
                      bullWinnerId === p2?.id ? 'text-primary' : 'text-muted-foreground'
                    )}
                  />
                  <span className="font-bold text-sm text-foreground">
                    {p2?.nickname}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {t('closerToBull')}
                  </span>
                </Button>
              </div>

              {bullWinnerId && (
                <div className="flex justify-center mt-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => handleFinalize(bullWinnerId, 'bull_off')}
                    className="h-9 px-6 font-bold bg-primary text-primary-foreground gap-1.5"
                  >
                    {isSubmitting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    <span>{t('finalizeTieBreak')}</span>
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* STEP 2C: Standalone Golden Leg Console */}
          {selectedForm === 'golden_leg' && (
            <div className="flex flex-col gap-4">
              <div className="rounded-xl border border-border/40 bg-card/40 p-4 flex flex-col items-center text-center gap-2">
                <Trophy className="size-8 text-primary" />
                <h4 className="font-bold text-sm text-foreground">{t('formGoldenLeg')}</h4>
                <p className="text-xs text-muted-foreground max-w-sm">
                  {t('formGoldenLegDesc')}
                </p>

                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => router.push(`/match/${match.id}`)}
                  className="h-9 px-5 font-bold bg-primary text-primary-foreground gap-1.5 mt-2"
                >
                  <ExternalLink className="size-4" />
                  <span>{t('openScorer')}</span>
                </Button>
              </div>

              {/* Direct settlement buttons */}
              <div className="flex flex-col gap-2 pt-2 border-t border-border/30">
                <span className="text-[11px] font-semibold text-muted-foreground text-center">
                  {t('finalizeTieBreak')}:
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => p1 && handleFinalize(p1.id, 'golden_leg')}
                    className="h-9 text-xs font-bold"
                  >
                    {p1?.nickname} {tCommon('confirm')}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => p2 && handleFinalize(p2.id, 'golden_leg')}
                    className="h-9 text-xs font-bold"
                  >
                    {p2?.nickname} {tCommon('confirm')}
                  </Button>
                </div>
              </div>
            </div>
          )}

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
            onClick={() => onOpenChange(false)}
            className="h-9 font-semibold"
          >
            {tCommon('close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
