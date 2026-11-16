'use client';

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  AlertTriangle,
  ChevronRight,
  Loader2,
  Play,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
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
import {
  detectGroupTieBreaks,
  type TiedCutoffInfo,
} from '@/domain/tournament/group-advancement';
import { AllowGroupTieBreakerDialog } from '@/features/group-stage/AllowGroupTieBreakerDialog';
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
  const router = useRouter();
  const t = useTranslations('Tournament');
  const tCommon = useTranslations('Common');
  const tGroup = useTranslations('GroupStage');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedTieForModal, setSelectedTieForModal] = useState<TiedCutoffInfo | null>(null);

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
      const groupCount = prior?.format === 'round_robin' ? 1 : (prior?.groupCount ?? 1);
      const groupStandings = getGroupStandings(progress.currentPhaseMatches, players as PlayerRow[], groupCount);
      const partition = partitionGroupStandings(
        groupStandings,
        prior.qualifiersPerGroup,
        Boolean(prior.extraQualifierForLargerGroups)
      );
      const candidates = rankWildcardCandidates(
        groupStandings,
        prior.qualifiersPerGroup,
        Boolean(prior.extraQualifierForLargerGroups),
        progress.currentPhaseMatches
      );

      return {
        priorPhase: prior,
        currentPhaseIndex: pIndex,
        directQualifiers: partition.qualifiers,
        wildcardCandidates: candidates,
      };
    }, [progress, phases, players]);

  const nextPhase = phases[currentPhaseIndex + 1];

  const unresolvedGroupTies = useMemo(() => {
    if (progress.status !== 'advance') return [];
    const pIndex = progress.currentPhaseIndex;
    const prior = phases[pIndex];
    if (prior?.format !== 'groups' && prior?.format !== 'round_robin') return [];
    const groupCount = prior?.format === 'round_robin' ? 1 : (prior?.groupCount ?? 1);
    const groupStandings = getGroupStandings(progress.currentPhaseMatches, players as PlayerRow[], groupCount);
    const ties: TiedCutoffInfo[] = [];
    for (let g = 1; g <= groupCount; g++) {
      const gStandings = groupStandings[g - 1] ?? [];
      const tie = detectGroupTieBreaks(g, gStandings, prior.qualifiersPerGroup, progress.currentPhaseMatches);
      if (tie && tie.status === 'needed') {
        ties.push(tie);
      }
    }
    return ties;
  }, [progress, phases, players]);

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
  const prevOpenRef = React.useRef(false);

  // Sync initial selection ONLY when the dialog transitions to open, preserving user choices during live updates
  React.useEffect(() => {
    if (open && !prevOpenRef.current) {
      setSelectedIds(initialSelectedIds);
      setErrorMessage(null);
    }
    prevOpenRef.current = open;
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
      } else if (typeof window !== 'undefined') {
        router.replace(window.location.pathname);
      }
    } catch (err) {
      setErrorMessage((err as Error).message || t('advancementDialog.genericError'));
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader
          icon={<Trophy className="size-5 text-muted-foreground shrink-0" />}
          title={
            <span className="flex items-center gap-2">
              <span>{t('advancementDialog.title')}</span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                ({resolvePhaseName(priorPhase, 'phases.groupsTitle')}
                <ChevronRight className="size-3 text-muted-foreground" />
                {resolvePhaseName(nextPhase, 'phases.knockoutTitle')})
              </span>
            </span>
          }
          description={t('advancementDialog.desc')}
          onClose={() => onOpenChange(false)}
        />

        <DialogBody className="gap-6">
          {/* Unresolved Cutline Ties Alert */}
          {unresolvedGroupTies.map((tie) => (
            <div
              key={tie.groupNumber}
              className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs text-amber-300"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0 text-amber-400" />
                <span>
                  {tGroup('tieAtCutlineAlert', {
                    letter: formatGroupLetter(tie.groupNumber),
                    p1: tie.tiedPlayers[0]?.nickname || '',
                    p2: tie.tiedPlayers[1]?.nickname || '',
                  })}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSelectedTieForModal(tie)}
                className="h-7 px-2.5 text-[11px] font-bold border-amber-500/40 text-amber-300 hover:bg-amber-500/10 gap-1 shrink-0 self-end sm:self-auto"
              >
                <Swords className="size-3" />
                <span>{tGroup('allowTieBreakBtn')}</span>
              </Button>
            </div>
          ))}

          {/* Sizing & BYE Metrics Divided Strip */}
          <div className="flex items-stretch divide-x divide-border/40 rounded-2xl border border-border/40 bg-card/40 text-center min-w-0 w-full shadow-2xs overflow-x-auto stylized-scrollbar">
            <div className="flex-1 py-2.5 px-3 min-w-[120px] flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-foreground leading-tight">
                {selectedCount}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground flex items-center gap-1 tracking-wider leading-none">
                <UserCheck className="size-3 text-primary" />
                {t('advancementDialog.selectedQualifiers')}
              </span>
            </div>

            <div className="flex-1 py-2.5 px-3 min-w-[120px] flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg text-foreground leading-tight">
                {metrics.bracketSize}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                {t('bracketSimulation.metrics.gridSize')}
              </span>
            </div>

            <div className="flex-1 py-2.5 px-3 min-w-[120px] flex flex-col items-center justify-center gap-0.5">
              <span className="font-mono font-extrabold text-base sm:text-lg leading-tight text-foreground">
                {metrics.byes}
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase font-bold text-muted-foreground tracking-wider leading-none">
                {t('bracketSimulation.metrics.byes')}
              </span>
            </div>

            <div className="flex-1 py-2.5 px-3 min-w-[120px] flex flex-col items-center justify-center gap-0.5">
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
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                {t('advancementDialog.directQualifiers')} ({directQualifiers.length})
              </h4>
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

              <div className="border-y border-border/40 overflow-hidden -mx-5 bg-card/10">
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

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
          >
            {tCommon('cancel')}
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={isSubmitting || selectedCount < 2}
            onClick={handleConfirm}
            className="gap-2"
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

    {selectedTieForModal && (
      <AllowGroupTieBreakerDialog
        open={Boolean(selectedTieForModal)}
        onOpenChange={(op) => !op && setSelectedTieForModal(null)}
        tournamentId={tournamentId}
        groupNumber={selectedTieForModal.groupNumber}
        tiedPlayers={selectedTieForModal.tiedPlayers}
        onSuccess={() => {
          setSelectedTieForModal(null);
          onOpenChange(false);
          if (onSuccess) onSuccess();
        }}
      />
    )}
  </>
  );
}
