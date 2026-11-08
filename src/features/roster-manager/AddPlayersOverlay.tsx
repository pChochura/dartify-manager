'use client';

import React, { useState, useRef, useEffect, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ClipboardList,
  Globe,
  Loader2,
  Plus,
  User,
  Users,
} from '@/components/icons';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  fetchNakkaTournamentAction,
  importNakkaPlayersAction,
} from '@/app/actions/nakka';
import type { PlannedNakkaImport } from '@/domain/integrations/nakka/types';
import type { BulkNameAnalysis } from '@/domain/tournament/roster';
import type { Translator } from './model';

export type AddPlayerTab = 'single' | 'bulk' | 'nakka';

export interface AddPlayersOverlayProps {
  t: Translator;
  tournamentId: string;
  isFull: boolean;
  maxPlayers: number;
  remainingSlots: number;
  isDoubles?: boolean;
  // Single player props
  singleNickname: string;
  onSingleNicknameChange: (val: string) => void;
  isAddingSingle: boolean;
  singleError: string | null;
  onAddSingle: () => void;
  onAddPair?: (player1: string, player2: string, teamName?: string) => void;
  onAddSolo?: (player: string) => void;
  // Bulk props
  bulkText: string;
  onBulkTextChange: (val: string) => void;
  bulkAnalysis: BulkNameAnalysis;
  bulkError: string | null;
  isAddingBulk: boolean;
  onAddBulk: () => void;
  // Callback when any import succeeds
  onRosterUpdated?: () => void;
}

export function AddPlayersOverlay({
  t,
  tournamentId,
  isFull,
  maxPlayers,
  remainingSlots,
  isDoubles = false,
  singleNickname,
  onSingleNicknameChange,
  isAddingSingle,
  singleError,
  onAddSingle,
  onAddPair,
  onAddSolo,
  bulkText,
  onBulkTextChange,
  bulkAnalysis,
  bulkError,
  isAddingBulk,
  onAddBulk,
  onRosterUpdated,
}: AddPlayersOverlayProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AddPlayerTab>('single');

  // Single Doubles State
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [teamName, setTeamName] = useState('');
  const [lastAddedName, setLastAddedName] = useState<string | null>(null);

  // Nakka State
  const [nakkaUrl, setNakkaUrl] = useState('');
  const [isFetchingNakka, setIsFetchingNakka] = useState(false);
  const [isImportingNakka, setIsImportingNakka] = useState(false);
  const [nakkaPreview, setNakkaPreview] = useState<PlannedNakkaImport | null>(null);
  const [nakkaError, setNakkaError] = useState<string | null>(null);
  const [nakkaSuccessCount, setNakkaSuccessCount] = useState<number | null>(null);

  const singleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen && activeTab === 'single') {
      setTimeout(() => {
        singleInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen, activeTab]);

  const handleOpenTab = (tab: AddPlayerTab) => {
    setActiveTab(tab);
    setIsOpen(true);
    setNakkaError(null);
    setLastAddedName(null);
  };

  // Submit Single Player / Team
  const handleSingleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isDoubles && onAddPair) {
      if (p1.trim().length >= 2 && p2.trim().length >= 2) {
        onAddPair(p1.trim(), p2.trim(), teamName.trim() || undefined);
        setLastAddedName(`${p1.trim()} & ${p2.trim()}`);
        setP1('');
        setP2('');
        setTeamName('');
        onRosterUpdated?.();
      } else if (p1.trim().length >= 2 && !p2.trim() && onAddSolo) {
        onAddSolo(p1.trim());
        setLastAddedName(p1.trim());
        setP1('');
        setP2('');
        setTeamName('');
        onRosterUpdated?.();
      }
    } else {
      if (singleNickname.trim().length >= 2) {
        const added = singleNickname.trim();
        onAddSingle();
        setLastAddedName(added);
        onRosterUpdated?.();
      }
    }
  };

  // Submit Bulk
  const handleBulkSubmit = () => {
    onAddBulk();
    onRosterUpdated?.();
  };

  // Fetch Nakka Preview
  const handleFetchNakka = async () => {
    if (!nakkaUrl.trim()) {
      setNakkaError(t('playersManagement.nakkaUrlRequired') || 'Wprowadź link lub ID turnieju Nakka.');
      return;
    }

    setIsFetchingNakka(true);
    setNakkaError(null);
    setNakkaPreview(null);
    setNakkaSuccessCount(null);

    try {
      const res = await fetchNakkaTournamentAction(nakkaUrl);
      if (res.error) {
        setNakkaError(res.error);
      } else if (res.data) {
        setNakkaPreview(res.data);
      }
    } catch {
      setNakkaError(t('playersManagement.nakkaFetchError') || 'Błąd pobierania danych z Nakka.');
    } finally {
      setIsFetchingNakka(false);
    }
  };

  // Confirm Nakka Import
  const handleConfirmNakka = async () => {
    if (!nakkaPreview) return;

    setIsImportingNakka(true);
    setNakkaError(null);

    try {
      const res = await importNakkaPlayersAction(tournamentId, nakkaUrl);
      if (res.error) {
        setNakkaError(res.error);
      } else if (res.success) {
        setNakkaSuccessCount(res.count ?? nakkaPreview.players.length);
        onRosterUpdated?.();
        setTimeout(() => {
          setIsOpen(false);
          setNakkaPreview(null);
          setNakkaUrl('');
        }, 1200);
      }
    } catch {
      setNakkaError(t('playersManagement.nakkaImportError') || 'Błąd importu graczy z Nakka.');
    } finally {
      setIsImportingNakka(false);
    }
  };

  const isDoublesPair = p2.trim().length > 0;
  const canSubmitSingle = isDoubles
    ? !isFull && !isAddingSingle && (isDoublesPair ? p1.trim().length >= 2 && p2.trim().length >= 2 : p1.trim().length >= 2)
    : !isFull && !isAddingSingle && singleNickname.trim().length >= 2;

  const { uniqueNames, exceedsCapacity, willReachLimit } = bulkAnalysis;

  return (
    <>
      {/* 1. Single Entry Button with Context Menu (Dropdown) */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="sm"
            disabled={isFull}
            className="h-9 px-3.5 rounded-xl font-bold gap-1.5 shadow-xs enabled:active:scale-[0.97]"
          >
            <Plus className="size-4" />
            <span>{t('playersManagement.addPlayersBtn') || 'Dodaj graczy'}</span>
            <ChevronDown className="size-3.5 opacity-80" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-64 p-1.5">
          <DropdownMenuItem
            onClick={() => handleOpenTab('single')}
            className="flex items-start gap-2.5 p-2 rounded-lg cursor-pointer"
          >
            <User className="size-4 text-primary shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="font-semibold text-xs text-foreground">
                {t('playersManagement.addSingleOption') || 'Pojedynczy gracz'}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t('playersManagement.addSingleOptionDesc') || 'Wpisz imię lub pseudonim'}
              </span>
            </div>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => handleOpenTab('bulk')}
            className="flex items-start gap-2.5 p-2 rounded-lg cursor-pointer"
          >
            <ClipboardList className="size-4 text-primary shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="font-semibold text-xs text-foreground">
                {t('playersManagement.addBulkOption') || 'Wklej listę graczy'}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t('playersManagement.addBulkOptionDesc') || 'Z notatnika lub Excela'}
              </span>
            </div>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => handleOpenTab('nakka')}
            className="flex items-start gap-2.5 p-2 rounded-lg cursor-pointer"
          >
            <Globe className="size-4 text-primary shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="font-semibold text-xs text-foreground">
                {t('playersManagement.addNakkaOption') || 'Import z Nakka (n01)'}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t('playersManagement.addNakkaOptionDesc') || 'Pobierz listę i rozstawienia'}
              </span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* 2. Unified Add Players Dialog Overlay */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent size="lg">
          <DialogHeader
            icon={<Users className="size-5 text-primary shrink-0" />}
            title={t('playersManagement.addPlayersDialogTitle') || 'Dodaj graczy do turnieju'}
            onClose={() => setIsOpen(false)}
          />

          <DialogBody className="flex flex-col gap-4">
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {t('playersManagement.addPlayersDialogDesc')}
            </p>

            {/* Tier 2 Unboxed Option Tabs */}
            <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as AddPlayerTab)}>
              <TabsList variant="default" className="grid grid-cols-3 w-full gap-2 bg-transparent border-0 p-0 h-9">
                <TabsTrigger value="single" className="h-9 px-3 text-xs font-semibold rounded-xl">
                  {t('playersManagement.tabSingle') || 'Pojedynczy'}
                </TabsTrigger>
                <TabsTrigger value="bulk" className="h-9 px-3 text-xs font-semibold rounded-xl">
                  {t('playersManagement.tabBulk') || 'Wklej listę'}
                </TabsTrigger>
                <TabsTrigger value="nakka" className="h-9 px-3 text-xs font-semibold rounded-xl">
                  {t('playersManagement.tabNakka') || 'Nakka (n01)'}
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {/* TAB 1: Single Player */}
            {activeTab === 'single' && (
              <form onSubmit={handleSingleSubmit} className="flex flex-col gap-3 pt-1">
                {isDoubles && onAddPair ? (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        ref={singleInputRef}
                        value={p1}
                        onChange={(e) => setP1(e.target.value)}
                        placeholder={t('player1NameLabel') || 'Gracz 1 (prowadzący)'}
                        disabled={isFull || isAddingSingle}
                        maxLength={30}
                        className="h-9 rounded-xl text-xs sm:text-sm flex-1"
                      />
                      <Input
                        value={p2}
                        onChange={(e) => setP2(e.target.value)}
                        placeholder={t('player2NameLabel') || 'Gracz 2 (partner)'}
                        disabled={isFull || isAddingSingle}
                        maxLength={30}
                        className="h-9 rounded-xl text-xs sm:text-sm flex-1"
                      />
                    </div>
                    <Input
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder={t('teamNameLabel') || 'Nazwa drużyny (opcjonalnie)'}
                      disabled={isFull || isAddingSingle}
                      maxLength={30}
                      className="h-9 rounded-xl text-xs sm:text-sm"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {t('playersManagement.addPlayerPlaceholder') || 'Pseudonim lub imię gracza'}
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        ref={singleInputRef}
                        value={singleNickname}
                        onChange={(e) => onSingleNicknameChange(e.target.value)}
                        placeholder={
                          isFull
                            ? t('playersManagement.capacityReached', { max: maxPlayers })
                            : t('playersManagement.addPlayerPlaceholder') || 'np. Krzysztof Ratajski'
                        }
                        disabled={isFull || isAddingSingle}
                        maxLength={30}
                        className="h-9 rounded-xl text-xs sm:text-sm flex-1"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={!canSubmitSingle}
                        className="h-9 px-4 rounded-xl font-bold text-xs gap-1.5 shrink-0"
                      >
                        {isAddingSingle ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Plus className="size-3.5" />
                        )}
                        <span>{t('playersManagement.addPlayer') || 'Dodaj'}</span>
                      </Button>
                    </div>
                  </div>
                )}

                {/* Feedback notices */}
                {singleError && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive flex items-center gap-2">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{singleError}</span>
                  </div>
                )}

                {lastAddedName && !singleError && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-400 flex items-center gap-2">
                    <Check className="size-3.5 shrink-0" />
                    <span>{t('playersManagement.playerAddedNotice', { name: lastAddedName }) || `Dodano: ${lastAddedName}`}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/30">
                  <span>{t('playersManagement.slotsRemaining', { count: remainingSlots })}</span>
                  <span>{t('playersManagement.pressEnterHint') || 'Wciśnij Enter, aby dodać kolejnego gracza'}</span>
                </div>
              </form>
            )}

            {/* TAB 2: Bulk Add */}
            {activeTab === 'bulk' && (
              <div className="flex flex-col gap-3 pt-1">
                <Textarea
                  value={bulkText}
                  onChange={(e) => onBulkTextChange(e.target.value)}
                  placeholder={t('playersManagement.bulkAddPlaceholder') || 'Wklej listę graczy (jeden wiersz = jeden gracz)...'}
                  rows={6}
                  className={`font-mono text-xs sm:text-sm leading-relaxed w-full transition-colors ${
                    willReachLimit
                      ? 'border-amber-500/80 focus-visible:ring-amber-500/30'
                      : exceedsCapacity
                      ? 'border-destructive/80'
                      : 'border-border/60'
                  }`}
                />

                {uniqueNames.length > 0 && (
                  <div className="flex items-center justify-between text-xs px-1 text-muted-foreground font-mono text-[11px]">
                    <span>{t('playersManagement.bulkAddCount', { count: uniqueNames.length })}</span>
                    <span>{t('playersManagement.slotsRemaining', { count: remainingSlots })}</span>
                  </div>
                )}

                {bulkError && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive flex items-center gap-2">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{bulkError}</span>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Nakka Import */}
            {activeTab === 'nakka' && (
              <div className="flex flex-col gap-3 pt-1">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t('playersManagement.addNakkaOptionDesc')}
                </p>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t('playersManagement.nakkaUrlLabel') || 'Link lub identyfikator turnieju Nakka (n01)'}
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      value={nakkaUrl}
                      onChange={(e) => {
                        setNakkaUrl(e.target.value);
                        if (nakkaError) setNakkaError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !isFetchingNakka && !isImportingNakka) {
                          e.preventDefault();
                          handleFetchNakka();
                        }
                      }}
                      placeholder="https://n01darts.com/n01/tournament/comp.php?id=... lub t_12345"
                      disabled={isFetchingNakka || isImportingNakka || Boolean(nakkaSuccessCount)}
                      className="h-9 rounded-xl text-xs sm:text-sm font-mono flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleFetchNakka}
                      disabled={isFetchingNakka || isImportingNakka || !nakkaUrl.trim() || Boolean(nakkaSuccessCount)}
                      className="h-9 rounded-xl text-xs font-semibold px-3.5 shrink-0"
                    >
                      {isFetchingNakka ? <Loader2 className="size-3.5 animate-spin" /> : <span>{t('playersManagement.checkNakkaBtn') || 'Sprawdź'}</span>}
                    </Button>
                  </div>
                </div>

                {nakkaError && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive flex items-center gap-2">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{nakkaError}</span>
                  </div>
                )}

                {nakkaSuccessCount && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400 flex items-center gap-2">
                    <Check className="size-4 shrink-0 text-emerald-400" />
                    <span>{t('playersManagement.nakkaImportSuccess', { count: nakkaSuccessCount }) || `Pomyślnie zaimportowano ${nakkaSuccessCount} graczy.`}</span>
                  </div>
                )}

                {nakkaPreview && !nakkaSuccessCount && (
                  <div className="rounded-xl border border-border/60 bg-muted/15 p-3 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between border-b border-border/40 pb-2">
                      <span className="font-bold text-xs text-foreground truncate">
                        {nakkaPreview.name}
                      </span>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {nakkaPreview.players.length} {t('playersManagement.playersUnit') || 'graczy'}
                      </Badge>
                    </div>

                    <div className="max-h-36 overflow-y-auto stylized-scrollbar flex flex-wrap gap-1 p-1 bg-background/50 rounded-lg border border-border/40">
                      {nakkaPreview.players.map((p, idx) => (
                        <div
                          key={idx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border/40 bg-card text-foreground text-[11px]"
                        >
                          <span className="font-mono text-[9px] text-muted-foreground">#{p.seed ?? idx + 1}</span>
                          <span>{p.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsOpen(false)}
              className="h-9 rounded-xl text-xs"
            >
              {t('playersManagement.close') || 'Zamknij'}
            </Button>

            {activeTab === 'bulk' && (
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={handleBulkSubmit}
                disabled={isAddingBulk || uniqueNames.length === 0 || exceedsCapacity}
                className="h-9 rounded-xl text-xs font-semibold gap-1.5"
              >
                {isAddingBulk ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                <span>{t('playersManagement.importBulkBtn') || 'Importuj listę'}</span>
              </Button>
            )}

            {activeTab === 'nakka' && nakkaPreview && !nakkaSuccessCount && (
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={handleConfirmNakka}
                disabled={isImportingNakka}
                className="h-9 rounded-xl text-xs font-semibold gap-1.5"
              >
                {isImportingNakka ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                <span>{t('playersManagement.importNakkaBtn') || 'Zaimportuj uczestników'}</span>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
