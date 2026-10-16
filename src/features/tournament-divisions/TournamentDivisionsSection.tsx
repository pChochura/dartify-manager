'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { DivisionBoardPicker } from '@/components/DivisionBoardPicker';
import { Layers, Plus, Trash2, Target } from '@/components/icons';

export interface ExtraDivisionDraft {
  id: string;
  name: string;
  gameMode: string;
  bracketType: string;
  maxPlayers: number;
  legsToWin: number;
  assignedBoards: number[] | null;
}

interface TournamentDivisionsSectionProps {
  totalVenueBoards: number;
  enableLuckyLoser: boolean;
  setEnableLuckyLoser: (enabled: boolean) => void;
  luckyLoserBoards: number[] | null;
  setLuckyLoserBoards: (boards: number[] | null) => void;
  extraDivisions: ExtraDivisionDraft[];
  setExtraDivisions: React.Dispatch<React.SetStateAction<ExtraDivisionDraft[]>>;
  mainAssignedBoards?: number[] | null;
  tTourn: (key: string, values?: Record<string, string | number>) => string;
}

export function TournamentDivisionsSection({
  totalVenueBoards,
  enableLuckyLoser,
  setEnableLuckyLoser,
  luckyLoserBoards,
  setLuckyLoserBoards,
  extraDivisions,
  setExtraDivisions,
  mainAssignedBoards = null,
  tTourn,
}: TournamentDivisionsSectionProps) {
  const t = useTranslations('Tournament.divisions');

  const handleAddDivision = (presetName: string, defaultGameMode = '501') => {
    const newDivision: ExtraDivisionDraft = {
      id: `div-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: presetName,
      gameMode: defaultGameMode,
      bracketType: 'single_elimination',
      maxPlayers: 16,
      legsToWin: 2,
      assignedBoards: null,
    };
    setExtraDivisions((prev) => [...prev, newDivision]);
  };

  const handleUpdateDivision = (id: string, updates: Partial<ExtraDivisionDraft>) => {
    setExtraDivisions((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...updates } : d))
    );
  };

  const handleRemoveDivision = (id: string) => {
    setExtraDivisions((prev) => prev.filter((d) => d.id !== id));
  };

  // Compile allocation map for visual board badges
  const otherAllocations = [
    { divisionName: t('divisionOpen'), boards: mainAssignedBoards },
    ...(enableLuckyLoser ? [{ divisionName: t('divisionLuckyLoser'), boards: luckyLoserBoards }] : []),
    ...extraDivisions.map((d) => ({ divisionName: d.name || 'Division', boards: d.assignedBoards })),
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header Info */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-primary" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
            {t('title')}
          </h2>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t('subtitle')}
        </p>
      </div>

      {/* Lucky Loser Switch Card (Defaults to True) */}
      <div className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 shadow-xs flex flex-col gap-4 transition-all">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Checkbox
              id="enable-lucky-loser"
              checked={enableLuckyLoser}
              onCheckedChange={(checked) => setEnableLuckyLoser(Boolean(checked))}
              className="mt-0.5"
            />
            <div className="flex flex-col gap-1 cursor-pointer" onClick={() => setEnableLuckyLoser(!enableLuckyLoser)}>
              <Label htmlFor="enable-lucky-loser" className="text-sm font-bold text-foreground cursor-pointer">
                {t('luckyLoserTitle')}
              </Label>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('luckyLoserDesc')}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 shrink-0">
            {t('consolationBadge')}
          </span>
        </div>

        {enableLuckyLoser && (
          <div className="pt-3 border-t border-border/40 flex flex-col gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {t('boardAllocationTitle')} ({t('divisionLuckyLoser')})
            </span>
            <DivisionBoardPicker
              totalVenueBoards={totalVenueBoards}
              selectedBoards={luckyLoserBoards}
              onChange={setLuckyLoserBoards}
              otherDivisionsAllocations={otherAllocations.filter((a) => a.divisionName !== t('divisionLuckyLoser'))}
            />
          </div>
        )}
      </div>

      {/* Extra Divisions List */}
      <div className="flex flex-col gap-4">
        {extraDivisions.map((division, idx) => (
          <div
            key={division.id}
            className="rounded-2xl border border-border/50 bg-card/25 backdrop-blur-[2px] p-5 shadow-xs flex flex-col gap-4 transition-all"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-border/40">
              <div className="flex items-center gap-2">
                <Target className="size-4 text-primary" />
                <span className="text-sm font-bold text-foreground">
                  {division.name || `${t('divisionName')} #${idx + 1}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveDivision(division.id)}
                className="h-8 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 text-destructive hover:bg-destructive/10 transition-colors"
                title={t('removeDivision')}
              >
                <Trash2 className="size-3.5" />
                <span className="hidden sm:inline">{t('removeDivision')}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('divisionName')}
                </Label>
                <Input
                  value={division.name}
                  onChange={(e) => handleUpdateDivision(division.id, { name: e.target.value })}
                  placeholder={t('divisionName')}
                  className="h-10 text-sm rounded-xl bg-card border-border/70"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('gameModeLabel')}
                </Label>
                <select
                  value={division.gameMode}
                  onChange={(e) => handleUpdateDivision(division.id, { gameMode: e.target.value })}
                  className="h-10 rounded-xl border border-border/70 bg-card px-3 text-sm text-foreground outline-none cursor-pointer"
                >
                  <option value="501">501</option>
                  <option value="301">301</option>
                  <option value="701">701</option>
                  <option value="cricket">Cricket</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('bracketTypeLabel')}
                </Label>
                <select
                  value={division.bracketType}
                  onChange={(e) => handleUpdateDivision(division.id, { bracketType: e.target.value })}
                  className="h-10 rounded-xl border border-border/70 bg-card px-3 text-sm text-foreground outline-none cursor-pointer"
                >
                  <option value="single_elimination">{tTourn('brackets.single_elimination')}</option>
                  <option value="double_elimination">{tTourn('brackets.double_elimination')}</option>
                  <option value="round_robin">{tTourn('brackets.round_robin')}</option>
                  <option value="groups">{tTourn('brackets.groups')}</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('maxPlayersLabel')}
                </Label>
                <Input
                  type="number"
                  min="2"
                  max="128"
                  value={division.maxPlayers}
                  onChange={(e) =>
                    handleUpdateDivision(division.id, {
                      maxPlayers: parseInt(e.target.value, 10) || 16,
                    })
                  }
                  className="h-10 text-sm rounded-xl bg-card border-border/70 font-mono"
                />
              </div>
            </div>

            {/* Board Picker for this division */}
            <div className="flex flex-col gap-2 pt-2 border-t border-border/40">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('boardAllocationTitle')}
              </span>
              <DivisionBoardPicker
                totalVenueBoards={totalVenueBoards}
                selectedBoards={division.assignedBoards}
                onChange={(boards) => handleUpdateDivision(division.id, { assignedBoards: boards })}
                otherDivisionsAllocations={otherAllocations.filter(
                  (a) => a.divisionName !== division.name
                )}
              />
            </div>
          </div>
        ))}

        {/* Quick Add Division Presets Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-muted-foreground">
            {t('addDivision')}:
          </span>
          <button
            type="button"
            onClick={() => handleAddDivision(t('divisionWomen'), '501')}
            className="h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-border/60 bg-card/60 text-foreground hover:bg-card hover:border-border transition-colors"
          >
            <Plus className="size-3.5 text-primary" />
            <span>{t('divisionWomen')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAddDivision(t('divisionJuniors'), '301')}
            className="h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-border/60 bg-card/60 text-foreground hover:bg-card hover:border-border transition-colors"
          >
            <Plus className="size-3.5 text-primary" />
            <span>{t('divisionJuniors')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAddDivision('', '501')}
            className="h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-border/60 bg-card/60 text-foreground hover:bg-card hover:border-border transition-colors"
          >
            <Plus className="size-3.5 text-primary" />
            <span>{t('addDivision')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
