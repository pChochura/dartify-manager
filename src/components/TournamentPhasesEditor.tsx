'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import { Check, Info, Layers, Sliders, Sparkles, Target, Trophy, UserCheck, Users } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Counter } from '@/components/ui/counter';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  getEliminationRounds,
  getGroupDistribution,
  recommendGroupCount,
  type TournamentPhase,
} from '@/domain/tournament/phases';

export interface TournamentPhasesEditorProps {
  phases: TournamentPhase[];
  setPhases: Dispatch<SetStateAction<TournamentPhase[]>>;
  playerCount: number;
  baseGameMode: string;
  baseLegsToWin?: number;
  onUpdateBaseLegs?: (legs: number) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
  unboxed?: boolean;
  hideHeader?: boolean;
  className?: string;
  disabled?: boolean;
}

interface GameModeDialogTarget {
  type: 'phase' | 'round';
  phaseIndex: number;
  roundNumber?: number;
  roundTitle?: string;
}

const STANDARD_MODES = ['501', '301', '701', '1001', 'cricket'];
const GROUP_PRESETS = [2, 4, 8];
const QUALIFIER_PRESETS = [1, 2, 3, 4];
const WILDCARD_PRESETS = [0, 1, 2, 4];
const LEGS_PRESETS = [1, 2, 3, 4, 5];

export function TournamentPhasesEditor({
  phases,
  setPhases,
  playerCount,
  baseGameMode,
  baseLegsToWin = 2,
  onUpdateBaseLegs,
  t,
  unboxed = false,
  hideHeader = false,
  className,
  disabled = false,
}: TournamentPhasesEditorProps) {
  const [modeDialogTarget, setModeDialogTarget] = useState<GameModeDialogTarget | null>(null);

  const updatePhase = (index: number, update: Partial<TournamentPhase>) => {
    setPhases((current) =>
      current.map((phase, phaseIndex) =>
        phaseIndex === index ? { ...phase, ...update } : phase
      )
    );
  };

  const activeDialogPhase =
    modeDialogTarget !== null ? phases[modeDialogTarget.phaseIndex] : null;
  const isRoundDialog = modeDialogTarget?.type === 'round';
  const currentTargetRound =
    isRoundDialog && modeDialogTarget?.roundNumber ? modeDialogTarget.roundNumber : null;

  const currentDialogSelectedMode = isRoundDialog
    ? (currentTargetRound && activeDialogPhase?.roundGameModes?.[currentTargetRound]) ||
      activeDialogPhase?.gameMode ||
      baseGameMode
    : (activeDialogPhase?.gameMode || baseGameMode);

  const isDialogTargetOverridden = isRoundDialog
    ? Boolean(currentTargetRound && activeDialogPhase?.roundGameModes?.[currentTargetRound])
    : Boolean(activeDialogPhase?.gameMode && activeDialogPhase.gameMode !== baseGameMode);

  const handleSelectDialogMode = (modeKey: string) => {
    if (!modeDialogTarget) return;

    if (modeDialogTarget.type === 'phase') {
      updatePhase(modeDialogTarget.phaseIndex, {
        gameMode: modeKey === baseGameMode ? undefined : modeKey,
      });
    } else if (modeDialogTarget.type === 'round' && modeDialogTarget.roundNumber) {
      const rNum = modeDialogTarget.roundNumber;
      const currentPhaseDefault = activeDialogPhase?.gameMode || baseGameMode;
      const nextModes = { ...(activeDialogPhase?.roundGameModes || {}) };
      if (modeKey === currentPhaseDefault) {
        delete nextModes[rNum];
      } else {
        nextModes[rNum] = modeKey;
      }
      updatePhase(modeDialogTarget.phaseIndex, {
        roundGameModes: Object.keys(nextModes).length > 0 ? nextModes : null,
      });
    }

    setModeDialogTarget(null);
  };

  const handleResetDialogToDefault = () => {
    if (!modeDialogTarget) return;

    if (modeDialogTarget.type === 'phase') {
      updatePhase(modeDialogTarget.phaseIndex, { gameMode: undefined });
    } else if (modeDialogTarget.type === 'round' && modeDialogTarget.roundNumber) {
      const nextModes = { ...(activeDialogPhase?.roundGameModes || {}) };
      delete nextModes[modeDialogTarget.roundNumber];
      updatePhase(modeDialogTarget.phaseIndex, {
        roundGameModes: Object.keys(nextModes).length > 0 ? nextModes : null,
      });
    }

    setModeDialogTarget(null);
  };

  const labelClassName =
    'text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5';

  const formatRoundMatches = (count: number) => {
    const isPl =
      t('phases.roundMatchesCountFew', { count }) !== 'phases.roundMatchesCountFew' &&
      t('phases.roundMatchesCountFew', { count }) !== '{count} matches';
    if (isPl) {
      const abs = Math.abs(count);
      if (abs === 1) return t('phases.roundMatchesCountOne', { count });
      const mod10 = abs % 10;
      const mod100 = abs % 100;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return t('phases.roundMatchesCountFew', { count });
      }
      return t('phases.roundMatchesCount', { count });
    }
    return count === 1
      ? t('phases.roundMatchesCountOne', { count })
      : t('phases.roundMatchesCount', { count });
  };

  return (
    <section
      className={cn(
        'flex flex-col gap-4',
        unboxed
          ? 'p-0'
          : 'rounded-2xl border border-border/50 bg-card/20 backdrop-blur-xs p-4 sm:p-5',
        className
      )}
    >
      {!unboxed && !hideHeader && (
        <div className="flex flex-col gap-1 pb-1">
          <h2 className="text-sm font-bold tracking-tight text-foreground">
            {t('phases.title')}
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t('phases.description')}
          </p>
        </div>
      )}

      {/* Phases separated by clean hairline dividers (no nested card boxes) */}
      <div className="flex flex-col divide-y divide-border/40">
        {phases.map((phase, index) => {
          const isGroupStage = phase.format === 'groups' || phase.format === 'round_robin';
          const isElimination =
            phase.format === 'single_elimination' || phase.format === 'double_elimination';

          // Compute advancing players from previous phase or current player capacity
          let incomingPlayers = playerCount;
          if (index > 0 && phases[index - 1]) {
            const prev = phases[index - 1];
            if (prev.format === 'groups' || prev.format === 'round_robin') {
              const dist = getGroupDistribution(
                playerCount,
                prev.format === 'round_robin' ? 1 : prev.groupCount,
                prev.qualifiersPerGroup,
                Boolean(prev.extraQualifierForLargerGroups)
              );
              incomingPlayers = dist.totalQualifiers;
            }
          }

          // Elimination rounds ladder if per-round is active
          const eliminationRounds = isElimination
            ? getEliminationRounds(incomingPlayers)
            : [];
          const isGranular =
            Boolean(phase.roundLegsToWin && Object.keys(phase.roundLegsToWin).length > 0);

          const currentPhaseGameMode = phase.gameMode || baseGameMode;

          return (
            <div
              key={`${index}-${phase.format}`}
              className="flex flex-col gap-4 py-5 first:pt-1 last:pb-0"
            >
              {/* Phase Header */}
              <div className="flex items-center justify-between gap-2 pb-1">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0">
                    {t('phases.phaseNumber', { number: index + 1 })}
                  </span>
                  <div className="flex items-center gap-1.5 font-bold text-sm text-foreground">
                    {isGroupStage ? (
                      <>
                        <Users className="size-4 text-primary shrink-0" />
                        <span>
                          {phase.format === 'round_robin'
                            ? t('bracketsShort.round_robin')
                            : t('phases.groupStage')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Trophy className="size-4 text-primary shrink-0" />
                        <span>
                          {phase.format === 'double_elimination'
                            ? t('bracketsShort.double_elimination')
                            : t('phases.knockoutStage')}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Subtitle badge: incoming or group players */}
                <span className="text-[11px] font-mono text-muted-foreground bg-muted/20 px-2 py-0.5 rounded-md border border-border/40 shrink-0">
                  {isGroupStage
                    ? `${playerCount} ${t('playersCountLabel')}`
                    : index > 0
                    ? t('phases.incomingPlayersKnockout', { count: incomingPlayers })
                    : t('phases.incomingPlayersDirect', { count: incomingPlayers })}
                </span>
              </div>

              {/* Group Phase Controls */}
              {isGroupStage && (
                <div className="flex flex-col gap-4">
                  {phase.format === 'groups' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Group Count */}
                      <div className="flex flex-col gap-1.5">
                        <Label className={labelClassName}>
                          <Users className="size-3.5 text-muted-foreground" />
                          <span>{t('phases.groupCount')}</span>
                        </Label>
                        <div className="flex flex-col gap-2 w-full">
                          <Counter
                            min={1}
                            max={Math.max(2, Math.floor(playerCount / 2))}
                            value={phase.groupCount}
                            disabled={disabled}
                            onChange={(nextCount) => updatePhase(index, { groupCount: nextCount })}
                            ariaLabel={t('phases.groupCount')}
                            className="w-full sm:w-auto"
                          />

                          {/* Quick Chips (dropped to next line) */}
                          <div className="grid grid-cols-3 gap-1.5 w-full">
                            {GROUP_PRESETS.map((preset) => (
                              <Button
                                key={preset}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={disabled || preset > Math.max(2, Math.floor(playerCount / 2))}
                                onClick={() => updatePhase(index, { groupCount: preset })}
                                className={cn(
                                  'h-8 px-2 sm:px-3 rounded-control text-xs font-mono font-semibold leading-tight transition-all border flex items-center justify-center text-center w-full',
                                  phase.groupCount === preset
                                    ? 'bg-card text-foreground font-bold border-border/60 hover:bg-card hover:text-foreground'
                                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                                )}
                              >
                                {preset}
                              </Button>
                            ))}
                          </div>
                        </div>
                        <span className="text-[10px] text-muted-foreground mt-0.5">
                          {t('phases.groupRecommendation', {
                            count: recommendGroupCount(playerCount),
                            players: playerCount,
                          })}
                        </span>
                      </div>

                      {/* Qualifiers Per Group */}
                      <div className="flex flex-col gap-1.5">
                        <Label className={labelClassName}>
                          <Trophy className="size-3.5 text-muted-foreground" />
                          <span>{t('phases.qualifiers')}</span>
                        </Label>
                        <div className="flex flex-col gap-2 w-full">
                          <Counter
                            min={1}
                            max={8}
                            value={phase.qualifiersPerGroup}
                            disabled={disabled}
                            onChange={(nextQual) => updatePhase(index, { qualifiersPerGroup: nextQual })}
                            ariaLabel={t('phases.qualifiers')}
                            className="w-full sm:w-auto"
                          />

                          {/* Quick Chips (dropped to next line) */}
                          <div className="grid grid-cols-4 gap-1.5 w-full">
                            {QUALIFIER_PRESETS.map((preset) => (
                              <Button
                                key={preset}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={disabled}
                                onClick={() => updatePhase(index, { qualifiersPerGroup: preset })}
                                className={cn(
                                  'h-8 px-2 sm:px-3 rounded-control text-xs font-mono font-semibold leading-tight transition-all border flex items-center justify-center text-center w-full',
                                  phase.qualifiersPerGroup === preset
                                    ? 'bg-card text-foreground font-bold border-border/60 hover:bg-card hover:text-foreground'
                                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                                )}
                              >
                                {preset}
                              </Button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Extra Qualifier for Larger Groups Chip Selector (flat, unboxed) */}
                  {phase.format === 'groups' && (
                    <div className="flex flex-col gap-2 pt-1">
                      <div className="flex flex-col gap-1.5">
                        <Label className={labelClassName}>
                          <UserCheck className="size-3.5 text-muted-foreground" />
                          <span>{t('phases.qualifierModeLabel')}</span>
                        </Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            disabled={disabled}
                            onClick={() => {
                              updatePhase(index, { extraQualifierForLargerGroups: false });
                            }}
                            className={cn(
                              'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                              !phase.extraQualifierForLargerGroups
                                ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                            )}
                          >
                            <span className="text-xs font-semibold text-foreground">
                              {t('phases.qualifierModeEqual')}
                            </span>
                            <span className="text-[11px] text-muted-foreground leading-tight">
                              {t('phases.qualifierModeEqualDesc')}
                            </span>
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            disabled={disabled}
                            onClick={() => {
                              updatePhase(index, { extraQualifierForLargerGroups: true });
                            }}
                            className={cn(
                              'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                              phase.extraQualifierForLargerGroups
                                ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                            )}
                          >
                            <span className="text-xs font-semibold text-foreground">
                              {t('phases.qualifierModeExtra')}
                            </span>
                            <span className="text-[11px] text-muted-foreground leading-tight">
                              {t('phases.qualifierModeExtraDesc')}
                            </span>
                          </Button>
                        </div>
                      </div>

                      {/* Dynamic Group Size and Qualifier Distribution Hint (Info style) */}
                      {(() => {
                        const dist = getGroupDistribution(
                          playerCount,
                          phase.groupCount,
                          phase.qualifiersPerGroup,
                          Boolean(phase.extraQualifierForLargerGroups)
                        );
                        const wildcards = phase.wildcardCount ?? 0;
                        const totalAdvancing = dist.totalQualifiers + wildcards;
                        return (
                          <div className="flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/25 px-3 py-2 rounded-xl mt-0.5">
                            <Info className="size-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                            <span className="leading-snug">
                              {dist.largerGroupsCount > 0
                                ? t('phases.groupsDistributionSummary', {
                                    largerGroups: dist.largerGroupsCount,
                                    largerSize: dist.largerSize,
                                    smallerGroups: dist.smallerGroupsCount,
                                    smallerSize: dist.smallerSize,
                                    totalQualifiers: totalAdvancing,
                                  })
                                : t('phases.groupsEvenSummary', {
                                    count: dist.groupSizes.length,
                                    size: dist.smallerSize,
                                    totalQualifiers: totalAdvancing,
                                  })}
                              {wildcards > 0 && ` (${t('phases.directCount', { count: dist.totalQualifiers })} + ${t('phases.wildcardsCount', { count: wildcards })})`}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Wildcards / Best-place Finishers Promotion */}
                      <div className="flex flex-col gap-1.5 pt-1">
                        <Label className={labelClassName}>
                          <Sparkles className="size-3.5 text-muted-foreground" />
                          <span>{t('phases.wildcards')}</span>
                        </Label>
                        <div className="flex flex-col gap-2 w-full">
                          <Counter
                            min={0}
                            max={8}
                            value={phase.wildcardCount ?? 0}
                            disabled={disabled}
                            onChange={(nextWc) => updatePhase(index, { wildcardCount: nextWc })}
                            ariaLabel={t('phases.wildcards')}
                            className="w-full sm:w-auto"
                          />

                          {/* Quick Chips (dropped to next line) */}
                          <div className="grid grid-cols-4 gap-1.5 w-full">
                            {WILDCARD_PRESETS.map((preset) => (
                              <Button
                                key={preset}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={disabled}
                                onClick={() => updatePhase(index, { wildcardCount: preset })}
                                className={cn(
                                  'h-8 px-2 sm:px-3 rounded-control text-xs font-mono font-semibold leading-tight transition-all border flex items-center justify-center text-center w-full',
                                  (phase.wildcardCount ?? 0) === preset
                                    ? 'bg-card text-foreground font-bold border-border/60 hover:bg-card hover:text-foreground'
                                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                                )}
                              >
                                {preset}
                              </Button>
                            ))}
                          </div>
                        </div>
                        <span className="text-[11px] text-muted-foreground leading-tight">
                          {t('phases.wildcardsDesc')}
                        </span>
                      </div>

                      {/* Advancement Mode Selection (Automatic vs Review) */}
                      <div className="flex flex-col gap-1.5 pt-1">
                        <Label className={labelClassName}>
                          <Sliders className="size-3.5 text-muted-foreground" />
                          <span>{t('phases.advancementModeLabel')}</span>
                        </Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            disabled={disabled}
                            onClick={() => updatePhase(index, { manualAdvancementReview: false })}
                            className={cn(
                              'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                              !phase.manualAdvancementReview
                                ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                            )}
                          >
                            <span className="text-xs font-semibold text-foreground">
                              {t('phases.advancementAutomatic')}
                            </span>
                            <span className="text-[11px] text-muted-foreground leading-tight">
                              {t('phases.advancementAutomaticDesc')}
                            </span>
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            disabled={disabled}
                            onClick={() => updatePhase(index, { manualAdvancementReview: true })}
                            className={cn(
                              'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                              phase.manualAdvancementReview
                                ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                            )}
                          >
                            <span className="text-xs font-semibold text-foreground">
                              {t('phases.advancementReview')}
                            </span>
                            <span className="text-[11px] text-muted-foreground leading-tight">
                              {t('phases.advancementReviewDesc')}
                            </span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Group Phase Format & Length */}
                  <div
                    className={cn(
                      'pt-1',
                      phases.length > 1
                        ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
                        : 'flex flex-col gap-4'
                    )}
                  >
                    {phases.length > 1 && (
                      <div className="flex flex-col gap-1.5">
                        <Label className={labelClassName}>
                          <Target className="size-3.5 text-muted-foreground" />
                          <span>{t('gameModeLabel')}</span>
                        </Label>
                        <div className="flex items-center gap-2">
                          <div
                            className={cn(
                              'h-9 px-3 rounded-xl font-mono font-bold text-xs flex items-center border transition-colors shadow-xs',
                              phase.gameMode && phase.gameMode !== baseGameMode
                                ? 'bg-card text-primary border-primary/40'
                                : 'bg-card text-foreground border-border/60'
                            )}
                          >
                            {t(`modesShort.${currentPhaseGameMode}`) || currentPhaseGameMode}
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={disabled}
                            onClick={() =>
                              setModeDialogTarget({ type: 'phase', phaseIndex: index })
                            }
                            className="h-9 px-3 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground border-border/40 hover:border-border/60"
                          >
                            {t('change')}
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Legs to win */}
                    <div className="flex flex-col gap-1.5">
                      <Label className={labelClassName}>
                        <Layers className="size-3.5 text-muted-foreground" />
                        <span>{t('matchLength')}</span>
                      </Label>
                      <div className="flex flex-col gap-2 w-full">
                        <Counter
                          min={1}
                          max={15}
                          value={phase.legsToWin ?? baseLegsToWin}
                          disabled={disabled}
                          onChange={(next) => {
                            updatePhase(index, { legsToWin: next });
                            if (index === 0) onUpdateBaseLegs?.(next);
                          }}
                          ariaLabel={t('matchLength')}
                          className="w-full sm:w-auto"
                        />

                        {/* Quick Presets (dropped to next line) */}
                        <div className="grid grid-cols-5 gap-1.5 w-full">
                          {LEGS_PRESETS.map((preset) => {
                            const isSelected = (phase.legsToWin ?? baseLegsToWin) === preset;
                            return (
                              <Button
                                key={preset}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={disabled}
                                onClick={() => {
                                  updatePhase(index, { legsToWin: preset });
                                  if (index === 0) onUpdateBaseLegs?.(preset);
                                }}
                                className={cn(
                                  'min-h-8 py-1.5 px-2 sm:px-3 rounded-control text-xs font-mono font-semibold leading-tight transition-all border flex items-center justify-center text-center w-full h-auto',
                                  isSelected
                                    ? 'bg-card text-foreground font-bold border-border/60 hover:bg-card hover:text-foreground'
                                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                                )}
                              >
                                {preset}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {phases.length === 1 && (
                      <div className="flex flex-col gap-1.5 pt-1">
                        <Label className={labelClassName}>
                          <Trophy className="size-3.5 text-muted-foreground" />
                          <span>{t('phases.thirdPlaceMatchLabel')}</span>
                        </Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                          <Button
                            type="button"
                            variant="outline"
                            disabled={disabled}
                            onClick={() => updatePhase(index, { hasThirdPlaceMatch: false })}
                            className={cn(
                              'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                              !phase.hasThirdPlaceMatch
                                ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                            )}
                          >
                            <span className="text-xs font-semibold text-foreground">
                              {t('phases.thirdPlaceJoint')}
                            </span>
                            <span className="text-[11px] text-muted-foreground leading-tight">
                              {t('phases.thirdPlaceJointDesc')}
                            </span>
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            disabled={disabled}
                            onClick={() => updatePhase(index, { hasThirdPlaceMatch: true })}
                            className={cn(
                              'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                              phase.hasThirdPlaceMatch
                                ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                            )}
                          >
                            <span className="text-xs font-semibold text-foreground">
                              {t('phases.thirdPlacePlayoff')}
                            </span>
                            <span className="text-[11px] text-muted-foreground leading-tight">
                              {t('phases.thirdPlacePlayoffDesc')}
                            </span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Elimination Phase Controls */}
              {isElimination && (
                <div className="flex flex-col gap-4">
                  {/* Double Elimination Cutoff Switcher (Top 8 / Quarter-Finals vs Traditional Full DE) */}
                  {phase.format === 'double_elimination' && (
                    <div className="flex flex-col gap-1.5">
                      <Label className={labelClassName}>
                        <Trophy className="size-3.5 text-muted-foreground" />
                        <span>{t('phases.singleEliminationCutoff')}</span>
                      </Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={disabled}
                          onClick={() => updatePhase(index, { singleEliminationCutoff: true })}
                          className={cn(
                            'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                            phase.singleEliminationCutoff !== false
                              ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                              : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                          )}
                        >
                          <span className="text-xs font-semibold text-foreground">
                            {t('phases.singleEliminationCutoffOn')}
                          </span>
                          <span className="text-[11px] text-muted-foreground leading-tight">
                            {t('phases.singleEliminationCutoffOnDesc')}
                          </span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          disabled={disabled}
                          onClick={() => updatePhase(index, { singleEliminationCutoff: false })}
                          className={cn(
                            'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                            phase.singleEliminationCutoff === false
                              ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                              : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                          )}
                        >
                          <span className="text-xs font-semibold text-foreground">
                            {t('phases.singleEliminationCutoffOff')}
                          </span>
                          <span className="text-[11px] text-muted-foreground leading-tight">
                            {t('phases.singleEliminationCutoffOffDesc')}
                          </span>
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Third Place Match Switcher (Bronze Playoff) */}
                  {(phase.format === 'single_elimination' || phase.singleEliminationCutoff !== false) && (
                    <div className="flex flex-col gap-1.5">
                      <Label className={labelClassName}>
                        <Trophy className="size-3.5 text-muted-foreground" />
                        <span>{t('phases.thirdPlaceMatchLabel')}</span>
                      </Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={disabled}
                          onClick={() => updatePhase(index, { hasThirdPlaceMatch: false })}
                          className={cn(
                            'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                            !phase.hasThirdPlaceMatch
                              ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                              : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                          )}
                        >
                          <span className="text-xs font-semibold text-foreground">
                            {t('phases.thirdPlaceJoint')}
                          </span>
                          <span className="text-[11px] text-muted-foreground leading-tight">
                            {t('phases.thirdPlaceJointDesc')}
                          </span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          disabled={disabled}
                          onClick={() => updatePhase(index, { hasThirdPlaceMatch: true })}
                          className={cn(
                            'p-2.5 rounded-xl border text-left flex flex-col items-start justify-start gap-0.5 transition-all h-auto w-full font-normal whitespace-normal',
                            phase.hasThirdPlaceMatch
                              ? 'bg-card text-foreground border-border/60 shadow-xs hover:bg-card hover:text-foreground'
                              : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                          )}
                        >
                          <span className="text-xs font-semibold text-foreground">
                            {t('phases.thirdPlacePlayoff')}
                          </span>
                          <span className="text-[11px] text-muted-foreground leading-tight">
                            {t('phases.thirdPlacePlayoffDesc')}
                          </span>
                        </Button>
                      </div>
                    </div>
                  )}

                  <div
                    className={cn(
                      phases.length > 1
                        ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
                        : 'flex flex-col gap-4'
                    )}
                  >
                    {phases.length > 1 && (
                      <div className="flex flex-col gap-1.5">
                        <Label className={labelClassName}>
                          <Target className="size-3.5 text-muted-foreground" />
                          <span>{t('gameModeLabel')}</span>
                        </Label>
                        <div className="flex items-center gap-2">
                          <div
                            className={cn(
                              'h-9 px-3 rounded-xl font-mono font-bold text-xs flex items-center border transition-colors shadow-xs',
                              phase.gameMode && phase.gameMode !== baseGameMode
                                ? 'bg-card text-primary border-primary/40'
                                : 'bg-card text-foreground border-border/60'
                            )}
                          >
                            {t(`modesShort.${currentPhaseGameMode}`) || currentPhaseGameMode}
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={disabled}
                            onClick={() =>
                              setModeDialogTarget({ type: 'phase', phaseIndex: index })
                            }
                            className="h-9 px-3 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground border-border/40 hover:border-border/60"
                          >
                            {t('change')}
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Legs Mode Switcher: Unified vs Granular (Unboxed chips) */}
                    <div className="flex flex-col gap-1.5">
                      <Label className={labelClassName}>
                        <Layers className="size-3.5 text-muted-foreground" />
                        <span>{t('phases.matchLengthPerPhase')}</span>
                      </Label>

                      <div className="grid grid-cols-2 gap-2 w-full">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={disabled}
                          onClick={() => {
                            updatePhase(index, {
                              roundLegsToWin: null,
                              roundGameModes: null,
                            });
                          }}
                          className={cn(
                            'min-h-9 sm:min-h-8 py-1.5 px-3 rounded-xl text-xs font-semibold leading-tight transition-all border flex items-center justify-center text-center w-full h-auto',
                            !isGranular
                              ? 'bg-card text-foreground font-semibold shadow-xs border-border/60 hover:bg-card hover:text-foreground'
                              : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                          )}
                        >
                          {t('phases.legsUnified')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={disabled}
                          onClick={() => {
                            const defaultRounds: Record<number, number> = {};
                            const baseLegs = phase.legsToWin ?? baseLegsToWin;
                            eliminationRounds.forEach((r, idx) => {
                              defaultRounds[r.roundNumber] = baseLegs + Math.floor(idx / 2);
                            });
                            updatePhase(index, {
                              roundLegsToWin: defaultRounds,
                            });
                          }}
                          className={cn(
                            'min-h-9 sm:min-h-8 py-1.5 px-3 rounded-xl text-xs font-semibold leading-tight transition-all border flex items-center justify-center text-center w-full h-auto',
                            isGranular
                              ? 'bg-card text-foreground font-semibold shadow-xs border-border/60 hover:bg-card hover:text-foreground'
                              : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                          )}
                        >
                          {t('phases.legsGranular')}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Unified Legs Controls */}
                  {!isGranular && (
                    <div className="flex flex-col gap-1.5 pt-1">
                      <Label className={labelClassName}>
                        <span>{t('matchLength')}</span>
                      </Label>
                      <div className="flex flex-col gap-2 w-full">
                        <Counter
                          min={1}
                          max={21}
                          value={phase.legsToWin ?? baseLegsToWin}
                          disabled={disabled}
                          onChange={(next) => {
                            updatePhase(index, { legsToWin: next });
                            if (index === 0) onUpdateBaseLegs?.(next);
                          }}
                          ariaLabel={t('matchLength')}
                          className="w-full sm:w-auto"
                        />

                        {/* Quick Presets (dropped to next line) */}
                        <div className="grid grid-cols-5 gap-1.5 w-full">
                          {LEGS_PRESETS.map((preset) => {
                            const isSelected = (phase.legsToWin ?? baseLegsToWin) === preset;
                            return (
                              <Button
                                key={preset}
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={disabled}
                                onClick={() => {
                                  updatePhase(index, { legsToWin: preset });
                                  if (index === 0) onUpdateBaseLegs?.(preset);
                                }}
                                className={cn(
                                  'min-h-8 py-1.5 px-2 sm:px-3 rounded-control text-xs font-mono font-semibold leading-tight transition-all border flex items-center justify-center text-center w-full h-auto',
                                  isSelected
                                    ? 'bg-card text-foreground font-bold border-border/60 hover:bg-card hover:text-foreground'
                                    : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                                )}
                              >
                                {preset}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Granular Per-Round Ladder Controls (Flat list with hairline dividers, no nested box) */}
                  {isGranular && (
                    <div className="flex flex-col gap-2 pt-3 border-t border-border/40">
                      <div className="flex items-center justify-between pb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          {t('phases.perRoundSettings')}
                        </span>
                        {phase.format === 'double_elimination' && (
                          <span className="text-[10px] text-muted-foreground italic">
                            {t('phases.doubleElimLoserNote', {
                              legs: phase.legsToWin ?? baseLegsToWin,
                            })}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col divide-y divide-border/40">
                        {eliminationRounds.map((round) => {
                          const phaseDefaultLegs = phase.legsToWin ?? baseLegsToWin;
                          const isOverridden =
                            phase.roundLegsToWin?.[round.roundNumber] !== undefined;
                          const roundLegs = isOverridden
                            ? phase.roundLegsToWin![round.roundNumber]
                            : phaseDefaultLegs;

                          const roundMode = phase.roundGameModes?.[round.roundNumber];
                          const activeMode = roundMode || currentPhaseGameMode;

                          return (
                            <div
                              key={round.roundNumber}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                            >
                              {/* Round Name & Matches Subtitle */}
                              <div className="flex flex-col min-w-[110px] shrink-0">
                                <span className="text-xs font-bold text-foreground">
                                  {t(`visualizer.${round.roundTitleKey}`, {
                                    round: round.roundNumber,
                                  }) || round.roundNameFallback}
                                </span>
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  {formatRoundMatches(round.matchesCount)}
                                </span>
                              </div>

                              {/* Format Chips: Legs + Game Mode (no popup, short values) */}
                              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                                {/* Legs Stepper + Quick Presets */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] uppercase font-bold text-muted-foreground mr-0.5 shrink-0">
                                    {t('phases.matchLengthShort')}:
                                  </span>
                                  <Counter
                                    size="sm"
                                    min={1}
                                    max={21}
                                    value={roundLegs}
                                    disabled={disabled}
                                    onChange={(next) => {
                                      updatePhase(index, {
                                        roundLegsToWin: {
                                          ...(phase.roundLegsToWin || {}),
                                          [round.roundNumber]: next,
                                        },
                                      });
                                    }}
                                    ariaLabel={`${round.roundNameFallback} ${t('phases.matchLengthShort')}`}
                                  />

                                  {/* Quick Chips: 2, 3, 4, 5 */}
                                  <div className="flex items-center gap-1">
                                    {[2, 3, 4, 5].map((preset) => {
                                      const isSelected = roundLegs === preset;
                                      return (
                                        <Button
                                          key={preset}
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          disabled={disabled}
                                          onClick={() => {
                                            updatePhase(index, {
                                              roundLegsToWin: {
                                                ...(phase.roundLegsToWin || {}),
                                                [round.roundNumber]: preset,
                                              },
                                            });
                                          }}
                                          className={cn(
                                            'size-8 p-0 rounded-control text-xs font-mono font-semibold flex items-center justify-center transition-all border',
                                            isSelected
                                              ? 'bg-card text-foreground font-bold border-border/60 hover:bg-card hover:text-foreground'
                                              : 'border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                                          )}
                                        >
                                          {preset}
                                        </Button>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Game Mode Display + Change Button */}
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[10px] uppercase font-bold text-muted-foreground shrink-0">
                                    {t('phases.gameModeShort')}:
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <span
                                      className={cn(
                                        'h-8 px-2.5 rounded-xl text-xs font-mono font-bold flex items-center border',
                                        roundMode
                                          ? 'bg-card text-primary border-primary/40 shadow-xs'
                                          : 'bg-muted/20 text-foreground border-border/50'
                                      )}
                                    >
                                      {t(`modesShort.${activeMode}`) || activeMode}
                                    </span>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      disabled={disabled}
                                      onClick={() =>
                                        setModeDialogTarget({
                                          type: 'round',
                                          phaseIndex: index,
                                          roundNumber: round.roundNumber,
                                          roundTitle:
                                            t(`visualizer.${round.roundTitleKey}`, {
                                              round: round.roundNumber,
                                            }) || round.roundNameFallback,
                                        })
                                      }
                                      className="h-8 px-2.5 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground border-border/40 hover:border-border/60"
                                    >
                                      {t('change')}
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Game Mode Selection Dialog */}
      <Dialog
        open={modeDialogTarget !== null}
        onOpenChange={(open) => {
          if (!open) setModeDialogTarget(null);
        }}
      >
        <DialogContent size="sm">
          <DialogHeader
            icon={<Target className="size-5 text-muted-foreground shrink-0" />}
            title={t('phases.changeGameModeTitle')}
            description={
              modeDialogTarget?.type === 'round'
                ? t('phases.changeGameModeDesc', {
                    target: modeDialogTarget.roundTitle || '',
                  })
                : t('phases.changeGameModeDesc', {
                    target: t('phases.targetPhase', {
                      number: (modeDialogTarget?.phaseIndex ?? 0) + 1,
                    }),
                  })
            }
            onClose={() => setModeDialogTarget(null)}
          />

          <DialogBody className="p-4 sm:p-5 flex flex-col gap-2.5">
            <div className="flex flex-col gap-2">
              {STANDARD_MODES.map((modeKey) => {
                const isSelected = currentDialogSelectedMode === modeKey;
                return (
                  <Button
                    key={modeKey}
                    type="button"
                    variant="outline"
                    onClick={() => handleSelectDialogMode(modeKey)}
                    className={cn(
                      'flex items-center justify-between p-3 rounded-xl border text-left transition-all h-auto w-full font-normal',
                      isSelected
                        ? 'bg-card text-foreground border-border/80 ring-1 ring-border/50 shadow-xs hover:bg-card hover:text-foreground'
                        : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                    )}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-mono font-bold text-foreground">
                        {t(`modes.${modeKey}`) || modeKey}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {t(`modesShort.${modeKey}`)}
                      </span>
                    </div>
                    {isSelected && (
                      <Check className="size-4 text-primary shrink-0" />
                    )}
                  </Button>
                );
              })}
            </div>

            {isDialogTargetOverridden && (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetDialogToDefault}
                className="mt-2 w-full rounded-xl h-9 text-xs text-muted-foreground hover:text-foreground border-border/40"
              >
                {isRoundDialog
                  ? t('phases.useDefaultMode', {
                      mode: t(
                        `modesShort.${activeDialogPhase?.gameMode || baseGameMode}`
                      ),
                    })
                  : t('phases.useDefaultMode', {
                      mode: t(`modesShort.${baseGameMode}`),
                    })}
              </Button>
            )}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </section>
  );
}
