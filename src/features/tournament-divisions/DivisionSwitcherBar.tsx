'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { Plus, Layers, Loader2 } from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DivisionBoardPicker } from '@/components/DivisionBoardPicker';
import { addTournamentDivisionAction } from '@/app/dashboard/tournaments/actions';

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
}

export function DivisionSwitcherBar({
  currentTournamentId,
  rootTournamentId,
  divisions,
  totalVenueBoards,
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

  const applyPreset = (preset: 'women' | 'juniors' | 'lucky_loser' | 'custom') => {
    switch (preset) {
      case 'women':
        setDivisionName(t('divisionWomen'));
        setGameMode('501');
        setBracketType('single_elimination');
        setLegsToWin(2);
        setIsConsolation(false);
        break;
      case 'juniors':
        setDivisionName(t('divisionJuniors'));
        setGameMode('301');
        setBracketType('single_elimination');
        setLegsToWin(2);
        setIsConsolation(false);
        break;
      case 'lucky_loser':
        setDivisionName(t('divisionLuckyLoser'));
        setGameMode('301');
        setBracketType('single_elimination');
        setLegsToWin(2);
        setIsConsolation(true);
        break;
      case 'custom':
        setDivisionName('');
        setIsConsolation(false);
        break;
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
      });

      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      setIsAddOpen(false);
      setIsSubmitting(false);
      if (res.divisionId) {
        router.push(`/dashboard/tournaments/${res.divisionId}`);
      } else {
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create division');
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
            const displayName =
              div.division_name ||
              (div.is_consolation
                ? t('divisionLuckyLoser')
                : div.parent_tournament_id
                ? div.name
                : t('divisionOpen'));

            return (
              <Link
                key={div.id}
                href={`/dashboard/tournaments/${div.id}`}
                className={cn(
                  'h-8 px-3 rounded-xl text-xs inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0',
                  isActive
                    ? 'bg-card text-foreground font-semibold shadow-xs border border-border/50'
                    : 'border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                )}
              >
                {/* Status Dot */}
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    div.status === 'in_progress'
                      ? 'bg-emerald-500 animate-pulse'
                      : div.status === 'completed'
                      ? 'bg-muted-foreground'
                      : 'bg-primary/70'
                  )}
                />

                <span>{displayName}</span>

                {div.is_consolation && (
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    {t('consolationBadge')}
                  </span>
                )}

                {div.assigned_boards && div.assigned_boards.length > 0 ? (
                  <span className="text-[10px] font-mono text-muted-foreground">
                    #{div.assigned_boards.join(', #')}
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground/60 italic">
                    Shared
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Add Division Button */}
        <button
          type="button"
          onClick={() => {
            applyPreset('women');
            setIsAddOpen(true);
          }}
          className="h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-border/60 bg-card/40 text-foreground hover:bg-card hover:border-border transition-colors shrink-0"
        >
          <Plus className="size-3.5 text-primary" />
          <span>{t('addDivision')}</span>
        </button>
      </div>

      {/* Add Division Modal */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="size-5 text-primary" />
              <span>{t('addDivisionModalTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateDivision} className="flex flex-col gap-5 pt-2">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive">
                {errorMessage}
              </div>
            )}

            {/* Quick Presets */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Presets
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset('women')}
                  className={cn(
                    'h-7 px-2.5 rounded-lg text-xs font-medium border transition-colors',
                    divisionName === t('divisionWomen')
                      ? 'bg-card text-foreground font-bold border-border/70'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  {t('divisionWomen')}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('juniors')}
                  className={cn(
                    'h-7 px-2.5 rounded-lg text-xs font-medium border transition-colors',
                    divisionName === t('divisionJuniors')
                      ? 'bg-card text-foreground font-bold border-border/70'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  {t('divisionJuniors')}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('lucky_loser')}
                  className={cn(
                    'h-7 px-2.5 rounded-lg text-xs font-medium border transition-colors',
                    isConsolation
                      ? 'bg-card text-foreground font-bold border-border/70'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  {t('divisionLuckyLoser')}
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('custom')}
                  className={cn(
                    'h-7 px-2.5 rounded-lg text-xs font-medium border transition-colors',
                    !isConsolation && divisionName !== t('divisionWomen') && divisionName !== t('divisionJuniors')
                      ? 'bg-card text-foreground font-bold border-border/70'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  Custom
                </button>
              </div>
            </div>

            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5 col-span-1 sm:col-span-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('divisionName')}
                </Label>
                <Input
                  value={divisionName}
                  onChange={(e) => setDivisionName(e.target.value)}
                  placeholder="e.g. Women / Kobiety"
                  required
                  className="h-10 text-sm rounded-xl bg-card border-border/70"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('gameModeLabel')}
                </Label>
                <select
                  value={gameMode}
                  onChange={(e) => setGameMode(e.target.value)}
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
                  value={bracketType}
                  onChange={(e) => setBracketType(e.target.value)}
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
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(parseInt(e.target.value, 10) || 16)}
                  className="h-10 text-sm rounded-xl bg-card border-border/70 font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {tTourn('matchLength')}
                </Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={legsToWin}
                  onChange={(e) => setLegsToWin(parseInt(e.target.value, 10) || 2)}
                  className="h-10 text-sm rounded-xl bg-card border-border/70 font-mono"
                />
              </div>
            </div>

            {/* Board Picker for new division */}
            <div className="flex flex-col gap-2 pt-2 border-t border-border/40">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('boardAllocationTitle')}
              </span>
              <DivisionBoardPicker
                totalVenueBoards={totalVenueBoards}
                selectedBoards={assignedBoards}
                onChange={setAssignedBoards}
                otherDivisionsAllocations={otherAllocations}
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddOpen(false)}
                className="rounded-xl h-9 text-xs"
              >
                {tCommon('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl h-9 text-xs font-semibold gap-1.5"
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
