'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { DivisionBoardPicker } from '@/components/DivisionBoardPicker';
import { TournamentPhasesEditor } from '@/components/TournamentPhasesEditor';
import { Layers, Plus, Trash2, Target, ChevronDown, ChevronUp, Trophy, Banknote, Ban } from '@/components/icons';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { cn } from '@/lib/utils';
import {
  createDefaultTournamentPhases,
  recommendGroupCount,
  type TournamentPhase,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import type { AllocatedBoardInfo } from '@/components/VenueBoardSelector';

export interface ExtraDivisionDraft {
  id: string;
  name: string;
  gameMode: string;
  bracketType: string;
  maxPlayers: number;
  legsToWin: number;
  assignedBoards: number[] | null;
  phases: TournamentPhase[];
  isPhasesOpen?: boolean;
}

interface TournamentDivisionsSectionProps {
  totalVenueBoards: number;
  enableLuckyLoser: boolean;
  setEnableLuckyLoser: (enabled: boolean) => void;
  luckyLoserBoards: number[] | null;
  setLuckyLoserBoards: (boards: number[] | null) => void;
  luckyLoserRequiresFee?: boolean;
  setLuckyLoserRequiresFee?: (requires: boolean) => void;
  luckyLoserEntryFeeAmount?: string;
  setLuckyLoserEntryFeeAmount?: (amount: string) => void;
  extraDivisions: ExtraDivisionDraft[];
  setExtraDivisions: React.Dispatch<React.SetStateAction<ExtraDivisionDraft[]>>;
  mainAssignedBoards?: number[] | null;
  allocatedBoards?: AllocatedBoardInfo[];
  tTourn: (key: string, values?: Record<string, string | number>) => string;
}

export function TournamentDivisionsSection({
  totalVenueBoards,
  enableLuckyLoser,
  setEnableLuckyLoser,
  luckyLoserBoards,
  setLuckyLoserBoards,
  luckyLoserRequiresFee,
  setLuckyLoserRequiresFee,
  luckyLoserEntryFeeAmount,
  setLuckyLoserEntryFeeAmount,
  extraDivisions,
  setExtraDivisions,
  mainAssignedBoards = null,
  allocatedBoards = [],
  tTourn,
}: TournamentDivisionsSectionProps) {
  const t = useTranslations('Tournament.divisions');

  const handleAddDivision = (
    presetName: string,
    defaultGameMode = '501',
    defaultBracketType: TournamentPhaseFormat = 'single_elimination'
  ) => {
    const initialPhases = createDefaultTournamentPhases(defaultBracketType, 16).map((phase) => ({
      ...phase,
      name: tTourn(`brackets.${phase.format}`),
    }));

    const newDivision: ExtraDivisionDraft = {
      id: `div-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: presetName,
      gameMode: defaultGameMode,
      bracketType: defaultBracketType,
      maxPlayers: 16,
      legsToWin: 2,
      assignedBoards: null,
      phases: initialPhases,
      isPhasesOpen: false,
    };
    setExtraDivisions((prev) => [...prev, newDivision]);
  };

  const handleUpdateDivision = (id: string, updates: Partial<ExtraDivisionDraft>) => {
    setExtraDivisions((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...updates } : d))
    );
  };

  const handleBracketTypeChange = (id: string, newBracketType: TournamentPhaseFormat, currentMaxPlayers: number) => {
    const newPhases = createDefaultTournamentPhases(newBracketType, currentMaxPlayers).map((phase) => ({
      ...phase,
      name: tTourn(`brackets.${phase.format}`),
    }));
    handleUpdateDivision(id, {
      bracketType: newBracketType,
      phases: newPhases,
    });
  };

  const handleMaxPlayersChange = (id: string, newMaxPlayers: number, division: ExtraDivisionDraft) => {
    const updatedPhases = division.phases.map((phase) =>
      phase.format === 'groups' && phase.groupCount === recommendGroupCount(division.maxPlayers)
        ? { ...phase, groupCount: recommendGroupCount(newMaxPlayers) }
        : phase
    );
    handleUpdateDivision(id, {
      maxPlayers: newMaxPlayers,
      phases: updatedPhases,
    });
  };

  const handleRemoveDivision = (id: string) => {
    setExtraDivisions((prev) => prev.filter((d) => d.id !== id));
  };

  // Compile allocation map for visual board badges
  const otherAllocations = [
    { divisionName: t('divisionOpen'), boards: mainAssignedBoards },
    ...(enableLuckyLoser ? [{ divisionName: t('divisionLuckyLoser'), boards: luckyLoserBoards }] : []),
    ...extraDivisions.map((d) => ({ divisionName: d.name || t('divisionName'), boards: d.assignedBoards })),
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Lucky Loser Prominent 2-State Segmented Banner */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-amber-400 shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('luckyLoserTitle')}
            </h3>
          </div>

          <span
            className={cn(
              "text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full border transition-colors",
              enableLuckyLoser
                ? "bg-amber-500/15 border-amber-500/30 text-amber-400"
                : "bg-muted/30 border-border/50 text-muted-foreground"
            )}
          >
            {enableLuckyLoser ? t('luckyLoserEnabled') : t('luckyLoserDisabled')}
          </span>
        </div>

        {/* 2-State Choice Banner: Distinct & Unambiguous */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Option A: Disabled (Default) */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setEnableLuckyLoser(false)}
            className={cn(
              "flex flex-col p-4 rounded-2xl border text-left transition-all cursor-pointer group h-auto whitespace-normal items-start justify-start w-full font-normal",
              !enableLuckyLoser
                ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
            )}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={cn(
                  "size-4 rounded-full border flex items-center justify-center shrink-0 transition-colors",
                  !enableLuckyLoser
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border/80 group-hover:border-foreground/50"
                )}
              >
                {!enableLuckyLoser && (
                  <span className="size-1.5 rounded-full bg-primary-foreground" />
                )}
              </div>
              <span className={cn("text-xs", !enableLuckyLoser ? "font-bold text-foreground" : "font-medium")}>
                {t('luckyLoserTurnOff')}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground font-normal leading-relaxed mt-1.5 pl-6.5">
              {t('luckyLoserOffDesc')}
            </p>
          </Button>

          {/* Option B: Enabled (Consolation Bracket) */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setEnableLuckyLoser(true)}
            className={cn(
              "flex flex-col p-4 rounded-2xl border text-left transition-all cursor-pointer group h-auto whitespace-normal items-start justify-start w-full font-normal",
              enableLuckyLoser
                ? "bg-amber-500/10 border-amber-500/40 text-foreground shadow-xs"
                : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
            )}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={cn(
                  "size-4 rounded-full border flex items-center justify-center shrink-0 transition-colors",
                  enableLuckyLoser
                    ? "border-amber-400 bg-amber-400 text-black"
                    : "border-border/80 group-hover:border-foreground/50"
                )}
              >
                {enableLuckyLoser && (
                  <span className="size-1.5 rounded-full bg-black" />
                )}
              </div>
              <span className={cn("text-xs", enableLuckyLoser ? "font-bold text-foreground" : "font-medium")}>
                {t('luckyLoserTurnOn')}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground font-normal leading-relaxed mt-1.5 pl-6.5">
              {t('luckyLoserOnDesc')}
            </p>
          </Button>
        </div>

        {/* Board Picker for Lucky Loser (only when turned on) */}
        {enableLuckyLoser && (
          <div className="pt-2 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('boardAllocationTitle')} ({t('divisionLuckyLoser')})
              </span>
              <DivisionBoardPicker
                totalVenueBoards={totalVenueBoards}
                selectedBoards={luckyLoserBoards}
                onChange={setLuckyLoserBoards}
                allocatedBoards={allocatedBoards}
                otherDivisionsAllocations={otherAllocations.filter(
                  (a) => a.divisionName !== t('divisionLuckyLoser')
                )}
              />
            </div>

            {/* Lucky Loser Entry Fee Configuration */}
            {setLuckyLoserRequiresFee && (
              <div className="flex flex-col gap-2 pt-2 border-t border-border/30">
                <div className="flex items-center gap-1.5">
                  <Banknote className="size-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('luckyLoserRequiresFeeLabel')}
                  </span>
                </div>

                <SegmentedControl<boolean>
                  value={Boolean(luckyLoserRequiresFee)}
                  onChange={(val) => setLuckyLoserRequiresFee(val)}
                  columns={2}
                  options={[
                    {
                      value: true,
                      label: t('luckyLoserRequiresFeeOn'),
                      icon: Banknote,
                    },
                    {
                      value: false,
                      label: t('luckyLoserRequiresFeeOff'),
                      icon: Ban,
                    },
                  ]}
                  ariaLabel={t('luckyLoserRequiresFeeLabel')}
                />

                <span className="text-xs leading-relaxed text-muted-foreground mt-0.5">
                  {luckyLoserRequiresFee
                    ? t('luckyLoserRequiresFeeOnDesc')
                    : t('luckyLoserRequiresFeeOffDesc')}
                </span>

                {luckyLoserRequiresFee && setLuckyLoserEntryFeeAmount && (
                  <div className="flex flex-col gap-1.5 mt-1">
                    <span className="text-xs font-semibold text-foreground">
                      {t('luckyLoserEntryFeeAmountLabel')}
                    </span>

                    <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                      <Input
                        type="text"
                        placeholder={t('luckyLoserEntryFeeAmountPlaceholder')}
                        value={luckyLoserEntryFeeAmount || ''}
                        onChange={(e) => setLuckyLoserEntryFeeAmount(e.target.value)}
                        className="h-8 w-28 sm:w-32 rounded-xl bg-card border-border/70 hover:border-border text-foreground shadow-xs text-xs font-mono focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors shrink-0"
                      />

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {['10 zł', '20 zł', '30 zł', '50 zł'].map((preset) => (
                          <Button
                            key={preset}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setLuckyLoserEntryFeeAmount(preset)}
                            className="h-8 px-2.5 rounded-xl border-border/60 hover:bg-muted/40 text-xs font-mono font-medium shrink-0"
                          >
                            {preset}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Extra Categories / Divisions (Optional Subsection) */}
      <div className="pt-5 border-t border-border/40 flex flex-col gap-3.5">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-primary" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('extraCategoriesTitle')}
            </h4>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('extraCategoriesSubtitle')}
          </p>
        </div>

      {/* Extra Divisions List */}
      {extraDivisions.length > 0 && (
        <div className="flex flex-col gap-4">
          {extraDivisions.map((division, idx) => {
            const semantic = resolveDivisionSemanticKey(division.name);
            const localizedTitle =
              semantic === 'open'
                ? t('divisionOpen')
                : semantic === 'women'
                ? t('divisionWomen')
                : semantic === 'juniors'
                ? t('divisionJuniors')
                : semantic === 'lucky_loser'
                ? t('divisionLuckyLoser')
                : division.name || `${t('divisionName')} #${idx + 1}`;

            return (
              <div
                key={division.id}
                className="pt-4 border-t border-border/40 flex flex-col gap-3.5"
              >
                {/* Division Item Header */}
                <div className="flex items-center justify-between gap-3 pb-1 border-b border-border/30">
                  <div className="flex items-center gap-2">
                    <Target className="size-4 text-primary" />
                    <span className="text-sm font-bold text-foreground">
                      {localizedTitle}
                    </span>
                    {division.phases.length > 1 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                        {t('multiStageBadge', { count: division.phases.length })}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-muted/40 text-muted-foreground border border-border/50">
                        {t('singleStageBadge')}
                      </span>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveDivision(division.id)}
                    className="h-7 px-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive transition-colors"
                    title={t('removeDivision')}
                  >
                    <Trash2 className="size-3.5" />
                    <span className="hidden sm:inline">{t('removeDivision')}</span>
                  </Button>
                </div>

                {/* Division Settings Grid: 2-column compact standard h-9 controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('divisionName')}
                    </Label>
                    <Input
                      value={division.name}
                      onChange={(e) =>
                        handleUpdateDivision(division.id, { name: e.target.value })
                      }
                      placeholder={t('divisionNamePlaceholder')}
                      className="h-9 text-xs sm:text-sm rounded-xl bg-card border-border/70"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {tTourn('gameModeLabel')}
                    </Label>
                    <Select
                      value={division.gameMode}
                      onChange={(e) =>
                        handleUpdateDivision(division.id, { gameMode: e.target.value })
                      }
                      className="h-9 text-xs"
                    >
                      <option value="501">{tTourn('modes.501')}</option>
                      <option value="301">{tTourn('modes.301')}</option>
                      <option value="701">{tTourn('modes.701')}</option>
                      <option value="cricket">{tTourn('modes.cricket')}</option>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {tTourn('bracketTypeLabel')}
                    </Label>
                    <Select
                      value={division.bracketType}
                      onChange={(e) =>
                        handleBracketTypeChange(
                          division.id,
                          e.target.value as TournamentPhaseFormat,
                          division.maxPlayers
                        )
                      }
                      className="h-9 text-xs"
                    >
                      <option value="single_elimination">
                        {tTourn('brackets.single_elimination')}
                      </option>
                      <option value="double_elimination">
                        {tTourn('brackets.double_elimination')}
                      </option>
                      <option value="round_robin">
                        {tTourn('brackets.round_robin')}
                      </option>
                      <option value="groups">{tTourn('brackets.groups')}</option>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {tTourn('maxPlayersLabel')}
                    </Label>
                    <Input
                      type="number"
                      min="2"
                      max="128"
                      value={division.maxPlayers}
                      onChange={(e) =>
                        handleMaxPlayersChange(
                          division.id,
                          parseInt(e.target.value, 10) || 16,
                          division
                        )
                      }
                      className="h-9 text-xs sm:text-sm rounded-xl bg-card border-border/70 font-mono"
                    />
                  </div>
                </div>

                {/* Phases Configurator Accordion */}
                <div className="flex flex-col gap-2.5">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      handleUpdateDivision(division.id, {
                        isPhasesOpen: !division.isPhasesOpen,
                      })
                    }
                    className="flex items-center justify-between gap-3 text-left py-1 px-0 h-auto w-full group cursor-pointer hover:bg-transparent hover:opacity-90 transition-opacity"
                  >
                    <div className="flex items-center gap-2">
                      <Layers className="size-4 text-primary shrink-0" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                        {t('configurePhases')}
                      </span>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        ({t('phasesCountBadge', { count: division.phases.length })})
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground group-hover:text-foreground transition-colors">
                      <span>
                        {division.isPhasesOpen
                          ? t('hidePhases')
                          : t('configurePhases')}
                      </span>
                      {division.isPhasesOpen ? (
                        <ChevronUp className="size-3.5" />
                      ) : (
                        <ChevronDown className="size-3.5" />
                      )}
                    </div>
                  </Button>

                  {division.isPhasesOpen && (
                    <div className="pt-2 flex flex-col gap-2.5">
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {t('divisionPhasesHelp')}
                      </p>
                      <TournamentPhasesEditor
                        unboxed
                        hideHeader
                        phases={division.phases}
                        setPhases={(updater) => {
                          const next =
                            typeof updater === 'function'
                              ? updater(division.phases)
                              : updater;
                          handleUpdateDivision(division.id, { phases: next });
                        }}
                        playerCount={division.maxPlayers}
                        baseGameMode={division.gameMode}
                        t={tTourn}
                      />
                    </div>
                  )}
                </div>

                {/* Board Picker for this division (unboxed) */}
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('boardAllocationTitle')}
                  </span>
                  <DivisionBoardPicker
                    totalVenueBoards={totalVenueBoards}
                    selectedBoards={division.assignedBoards}
                    onChange={(boards) =>
                      handleUpdateDivision(division.id, { assignedBoards: boards })
                    }
                    allocatedBoards={allocatedBoards}
                    otherDivisionsAllocations={otherAllocations.filter(
                      (a) => a.divisionName !== division.name
                    )}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Add Division Presets Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 w-full">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground shrink-0">
          {t('presetsTitle')}:
        </span>
        <div className="grid grid-cols-3 gap-2 w-full sm:flex sm:items-center sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              handleAddDivision(t('divisionWomen'), '501', 'single_elimination')
            }
            className="min-h-8 h-auto py-1.5 px-3 rounded-xl text-xs font-semibold leading-tight inline-flex items-center justify-center text-center gap-1.5 border border-border/60 bg-card/40 text-foreground hover:bg-card hover:border-border transition-colors w-full sm:w-auto cursor-pointer whitespace-normal"
          >
            <Plus className="size-3.5 text-primary shrink-0" />
            <span className="line-clamp-2">{t('divisionWomen')}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              handleAddDivision(t('divisionJuniors'), '301', 'single_elimination')
            }
            className="min-h-8 h-auto py-1.5 px-3 rounded-xl text-xs font-semibold leading-tight inline-flex items-center justify-center text-center gap-1.5 border border-border/60 bg-card/40 text-foreground hover:bg-card hover:border-border transition-colors w-full sm:w-auto cursor-pointer whitespace-normal"
          >
            <Plus className="size-3.5 text-primary shrink-0" />
            <span className="line-clamp-2">{t('divisionJuniors')}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleAddDivision('', '501', 'groups')}
            className="min-h-8 h-auto py-1.5 px-3 rounded-xl text-xs font-semibold leading-tight inline-flex items-center justify-center text-center gap-1.5 border border-border/60 bg-card/40 text-foreground hover:bg-card hover:border-border transition-colors w-full sm:w-auto cursor-pointer whitespace-normal"
          >
            <Plus className="size-3.5 text-primary shrink-0" />
            <span className="line-clamp-2">{t('customPreset')}</span>
          </Button>
        </div>
      </div>
      </div>
    </div>
  );
}
