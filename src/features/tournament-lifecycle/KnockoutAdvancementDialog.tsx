'use client';

import React, { useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
  AlertTriangle,
  ChevronRight,
  Loader2,
  Play,
  Sparkles,
  Trophy,
  UserCheck,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { computeBracketMetrics } from '@/domain/tournament/bracket-metrics';
import {
  getGroupStandings,
  rankWildcardCandidates,
  type WildcardCandidate,
} from '@/domain/tournament/phase-engine';
import { evaluatePhaseProgress } from '@/domain/tournament/phase-progression';
import { resolvePhaseSemanticName, type TournamentPhase } from '@/domain/tournament/phases';
import { partitionGroupStandings } from '@/domain/tournament/referee-scheduler';
import { formatGroupLetter } from '@/domain/tournament/seeding';
import { advanceTournamentPhaseAction } from '@/app/dashboard/tournaments/actions';
import type { MatchRow, PlayerRow } from '@/types/rows';
import type { RosterPlayer } from '@/features/roster-manager/model';

interface KnockoutAdvancementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentId: string;
  phases: TournamentPhase[];
  matches: MatchRow[];
  players: Array<PlayerRow | RosterPlayer>;
  onSuccess?: () => void;
}

export function KnockoutAdvancementDialog({
  open,
  onOpenChange,
  tournamentId,
  phases,
  matches,
  players,
  onSuccess,
}: KnockoutAdvancementDialogProps) {
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');
  const tGroup = useTranslations('GroupStage');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resolvePhaseName = (
    phase?: TournamentPhase,
    fallbackKey: 'phases.groupsTitle' | 'phases.knockoutTitle' = 'phases.groupsTitle'
  ) => {
    if (!phase) return t(fallbackKey);
    const semantic = resolvePhaseSemanticName(phase);
    if (semantic.kind === 'format') {
      const base = t(`bracket.phaseFormats.${semantic.format}`);
      return semantic.number ? `${base} ${semantic.number}` : base;
    }
    if (semantic.kind === 'phase') {
      return t('bracket.phaseNumber', { number: semantic.number });
    }
    return semantic.name;
  };

  // Evaluate Phase Advancement Context
  const progress = useMemo(() => evaluatePhaseProgress(phases, matches), [phases, matches]);

  const { priorPhase, currentPhaseIndex, directQualifiers, wildcardCandidates } =
    useMemo(() => {
      if (progress.status !== 'advance') {
        return {
          priorPhase: phases[0],
          currentPhaseIndex: 0,
          directQualifiers: [],
          wildcardCandidates: [] as WildcardCandidate[],
        };
      }

      const pIndex = progress.currentPhaseIndex;
      const prior = phases[pIndex];
      const groupCount = prior.format === 'round_robin' ? 1 : prior.groupCount;
      const groupStandings = getGroupStandings(progress.currentPhaseMatches, players as PlayerRow[], groupCount);
      const partition = partitionGroupStandings(
        groupStandings,
        prior.qualifiersPerGroup,
        Boolean(prior.extraQualifierForLargerGroups)
      );
      const candidates = rankWildcardCandidates(
        groupStandings,
        prior.qualifiersPerGroup,
        Boolean(prior.extraQualifierForLargerGroups)
      );

      return {
        priorPhase: prior,
        currentPhaseIndex: pIndex,
        directQualifiers: partition.qualifiers,
        wildcardCandidates: candidates,
      };
    }, [progress, phases, players]);

  const nextPhase = phases[currentPhaseIndex + 1];

  // Default pre-selection: all direct qualifiers + top N wildcards from phase rule
  const initialSelectedIds = useMemo(() => {
    const ids = new Set<string>();
    directQualifiers.forEach((p) => ids.add(p.id));
    const wildcardCount = priorPhase?.wildcardCount ?? 0;
    if (wildcardCount > 0) {
      wildcardCandidates.slice(0, wildcardCount).forEach((c) => ids.add(c.player.id));
    }
    return ids;
  }, [directQualifiers, wildcardCandidates, priorPhase?.wildcardCount]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(initialSelectedIds);

  // Sync initial selection when opened or candidates change
  React.useEffect(() => {
    if (open) {
      setSelectedIds(initialSelectedIds);
      setErrorMessage(null);
    }
  }, [open, initialSelectedIds]);

  const togglePlayer = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectedCount = selectedIds.size;
  const metrics = useMemo(() => computeBracketMetrics(selectedCount), [selectedCount]);

  const handleConfirm = async () => {
    if (selectedCount < 2) {
      setErrorMessage(t('advancementDialog.minQualifiersError'));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await advanceTournamentPhaseAction(tournamentId, Array.from(selectedIds));
      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      onOpenChange(false);
      if (onSuccess) {
        onSuccess();
      } else {
        window.location.reload();
      }
    } catch (err) {
      setErrorMessage((err as Error).message || t('advancementDialog.genericError'));
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border/40 shrink-0" onClose={() => onOpenChange(false)}>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Trophy className="size-4" />
            <span>{resolvePhaseName(priorPhase, 'phases.groupsTitle')}</span>
            <ChevronRight className="size-3.5 text-muted-foreground" />
            <span>{resolvePhaseName(nextPhase, 'phases.knockoutTitle')}</span>
          </div>
          <DialogTitle className="text-xl font-bold text-foreground">
            {t('advancementDialog.title')}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            {t('advancementDialog.desc')}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="p-6 overflow-y-auto stylized-scrollbar flex flex-col gap-6">
          {/* Sizing & BYE Metrics Divided Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-border/40 rounded-2xl border border-border/40 bg-card/40 text-center min-w-0 w-full shadow-2xs">
            <div className="py-2.5 px-3 flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-emerald-400 leading-tight">
                {selectedCount}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground flex items-center gap-1 tracking-wider leading-none">
                <UserCheck className="size-3 text-emerald-400" />
                {t('advancementDialog.selectedQualifiers')}
              </span>
            </div>

            <div className="py-2.5 px-3 flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-foreground leading-tight">
                {metrics.bracketSize}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                {t('bracketSimulation.metrics.gridSize')}
              </span>
            </div>

            <div className="py-2.5 px-3 flex flex-col items-center justify-center gap-0.5">
              <span
                className={`font-mono font-extrabold text-base sm:text-lg leading-tight ${
                  metrics.byes > 0 ? 'text-amber-400' : 'text-muted-foreground'
                }`}
              >
                {metrics.byes}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                {t('bracketSimulation.metrics.byes')}
              </span>
            </div>

            <div className="py-2.5 px-3 flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-primary leading-tight">
                {metrics.firstRoundMatches}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                {t('bracketSimulation.metrics.r1Matches')}
              </span>
            </div>
          </div>

          {/* Section 1: Direct Automatic Qualifiers */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-emerald-500" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  {t('advancementDialog.directQualifiers')} ({directQualifiers.length})
                </h4>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {t('advancementDialog.directQualifiersHint')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {directQualifiers.map((p) => {
                const isChecked = selectedIds.has(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-card border-border/70 shadow-xs'
                        : 'border-border/40 bg-muted/15 text-muted-foreground hover:bg-muted/25'
                    }`}
                  >
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={() => togglePlayer(p.id)}
                    />
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {p.nickname}
                      </span>
                      {p.seed_number && (
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {t('advancementDialog.seed', { seed: p.seed_number })}
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Section 2: Wildcard / Bubble Candidates Table */}
          {wildcardCandidates.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-3.5 text-amber-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    {t('advancementDialog.wildcardsHeader')} ({wildcardCandidates.length})
                  </h4>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {t('advancementDialog.wildcardsSubtitle')}
                </span>
              </div>

              <div className="rounded-xl border border-border/50 bg-card/60 overflow-hidden shadow-xs">
                <div className="overflow-x-auto stylized-scrollbar">
                  <table className="w-full text-left border-collapse text-xs select-none min-w-[500px]">
                    <thead>
                      <tr className="border-b border-border/40 text-[10px] font-semibold text-muted-foreground bg-muted/10 uppercase tracking-wider">
                        <th className="py-2 px-3 w-8 text-center" />
                        <th className="py-2 px-3">{t('advancementDialog.candidate')}</th>
                        <th className="py-2 px-2 text-center w-14">{t('advancementDialog.group')}</th>
                        <th className="py-2 px-2 text-center w-12">{t('advancementDialog.rank')}</th>
                        <th className="py-2 px-2 text-center w-12" title={tGroup('played')}>
                          {tGroup('playedShort')}
                        </th>
                        <th className="py-2 px-2 text-center w-14" title={tGroup('won')}>
                          {tGroup('wonShort')}-{tGroup('lostShort')}
                        </th>
                        <th className="py-2 px-2 text-center w-14" title={tGroup('legDiff')}>
                          {tGroup('legDiffShort')}
                        </th>
                        <th className="py-2 px-2 text-center w-16" title={tGroup('legs')}>
                          {tGroup('legsShort')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/30">
                      {wildcardCandidates.map((c) => {
                        const isChecked = selectedIds.has(c.player.id);
                        return (
                          <tr
                            key={c.player.id}
                            onClick={() => togglePlayer(c.player.id)}
                            className={`cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-amber-500/[0.06] hover:bg-amber-500/[0.10]'
                                : 'hover:bg-muted/20'
                            }`}
                          >
                            <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={() => togglePlayer(c.player.id)}
                              />
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-foreground">
                              <div className="flex items-center gap-2">
                                <span className="truncate max-w-[140px]">{c.player.nickname}</span>
                                {c.isTiedWithNext && (
                                  <span
                                    className="px-1.5 py-0.5 rounded text-[9px] font-bold border border-amber-500/30 bg-amber-500/10 text-amber-400"
                                    title={t('advancementDialog.tiedNotice')}
                                  >
                                    {t('advancementDialog.tieTag')}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono font-bold text-muted-foreground">
                              {formatGroupLetter(c.groupNumber)}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">
                              #{c.groupRank}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono text-muted-foreground">
                              {c.played}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono text-foreground font-semibold">
                              {c.wins}-{c.losses}
                            </td>
                            <td
                              className={`py-2.5 px-2 text-center font-mono font-bold ${
                                c.legDifference > 0
                                  ? 'text-emerald-400'
                                  : c.legDifference < 0
                                  ? 'text-rose-400'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              {c.legDifference > 0 ? `+${c.legDifference}` : c.legDifference}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono text-xs text-muted-foreground">
                              {c.legsFor}:{c.legsAgainst}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="p-3 rounded-xl border border-destructive/40 bg-destructive/10 text-xs text-destructive flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </DialogBody>

        <DialogFooter className="px-6 py-4 border-t border-border/40 shrink-0 flex items-center justify-between sm:justify-end gap-2 bg-muted/10">
          <Button
            type="button"
            variant="outline"
            size="default"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 rounded-xl text-xs font-semibold cursor-pointer"
          >
            {tCommon('cancel')}
          </Button>

          <Button
            type="button"
            size="default"
            disabled={isSubmitting || selectedCount < 2}
            onClick={handleConfirm}
            className="h-9 px-4 rounded-xl text-xs font-bold gap-2 shadow-sm shadow-primary/20 cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Play className="size-3.5 fill-current translate-x-0.5" />
            )}
            <span>{t('advancementDialog.confirmButton', { count: selectedCount })}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
