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
  className,
}: TournamentPhasesEditorProps) {
  const updatePhase = (index: number, update: Partial<TournamentPhase>) => {
    setPhases((current) => current.map((phase, phaseIndex) =>
      phaseIndex === index ? { ...phase, ...update } : phase
    ));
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

  const hasStandingsPhase = phases.some((phase) => phase.format === 'groups' || phase.format === 'round_robin');
  const hasFinalPhase = phases.some((phase) =>
    phase.format === 'single_elimination' || phase.format === 'double_elimination'
  );

  const selectClassName = "flex h-11 w-full rounded-xl border border-border/70 hover:border-border bg-card shadow-xs px-3.5 py-2 text-base sm:text-sm text-foreground outline-none focus:outline-none focus-visible:outline-none focus:border-primary focus-visible:border-primary focus:ring-1 focus:ring-primary/40 focus-visible:ring-1 focus-visible:ring-primary/40 focus:ring-offset-0 focus-visible:ring-offset-0 transition-colors cursor-pointer";
  const inputClassName = "h-11 rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs text-base sm:text-sm font-mono focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors";
  const labelClassName = "text-xs font-bold uppercase tracking-wider text-muted-foreground";

  return (
    <section className={cn(
      "flex flex-col gap-4",
      unboxed ? "p-0" : "rounded-2xl border border-border/50 bg-card/20 backdrop-blur-xs p-4 sm:p-5",
      className
    )}>
      <div className={cn("flex flex-col gap-1", unboxed && "pb-2 border-b border-border/40")}>
        <h2 className="text-sm font-bold tracking-tight text-foreground">{t('phases.title')}</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">{t('phases.description')}</p>
      </div>

      <div className="flex flex-col gap-3.5">
        {phases.map((phase, index) => (
          <div
            key={`${index}-${phase.format}`}
            className={cn(
              "p-4 sm:p-5 shadow-xs",
              unboxed
                ? "rounded-xl border border-border/40 bg-card/30 backdrop-blur-[2px]"
                : "rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px]"
            )}
          >
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/40 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('phases.phaseNumber', { number: index + 1 })}
              </span>
              <div className="flex items-center gap-1.5">
                <TooltipGuide content={t('phases.moveUp')}>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-xl border-border/60 hover:bg-muted/30"
                    disabled={index === 0}
                    onClick={() => movePhase(index, -1)}
                    aria-label={t('phases.moveUp')}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                </TooltipGuide>
                <TooltipGuide content={t('phases.moveDown')}>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-xl border-border/60 hover:bg-muted/30"
                    disabled={index === phases.length - 1}
                    onClick={() => movePhase(index, 1)}
                    aria-label={t('phases.moveDown')}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                </TooltipGuide>
                <TooltipGuide content={t('phases.remove')}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-xl text-muted-foreground/70 hover:text-destructive hover:bg-destructive/10"
                    disabled={phases.length <= 1}
                    onClick={() => setPhases((current) => current.filter((_, phaseIndex) => phaseIndex !== index))}
                    aria-label={t('phases.remove')}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </TooltipGuide>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor={`phase-${index}-name`} className={labelClassName}>{t('phases.name')}</Label>
                <Input
                  id={`phase-${index}-name`}
                  value={phase.name}
                  maxLength={40}
                  onChange={(event) => updatePhase(index, { name: event.target.value })}
                  className="h-11 rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs text-base sm:text-sm focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`phase-${index}-format`} className={labelClassName}>{t('phases.format')}</Label>
                <select
                  id={`phase-${index}-format`}
                  className={selectClassName}
                  value={phase.format}
                  onChange={(event) => updatePhase(index, { format: event.target.value as TournamentPhaseFormat })}
                >
                  {formats.map((format) => {
                    const isStandings = format === 'groups' || format === 'round_robin';
                    return (
                      <option
                        key={format}
                        value={format}
                        disabled={isStandings ? index !== 0 : index !== phases.length - 1}
                      >
                        {t(`brackets.${format}`)}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`phase-${index}-mode`} className={labelClassName}>{t('gameModeLabel')}</Label>
                <select
                  id={`phase-${index}-mode`}
                  className={selectClassName}
                  value={phase.gameMode ?? ''}
                  onChange={(event) => updatePhase(index, { gameMode: event.target.value || null })}
                >
                  <option value="">{t('phases.inherit', { setting: t(`modes.${baseGameMode}`) || baseGameMode })}</option>
                  <option value="501">{t('modes.501')}</option>
                  <option value="301">{t('modes.301')}</option>
                  <option value="701">{t('modes.701')}</option>
                  <option value="1001">{t('modes.1001')}</option>
                  <option value="cricket">{t('modes.cricket')}</option>
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`phase-${index}-legs`} className={labelClassName}>{t('legsToWinLabel')}</Label>
                <div className="flex gap-2">
                  <Input
                    id={`phase-${index}-legs`}
                    type="number"
                    min="1"
                    max="10"
                    value={phase.legsToWin ?? ''}
                    placeholder={t('phases.inheritPlaceholder')}
                    onChange={(event) => updatePhase(index, { legsToWin: event.target.value ? Number(event.target.value) : null })}
                    className={inputClassName}
                  />
                  <span className="flex shrink-0 items-center text-xs text-muted-foreground">{t('phases.inheritShort')}</span>
                </div>
              </div>
              {(phase.format === 'groups' || phase.format === 'round_robin') && (
                <>
                  {phase.format === 'groups' ? (
                    <div className="flex flex-col gap-2">
                      <Label htmlFor={`phase-${index}-groups`} className={labelClassName}>{t('phases.groupCount')}</Label>
                      <Input
                        id={`phase-${index}-groups`}
                        type="number"
                        min="1"
                        max={Math.floor(playerCount / 2)}
                        value={phase.groupCount}
                        onChange={(event) => updatePhase(index, { groupCount: Math.max(1, Number(event.target.value) || 1) })}
                        className={inputClassName}
                      />
                      <span className="text-xs text-muted-foreground">
                        {t('phases.groupRecommendation', { count: recommendGroupCount(playerCount), players: playerCount })}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex flex-col gap-2">
                    <Label htmlFor={`phase-${index}-qualifiers`} className={labelClassName}>{t('phases.qualifiers')}</Label>
                    <Input
                      id={`phase-${index}-qualifiers`}
                      type="number"
                      min="1"
                      max={playerCount}
                      value={phase.qualifiersPerGroup}
                      onChange={(event) => updatePhase(index, { qualifiersPerGroup: Math.max(1, Number(event.target.value) || 1) })}
                      className={inputClassName}
                    />
                  </div>
                </>
              )}
              <div className="flex flex-col gap-2">
                <Label htmlFor={`phase-${index}-referees`} className={labelClassName}>{t('phases.refereesLabel')}</Label>
                <select
                  id={`phase-${index}-referees`}
                  className={selectClassName}
                  value={phase.hasGroupReferees === null || phase.hasGroupReferees === undefined ? '' : phase.hasGroupReferees ? 'true' : 'false'}
                  onChange={(event) => updatePhase(index, {
                    hasGroupReferees: event.target.value === '' ? null : event.target.value === 'true'
                  })}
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

      <div className="flex flex-wrap gap-2 pt-1">
        {formats.map((format) => (
          <Button
            key={format}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addPhase(format)}
            disabled={phases.length >= 8 || ((format === 'groups' || format === 'round_robin') && hasStandingsPhase) || ((format === 'single_elimination' || format === 'double_elimination') && hasFinalPhase)}
            className="rounded-xl border-border/60 hover:bg-muted/30 text-xs font-semibold enabled:active:scale-[0.96]"
          >
            <Plus className="mr-1.5 size-3.5" />
            {t('phases.addFormat', { format: t(`brackets.${format}`) })}
          </Button>
        ))}
      </div>
      {hasStandingsPhase && !hasFinalPhase ? (
        <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">{t('phases.needsFinal')}</p>
      ) : null}
    </section>
  );
}
