'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Plus, Layers, Loader2, ChevronDown, ChevronUp } from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { DivisionBoardPicker } from '@/components/DivisionBoardPicker';
import { TournamentPhasesEditor } from '@/components/TournamentPhasesEditor';
import { addTournamentDivisionAction } from '@/app/dashboard/tournaments/actions';
import { resolveDivisionSemanticKey } from '@/domain/tournament/divisions';
import {
  createDefaultTournamentPhases,
  recommendGroupCount,
  type TournamentPhase,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';

import type { AllocatedBoardInfo } from '@/components/VenueBoardSelector';

export interface DivisionItem {
  id: string;
  name: string;
  division_name: string | null;
  is_consolation: boolean;
  status: string;
  assigned_boards: number[] | null;
  max_players: number;
  parent_tournament_id: string | null;
}

interface DivisionSwitcherBarProps {
  currentTournamentId: string;
  rootTournamentId: string;
  divisions: DivisionItem[];
  totalVenueBoards: number;
  allocatedBoards?: AllocatedBoardInfo[];
}

export function DivisionSwitcherBar({
  currentTournamentId,
  rootTournamentId,
  divisions,
  totalVenueBoards,
  allocatedBoards = [],
}: DivisionSwitcherBarProps) {
  const t = useTranslations('Tournament.divisions');
  const tTourn = useTranslations('Tournament');
  const tCommon = useTranslations('Common');
  const router = useRouter();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // New Division Form State
  const [divisionName, setDivisionName] = useState('');
  const [gameMode, setGameMode] = useState('501');
  const [bracketType, setBracketType] = useState('single_elimination');
  const [maxPlayers, setMaxPlayers] = useState(16);
  const [legsToWin, setLegsToWin] = useState(2);
  const [assignedBoards, setAssignedBoards] = useState<number[] | null>(null);
  const [isConsolation, setIsConsolation] = useState(false);
  const [phases, setPhases] = useState<TournamentPhase[]>(() =>
    createDefaultTournamentPhases('single_elimination', 16).map((phase) => ({
      ...phase,
      name: tTourn(`brackets.${phase.format}`),
    }))
  );
  const [isPhasesOpen, setIsPhasesOpen] = useState(false);

  const applyPreset = (preset: 'women' | 'juniors' | 'lucky_loser' | 'custom') => {
    switch (preset) {
      case 'women': {
        setDivisionName(t('divisionWomen'));
        setGameMode('501');
        setBracketType('single_elimination');
        setLegsToWin(2);
        setIsConsolation(false);
        const newPhases = createDefaultTournamentPhases('single_elimination', maxPlayers).map((p) => ({
          ...p,
          name: tTourn(`brackets.${p.format}`),
        }));
        setPhases(newPhases);
        break;
      }
      case 'juniors': {
        setDivisionName(t('divisionJuniors'));
        setGameMode('301');
        setBracketType('single_elimination');
        setLegsToWin(2);
        setIsConsolation(false);
        const newPhases = createDefaultTournamentPhases('single_elimination', maxPlayers).map((p) => ({
          ...p,
          name: tTourn(`brackets.${p.format}`),
        }));
        setPhases(newPhases);
        break;
      }
      case 'lucky_loser': {
        setDivisionName(t('divisionLuckyLoser'));
        setGameMode('301');
        setBracketType('single_elimination');
        setLegsToWin(2);
        setIsConsolation(true);
        const newPhases = createDefaultTournamentPhases('single_elimination', maxPlayers).map((p) => ({
          ...p,
          name: tTourn(`brackets.${p.format}`),
        }));
        setPhases(newPhases);
        break;
      }
      case 'custom': {
        setDivisionName('');
        setIsConsolation(false);
        break;
      }
    }
  };

  const handleCreateDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!divisionName.trim()) {
      setErrorMessage(t('divisionName'));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await addTournamentDivisionAction(rootTournamentId, {
        divisionName: divisionName.trim(),
        gameMode,
        bracketType,
        maxPlayers,
        legsToWin,
        assignedBoards,
        isConsolation,
        phases,
      });

      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      setIsAddOpen(false);
      setIsSubmitting(false);
      if (res.divisionId) {
        router.replace(`/dashboard/tournaments/${res.divisionId}`);
      } else {
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : t('createDivisionError'));
      setIsSubmitting(false);
    }
  };

  // Compile allocation map for visual board badges
  const otherAllocations = divisions.map((d) => ({
    divisionName: d.division_name || d.name,
    boards: d.assigned_boards,
  }));

  return (
    <div className="flex flex-col gap-2 w-full pb-2">
      {/* Category Navigation Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-1 max-w-full">
          {divisions.map((div) => {
            const isActive = div.id === currentTournamentId;
            const semantic = resolveDivisionSemanticKey(div.division_name);
            const displayName =
              semantic === 'open'
                ? t('divisionOpen')
                : semantic === 'women'
                ? t('divisionWomen')
                : semantic === 'juniors'
                ? t('divisionJuniors')
                : semantic === 'lucky_loser' || div.is_consolation
                ? t('divisionLuckyLoser')
                : div.division_name || (div.parent_tournament_id ? div.name : t('divisionOpen'));

            return (
              <Link
                key={div.id}
                href={`/dashboard/tournaments/${div.id}`}
                className={cn(
                  'h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors duration-150 whitespace-nowrap shrink-0',
                  isActive
                    ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                    : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                )}
              >
                {/* Status Dot */}
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    div.status === 'in_progress'
                      ? 'bg-emerald-500'
                      : div.status === 'completed'
                      ? 'bg-muted-foreground'
                      : 'bg-primary/70'
                  )}
                />

                <span>{displayName}</span>

                {div.assigned_boards && div.assigned_boards.length > 0 ? (
                  <span className="text-[10px] font-mono text-muted-foreground">
                    #{div.assigned_boards.join(', #')}
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground/60 italic">
                    {t('sharedShort')}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Add Division Button */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            applyPreset('women');
            setIsAddOpen(true);
          }}
          className="h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-border/60 bg-card/40 text-foreground hover:bg-card hover:border-border transition-colors shrink-0"
        >
          <Plus className="size-3.5 text-primary" />
          <span>{t('addDivision')}</span>
        </Button>
      </div>

      {/* Add Division Modal */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent size="lg">
          <DialogHeader
            icon={<Layers className="size-5 text-muted-foreground shrink-0" />}
            title={t('addDivisionModalTitle')}
            onClose={() => setIsAddOpen(false)}
          />

          <form onSubmit={handleCreateDivision} className="flex flex-col flex-1 min-h-0">
            <DialogBody className="gap-5">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive">
                {errorMessage}
              </div>
            )}

            {/* Quick Presets */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('presetsTitle')}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset('women')}
                  className={cn(
                    'min-h-8 h-auto py-1.5 px-3 rounded-xl text-xs font-medium leading-tight border transition-colors flex items-center justify-center text-center w-full line-clamp-2 whitespace-normal cursor-pointer',
                    divisionName === t('divisionWomen')
                      ? 'bg-card text-foreground font-bold border-border/70 shadow-xs'
                      : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                  )}
                >
                  {t('divisionWomen')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset('juniors')}
                  className={cn(
                    'min-h-8 h-auto py-1.5 px-3 rounded-xl text-xs font-medium leading-tight border transition-colors flex items-center justify-center text-center w-full line-clamp-2 whitespace-normal cursor-pointer',
                    divisionName === t('divisionJuniors')
                      ? 'bg-card text-foreground font-bold border-border/70 shadow-xs'
                      : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
                  )}
                >
                  {t('divisionJuniors')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset('lucky_loser')}
                  className={cn(
                    'min-h-8 h-auto py-1.5 px-3 rounded-xl text-xs font-medium leading-tight border transition-colors flex items-center justify-center text-center w-full line-clamp-2 whitespace-normal cursor-pointer',
                    isConsolation
                      ? 'bg-card text-foreground font-bold border-border/70 shadow-xs'
                      : 'border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                  )}
                >
                  {t('divisionLuckyLoser')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset('custom')}
                  className={cn(
                    'min-h-8 h-auto py-1.5 px-3 rounded-xl text-xs font-medium leading-tight border transition-colors flex items-center justify-center text-center w-full line-clamp-2 whitespace-normal cursor-pointer',
                    !isConsolation && divisionName !== t('divisionWomen') && divisionName !== t('divisionJuniors')
                      ? 'bg-card text-foreground font-bold border-border/70 shadow-xs'
                      : 'border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
                  )}
                >
                  {t('customPreset')}
                </Button>
              </div>
            </div>

            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5 col-span-1 sm:col-span-2">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t('divisionName')}
                </Label>
                <Input
                  value={divisionName}
                  onChange={(e) => setDivisionName(e.target.value)}
                  placeholder={t('divisionNamePlaceholder')}
                  required
                  className="h-9 text-xs sm:text-sm rounded-xl bg-card border-border/70"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('gameModeLabel')}
                </Label>
                <Select
                  value={gameMode}
                  onChange={(e) => setGameMode(e.target.value)}
                  className="h-9 text-xs"
                >
                  <option value="501">501</option>
                  <option value="301">301</option>
                  <option value="701">701</option>
                  <option value="cricket">Cricket</option>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('bracketTypeLabel')}
                </Label>
                <Select
                  value={bracketType}
                  onChange={(e) => {
                    const newType = e.target.value as TournamentPhaseFormat;
                    setBracketType(newType);
                    setPhases(
                      createDefaultTournamentPhases(newType, maxPlayers).map((p) => ({
                        ...p,
                        name: tTourn(`brackets.${p.format}`),
                      }))
                    );
                  }}
                  className="h-9 text-xs"
                >
                  <option value="single_elimination">{tTourn('brackets.single_elimination')}</option>
                  <option value="double_elimination">{tTourn('brackets.double_elimination')}</option>
                  <option value="round_robin">{tTourn('brackets.round_robin')}</option>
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
                  value={maxPlayers}
                  onChange={(e) => {
                    const newMax = parseInt(e.target.value, 10) || 16;
                    setMaxPlayers(newMax);
                    setPhases((prev) =>
                      prev.map((phase) =>
                        phase.format === 'groups' && phase.groupCount === recommendGroupCount(maxPlayers)
                          ? { ...phase, groupCount: recommendGroupCount(newMax) }
                          : phase
                      )
                    );
                  }}
                  className="h-9 text-xs sm:text-sm rounded-xl bg-card border-border/70 font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('matchLength')}
                </Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={legsToWin}
                  onChange={(e) => setLegsToWin(parseInt(e.target.value, 10) || 2)}
                  className="h-9 text-xs sm:text-sm rounded-xl bg-card border-border/70 font-mono"
                />
              </div>
            </div>

            {/* Phases Configurator Accordion */}
            <div className="flex flex-col gap-2.5">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsPhasesOpen(!isPhasesOpen)}
                className="flex items-center justify-between gap-3 text-left py-1 px-0 h-auto w-full group cursor-pointer hover:bg-transparent hover:opacity-90 transition-opacity"
              >
                <div className="flex items-center gap-2">
                  <Layers className="size-4 text-primary shrink-0" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                    {t('configurePhases')}
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    ({t('phasesCountBadge', { count: phases.length })})
                  </span>
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground group-hover:text-foreground transition-colors">
                  <span>{isPhasesOpen ? t('hidePhases') : t('configurePhases')}</span>
                  {isPhasesOpen ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </div>
              </Button>

              {isPhasesOpen && (
                <div className="pt-2 flex flex-col gap-2.5">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t('divisionPhasesHelp')}
                  </p>
                  <TournamentPhasesEditor
                    unboxed
                    hideHeader
                    phases={phases}
                    setPhases={setPhases}
                    playerCount={maxPlayers}
                    baseGameMode={gameMode}
                    t={tTourn}
                  />
                </div>
              )}
            </div>

            {/* Board Picker for new division (unboxed) */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('boardAllocationTitle')}
              </span>
              <DivisionBoardPicker
                totalVenueBoards={totalVenueBoards}
                selectedBoards={assignedBoards}
                onChange={setAssignedBoards}
                allocatedBoards={allocatedBoards}
                otherDivisionsAllocations={otherAllocations}
              />
            </div>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAddOpen(false)}
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{tTourn('saving')}</span>
                </>
              ) : (
                <>
                  <Plus className="size-3.5" />
                  <span>{t('addDivisionBtn')}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
