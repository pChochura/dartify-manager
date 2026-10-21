'use client';

import type { Dispatch, SetStateAction } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TooltipGuide } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
  createTournamentPhase,
  recommendGroupCount,
  type TournamentPhase,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';

interface TournamentPhasesEditorProps {
  phases: TournamentPhase[];
  setPhases: Dispatch<SetStateAction<TournamentPhase[]>>;
  playerCount: number;
  baseGameMode: string;
  t: (key: string, values?: Record<string, string | number>) => string;
  unboxed?: boolean;
  hideHeader?: boolean;
  className?: string;
}

const formats: TournamentPhaseFormat[] = [
  'groups',
  'round_robin',
  'single_elimination',
  'double_elimination',
];

export function TournamentPhasesEditor({
  phases,
  setPhases,
  playerCount,
  baseGameMode,
  t,
  unboxed = false,
  hideHeader = false,
  className,
}: TournamentPhasesEditorProps) {
  const updatePhase = (index: number, update: Partial<TournamentPhase>) => {
    setPhases((current) =>
      current.map((phase, phaseIndex) =>
        phaseIndex === index ? { ...phase, ...update } : phase
      )
    );
  };

  const movePhase = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= phases.length) return;
    setPhases((current) => {
      const reordered = [...current];
      [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
      return reordered;
    });
  };

  const addPhase = (format: TournamentPhaseFormat) => {
    setPhases((current) => {
      const phase = {
        ...createTournamentPhase(format, playerCount, current.length),
        name: t(`brackets.${format}`),
      };
      return format === 'groups' || format === 'round_robin'
        ? [phase, ...current]
        : [...current, phase];
    });
  };

  const hasStandingsPhase = phases.some(
    (phase) => phase.format === 'groups' || phase.format === 'round_robin'
  );
  const hasFinalPhase = phases.some(
    (phase) =>
      phase.format === 'single_elimination' || phase.format === 'double_elimination'
  );

  const availableFormats = formats.filter((format) => {
    const isStandings = format === 'groups' || format === 'round_robin';
    const isFinal =
      format === 'single_elimination' || format === 'double_elimination';
    return !(
      phases.length >= 8 ||
      (isStandings && hasStandingsPhase) ||
      (isFinal && hasFinalPhase)
    );
  });

  const selectClassName =
    'flex h-9 w-full rounded-xl border border-border/70 hover:border-border bg-card shadow-xs px-3 py-1.5 text-xs text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/40 transition-colors cursor-pointer';
  const inputClassName =
    'h-9 rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs text-xs font-mono focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors';
  const labelClassName =
    'text-[11px] font-bold uppercase tracking-wider text-muted-foreground';

  return (
    <section
      className={cn(
        'flex flex-col gap-3.5',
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

      <div className="flex flex-col gap-3">
        {phases.map((phase, index) => (
          <div
            key={`${index}-${phase.format}`}
            className={cn(
              'flex flex-col gap-3 transition-all',
              unboxed
                ? 'pt-3 first:pt-0 border-t border-border/40 first:border-t-0'
                : 'rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-4 sm:p-5 shadow-xs'
            )}
          >
            {/* Phase Header */}
            <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg bg-primary/10 text-primary border border-primary/20">
                  {t('phases.phaseNumber', { number: index + 1 })}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                  {t(`brackets.${phase.format}`)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <TooltipGuide content={t('phases.moveUp')}>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-7 rounded-lg border-border/60 hover:bg-muted/30"
                    disabled={index === 0}
                    onClick={() => movePhase(index, -1)}
                    aria-label={t('phases.moveUp')}
                  >
                    <ArrowUp className="size-3.5" />
                  </Button>
                </TooltipGuide>
                <TooltipGuide content={t('phases.moveDown')}>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-7 rounded-lg border-border/60 hover:bg-muted/30"
                    disabled={index === phases.length - 1}
                    onClick={() => movePhase(index, 1)}
                    aria-label={t('phases.moveDown')}
                  >
                    <ArrowDown className="size-3.5" />
                  </Button>
                </TooltipGuide>
                <TooltipGuide content={t('phases.remove')}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 rounded-lg text-muted-foreground/70 hover:text-destructive hover:bg-destructive/10"
                    disabled={phases.length <= 1}
                    onClick={() =>
                      setPhases((current) =>
                        current.filter((_, phaseIndex) => phaseIndex !== index)
                      )
                    }
                    aria-label={t('phases.remove')}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </TooltipGuide>
              </div>
            </div>

            {/* Form Fields: 2-column clean grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`phase-${index}-format`} className={labelClassName}>
                  {t('phases.format')}
                </Label>
                <select
                  id={`phase-${index}-format`}
                  className={selectClassName}
                  value={phase.format}
                  onChange={(event) =>
                    updatePhase(index, {
                      format: event.target.value as TournamentPhaseFormat,
                    })
                  }
                >
                  {formats.map((format) => {
                    const isStandings = format === 'groups' || format === 'round_robin';
                    return (
                      <option
                        key={format}
                        value={format}
                        disabled={
                          isStandings ? index !== 0 : index !== phases.length - 1
                        }
                      >
                        {t(`brackets.${format}`)}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`phase-${index}-name`} className={labelClassName}>
                  {t('phases.name')}
                </Label>
                <Input
                  id={`phase-${index}-name`}
                  value={phase.name}
                  maxLength={40}
                  onChange={(event) =>
                    updatePhase(index, { name: event.target.value })
                  }
                  className={inputClassName}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`phase-${index}-mode`} className={labelClassName}>
                  {t('gameModeLabel')}
                </Label>
                <select
                  id={`phase-${index}-mode`}
                  className={selectClassName}
                  value={phase.gameMode ?? ''}
                  onChange={(event) =>
                    updatePhase(index, { gameMode: event.target.value || null })
                  }
                >
                  <option value="">
                    {t('phases.inherit', {
                      setting: t(`modes.${baseGameMode}`) || baseGameMode,
                    })}
                  </option>
                  <option value="501">{t('modes.501')}</option>
                  <option value="301">{t('modes.301')}</option>
                  <option value="701">{t('modes.701')}</option>
                  <option value="1001">{t('modes.1001')}</option>
                  <option value="cricket">{t('modes.cricket')}</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`phase-${index}-legs`} className={labelClassName}>
                  {t('matchLength')}
                </Label>
                <Input
                  id={`phase-${index}-legs`}
                  type="number"
                  min="1"
                  max="10"
                  value={phase.legsToWin ?? ''}
                  placeholder={t('phases.inheritPlaceholder')}
                  onChange={(event) =>
                    updatePhase(index, {
                      legsToWin: event.target.value ? Number(event.target.value) : null,
                    })
                  }
                  className={inputClassName}
                />
              </div>

              {(phase.format === 'groups' || phase.format === 'round_robin') && (
                <>
                  {phase.format === 'groups' ? (
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`phase-${index}-groups`} className={labelClassName}>
                        {t('phases.groupCount')}
                      </Label>
                      <Input
                        id={`phase-${index}-groups`}
                        type="number"
                        min="1"
                        max={Math.floor(playerCount / 2)}
                        value={phase.groupCount}
                        onChange={(event) =>
                          updatePhase(index, {
                            groupCount: Math.max(1, Number(event.target.value) || 1),
                          })
                        }
                        className={inputClassName}
                      />
                      <span className="text-[10px] text-muted-foreground">
                        {t('phases.groupRecommendation', {
                          count: recommendGroupCount(playerCount),
                          players: playerCount,
                        })}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`phase-${index}-qualifiers`} className={labelClassName}>
                      {t('phases.qualifiers')}
                    </Label>
                    <Input
                      id={`phase-${index}-qualifiers`}
                      type="number"
                      min="1"
                      max={playerCount}
                      value={phase.qualifiersPerGroup}
                      onChange={(event) =>
                        updatePhase(index, {
                          qualifiersPerGroup: Math.max(1, Number(event.target.value) || 1),
                        })
                      }
                      className={inputClassName}
                    />
                  </div>
                </>
              )}

              <div className="flex flex-col gap-1.5 col-span-1 sm:col-span-2">
                <Label htmlFor={`phase-${index}-referees`} className={labelClassName}>
                  {t('phases.refereesLabel')}
                </Label>
                <select
                  id={`phase-${index}-referees`}
                  className={selectClassName}
                  value={
                    phase.hasGroupReferees === null || phase.hasGroupReferees === undefined
                      ? ''
                      : phase.hasGroupReferees
                      ? 'true'
                      : 'false'
                  }
                  onChange={(event) =>
                    updatePhase(index, {
                      hasGroupReferees:
                        event.target.value === ''
                          ? null
                          : event.target.value === 'true',
                    })
                  }
                >
                  <option value="">{t('phases.inheritReferee')}</option>
                  <option value="true">{t('phases.refereesEnabled')}</option>
                  <option value="false">{t('phases.refereesDisabled')}</option>
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Phase Pills (hidden when no phases can be added) */}
      {availableFormats.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground shrink-0">
            {t('phases.addPhase')}:
          </span>
          <div className={cn(
            'grid gap-2 w-full sm:w-auto sm:flex sm:items-center',
            availableFormats.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
          )}>
            {availableFormats.map((format) => (
              <button
                key={format}
                type="button"
                onClick={() => addPhase(format)}
                className="min-h-8 py-1.5 px-3 rounded-xl text-xs font-semibold leading-tight flex items-center justify-center text-center gap-1.5 border border-border/60 bg-card/40 text-foreground hover:bg-card hover:border-border transition-colors w-full sm:w-auto cursor-pointer"
              >
                <Plus className="size-3.5 text-primary shrink-0" />
                <span className="line-clamp-2">{t(`brackets.${format}`)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {hasStandingsPhase && !hasFinalPhase ? (
        <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
          {t('phases.needsFinal')}
        </p>
      ) : null}
    </section>
  );
}
