'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
  User,
  UserCheck,
  Users,
  X,
  Globe,
} from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { TooltipGuide } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import type { TournamentPhase } from '@/domain/tournament/phases';
import type { MatchRow, ThrowRow } from '@/types/rows';
import { fetchTournamentThrowsClient } from '@/lib/supabase/realtime';
import { TournamentStatsLeaderboard } from '@/features/tournament-stats/TournamentStatsLeaderboard';
import { BulkAddDialog } from './BulkAddDialog';
import { ImportFromNakkaDialog } from '@/features/tournament-import-export/ImportFromNakkaDialog';
import { PlayerDetailsDialog } from './PlayerDetailsDialog';
import { PlayerRosterList } from './PlayerRosterList';
import { SingleAddForm } from './SingleAddForm';
import { SubstitutePlayerDialog } from './SubstitutePlayerDialog';
import type { RosterPlayer, Translator } from './model';
import { useRosterManager } from './useRosterManager';

interface ManualPlayerManagerProps {
  tournamentId: string;
  players: RosterPlayer[];
  archivedPlayers?: RosterPlayer[];
  maxPlayers: number;
  isOpen: boolean;
  tournamentStatus?: string;
  registrationFields?: RegistrationFieldDefinition[];
  requiresFee?: boolean;
  entryFeeAmount?: string | null;
  teamFormat?: 'singles' | 'doubles';
  doublesRegistrationMode?: 'pairs_only' | 'open_individuals';
  matches?: MatchRow[];
  phases?: TournamentPhase[];
}

export function ManualPlayerManager({
  tournamentId,
  players,
  archivedPlayers,
  maxPlayers,
  isOpen,
  tournamentStatus,
  registrationFields = [],
  requiresFee = true,
  entryFeeAmount,
  teamFormat = 'singles',
  doublesRegistrationMode = 'pairs_only',
  matches = [],
  phases = [],
}: ManualPlayerManagerProps) {
  const t = useTranslations('Tournament') as unknown as Translator;
  const tCommon = useTranslations('Common');
  const roster = useRosterManager({
    tournamentId,
    players,
    archivedPlayers,
    maxPlayers,
    isOpen,
    t,
    teamFormat,
    doublesRegistrationMode,
  });
  const [showArchived, setShowArchived] = useState(false);
  const [substitutingPlayer, setSubstitutingPlayer] = useState<RosterPlayer | null>(null);
  const [selectedSoloIds, setSelectedSoloIds] = useState<string[]>([]);
  const [isNakkaOpen, setIsNakkaOpen] = useState(false);
  const [subView, setSubView] = useState<'stats' | 'roster'>(() =>
    !isOpen && tournamentStatus ? 'stats' : 'roster'
  );
  const [throws, setThrows] = useState<ThrowRow[]>([]);

  React.useEffect(() => {
    if (isOpen || !matches || matches.length === 0) return;
    let cancelled = false;
    const matchIds = matches.map((m) => m.id);
    fetchTournamentThrowsClient(matchIds)
      .then((rows) => {
        if (!cancelled && rows.length > 0) {
          setThrows(rows);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, matches]);

  const isDoubles = teamFormat === 'doubles';
  const isPairsOnly = isDoubles && doublesRegistrationMode === 'pairs_only';
  const completePlayers = isDoubles ? roster.players.filter((p) => !p.is_unpaired) : roster.players;
  const unpairedPlayers = isDoubles ? roster.players.filter((p) => p.is_unpaired) : [];
  const checkedInSoloCount = unpairedPlayers.filter((p) => p.check_in_status === 'confirmed').length;
  const confirmedTeams = roster.rosterStats.confirmedTeamsCount ?? roster.rosterStats.confirmed;
  const missingTeams = isPairsOnly ? Math.max(0, maxPlayers - confirmedTeams) : 0;

  const hasUnconfirmed = roster.rosterStats.registered > 0;
  const unpaidCount = roster.players.filter((p) => !p.fee_paid).length;
  const hasUnpaid = requiresFee && unpaidCount > 0;
  const showSearch = roster.players.length > 5 || roster.searchQuery.length > 0;

  return (
    <>
      {!isOpen && (
        <div className="flex items-center gap-1.5 p-0 bg-transparent border-0 mb-4 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSubView('stats')}
            className={cn(
              'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 transition-colors',
              subView === 'stats'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
            )}
          >
            <Trophy className="size-3.5 text-primary" />
            <span>{t('roster.subTabStats')}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSubView('roster')}
            className={cn(
              'h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 transition-colors',
              subView === 'roster'
                ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
            )}
          >
            <Users className="size-3.5 text-muted-foreground" />
            <span>{t('roster.subTabManagement')}</span>
          </Button>
        </div>
      )}

      {!isOpen && subView === 'stats' ? (
        <TournamentStatsLeaderboard
          matches={matches}
          players={roster.players}
          phases={phases}
          throws={throws}
        />
      ) : (
        <div className="rounded-2xl border border-border/40 bg-card shadow-xs overflow-hidden flex flex-col max-h-[calc(100dvh-10rem)] sm:max-h-[calc(100vh-10.5rem)]">
        {/* Pinned Top Header Card: White, non-bleeding, fixed at top of container */}
        <div className="p-4 sm:p-5 border-b border-border/40 bg-card flex flex-col gap-4 shrink-0 z-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="size-5 text-muted-foreground shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-foreground">
                {t('waitingLobby')}
              </h2>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {t('waitingLobbySubtitle')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0 w-full sm:w-auto">
            {/* Total Capacity counter */}
            <Badge
              variant="outline"
              className={`font-mono text-xs font-semibold h-8 min-h-8 px-2.5 rounded-lg border flex items-center justify-center text-center w-full sm:w-auto ${
                roster.isFull
                  ? 'border-amber-500/30 text-amber-400 bg-amber-500/10'
                  : 'border-border/60 bg-muted/20 text-muted-foreground'
              }`}
            >
              {isDoubles
                ? t('teamsLimitBadge', { count: completePlayers.length, max: maxPlayers })
                : `${roster.players.length} / ${maxPlayers}`}
            </Badge>

            {/* Confirmed players counter */}
            <Badge
              variant="outline"
              className={`font-mono text-xs font-semibold h-8 min-h-8 px-2.5 rounded-lg border gap-1.5 flex items-center justify-center text-center w-full sm:w-auto ${
                roster.rosterStats.canStart
                  ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                  : 'border-amber-500/30 text-amber-400 bg-amber-500/10'
              }`}
            >
              <UserCheck className="size-3.5 shrink-0" />
              <span className="truncate">
                {isDoubles
                  ? t('confirmedTeamsBadge', { count: confirmedTeams })
                  : `${roster.rosterStats.confirmed} ${t('rosterStats.confirmedBadge') || 'potwierdzonych'}`}
              </span>
            </Badge>

            {/* Quick Confirm-all button */}
            {isOpen && hasUnconfirmed && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={roster.isConfirmingAll}
                onClick={roster.confirmAll}
                className={`h-8 min-h-8 px-3 rounded-lg border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 font-semibold text-xs gap-1.5 transition-colors enabled:active:scale-[0.96] flex items-center justify-center text-center w-full sm:w-auto ${
                  !hasUnpaid ? 'col-span-2 sm:col-span-1' : ''
                }`}
                title={t('checkIn.confirmAll') || 'Potwierdź obecność wszystkich oczekujących graczy'}
              >
                {roster.isConfirmingAll ? (
                  <Loader2 className="size-3.5 animate-spin shrink-0" />
                ) : (
                  <CheckCircle2 className="size-3.5 shrink-0" />
                )}
                <span>
                  {t('checkIn.confirmAllBtn', { count: roster.rosterStats.registered }) ||
                    `Potwierdź (${roster.rosterStats.registered})`}
                </span>
              </Button>
            )}

            {/* Quick Mark-all-fee-paid button */}
            {isOpen && hasUnpaid && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={roster.isMarkingAllFeePaid}
                onClick={roster.markAllFeePaid}
                className={`h-8 min-h-8 px-3 rounded-lg border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 font-semibold text-xs gap-1.5 transition-colors enabled:active:scale-[0.96] cursor-pointer flex items-center justify-center text-center w-full sm:w-auto ${
                  !hasUnconfirmed ? 'col-span-2 sm:col-span-1' : ''
                }`}
                title={t('markAllFeePaid') || 'Oznacz wpisowe wszystkich graczy jako opłacone'}
              >
                {roster.isMarkingAllFeePaid ? (
                  <Loader2 className="size-3.5 animate-spin shrink-0" />
                ) : (
                  <Banknote className="size-3.5 shrink-0" />
                )}
                <span>
                  {t('markAllFeePaidBtn', { count: unpaidCount }) ||
                    `Opłać (${unpaidCount})`}
                </span>
              </Button>
            )}
          </div>
        </div>

        {/* Unified Add Bar */}
        {isOpen && (
          <SingleAddForm
            t={t}
            nickname={roster.singleNickname}
            onNicknameChange={roster.changeSingleNickname}
            isFull={roster.isFull}
            maxPlayers={maxPlayers}
            isAdding={roster.isAddingSingle}
            error={roster.singleError}
            onSubmit={roster.addSingle}
            isDoubles={isDoubles}
            onSubmitSolo={(p1) =>
              roster.addSingle({
                teamPlayer1Name: p1,
                isUnpaired: true,
              })
            }
            onSubmitPair={(p1, p2, name) =>
              roster.addSingle({
                teamName: name,
                teamPlayer1Name: p1,
                teamPlayer2Name: p2,
                isUnpaired: false,
              })
            }
            bulkAddButton={
              <div className="flex items-center gap-1.5 shrink-0">
                <BulkAddDialog
                  t={t}
                  open={roster.isBulkOpen}
                  onOpenChange={roster.setIsBulkOpen}
                  isFull={roster.isFull}
                  maxPlayers={maxPlayers}
                  remainingSlots={roster.remainingSlots}
                  text={roster.bulkText}
                  onTextChange={roster.setBulkText}
                  analysis={roster.bulkAnalysis}
                  error={roster.bulkError}
                  isAdding={roster.isAddingBulk}
                  onSubmit={roster.addBulk}
                  isDoubles={isDoubles}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={roster.isFull}
                  onClick={() => setIsNakkaOpen(true)}
                  className="h-9 px-3 rounded-control gap-1.5 text-xs font-semibold border-border/60 hover:bg-muted/40 enabled:active:scale-[0.96] shrink-0"
                  title={t('playersManagement.importFromNakka')}
                >
                  <Globe className="size-3.5 text-muted-foreground" />
                  <span className="hidden sm:inline">Nakka</span>
                </Button>
              </div>
            }
          />
        )}

        {/* Live Search - only shown when roster has 6+ players or query active */}
        {showSearch && (
          <div className="relative w-full">
            <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 pointer-events-none" />
            <Input
              value={roster.searchQuery}
              onChange={(e) => roster.setSearchQuery(e.target.value)}
              placeholder={t('playersManagement.searchPlaceholder')}
              className="pl-8 pr-8 text-xs h-8 rounded-xl bg-background/40 border-border/40"
            />
            {roster.searchQuery ? (
              <IconButton
                label={tCommon('clear')}
                size="sm"
                onClick={() => roster.setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 size-6 text-muted-foreground hover:text-foreground [&_svg]:size-3.5"
              >
                <X />
              </IconButton>
            ) : null}
          </div>
        )}
      </div>

      {/* Scrollable Body: Unpaired Free Agents + Player Roster + Removed Drawer */}
      <div className="flex-1 overflow-y-auto overscroll-contain stylized-scrollbar min-h-0 bg-card">

      {/* Unpaired Free Agents Pool (Doubles Only) */}
      {isDoubles && isOpen && unpairedPlayers.length > 0 && (
        <div className="p-4 sm:p-5 border-b border-border/40 bg-amber-500/[0.04] flex flex-col gap-3">
          {roster.pairingError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{roster.pairingError}</span>
            </div>
          )}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  {t('unpairedPlayersSection', { count: unpairedPlayers.length })}
                </h3>
                <Badge variant="outline" className="border-amber-500/30 text-amber-700 dark:text-amber-400 bg-amber-500/10 text-[10px]">
                  {unpairedPlayers.length}
                </Badge>
                {checkedInSoloCount > 0 && (
                  <Badge variant="outline" className="border-emerald-500/30 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 text-[10px]">
                    {checkedInSoloCount} {t('checkIn.confirmed') || 'potwierdzonych'}
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {isPairsOnly && missingTeams > 0
                  ? t('missingTeamsDesc', { missing: missingTeams, eligible: checkedInSoloCount })
                  : isPairsOnly && missingTeams === 0
                  ? t('noMissingTeamsNotice')
                  : t('unpairedPlayersDesc')}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedSoloIds.length === 2 && (
                <Button
                  type="button"
                  size="sm"
                  disabled={roster.isPairing || (isPairsOnly && missingTeams === 0)}
                  onClick={async () => {
                    await roster.pairSoloPlayers(selectedSoloIds[0], selectedSoloIds[1]);
                    setSelectedSoloIds([]);
                  }}
                  className="h-8 px-3 rounded-xl text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5"
                >
                  {roster.isPairing ? <Loader2 className="size-3.5 animate-spin" /> : <Users className="size-3.5" />}
                  <span>{t('pairSelectedBtn', { count: 2 })}</span>
                </Button>
              )}

              {unpairedPlayers.length >= 2 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={roster.isPairing || (isPairsOnly && missingTeams === 0)}
                  onClick={() => roster.blindDrawSoloPlayers()}
                  className="h-8 px-3 rounded-xl text-xs font-semibold border-amber-500/40 hover:bg-amber-500/10 text-amber-400 gap-1.5 disabled:opacity-50"
                  title={isPairsOnly && missingTeams === 0 ? t('noMissingTeamsNotice') : undefined}
                >
                  {roster.isPairing ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                  <span>
                    {isPairsOnly && missingTeams > 0
                      ? t('drawMissingTeamsBtn', { count: Math.min(Math.floor((checkedInSoloCount >= 2 ? checkedInSoloCount : unpairedPlayers.length) / 2), missingTeams) })
                      : t('blindDrawBtn')}
                  </span>
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {unpairedPlayers.map((player) => {
              const isSelected = selectedSoloIds.includes(player.id);
              return (
                <Button
                  key={player.id}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedSoloIds((prev) =>
                      isSelected
                        ? prev.filter((id) => id !== player.id)
                        : prev.length < 2
                        ? [...prev, player.id]
                        : [prev[1], player.id]
                    );
                  }}
                  className={cn(
                    'h-8 px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-2 transition-all cursor-pointer',
                    isSelected
                      ? 'border-primary/60 bg-primary/20 text-primary shadow-xs hover:bg-primary/25 hover:text-primary'
                      : 'border-border/40 bg-muted/20 text-foreground hover:bg-muted/35 hover:border-border/60'
                  )}
                >
                  <User className="size-3.5 text-muted-foreground" />
                  <span>{player.team_player1_name || player.nickname}</span>
                  {isSelected && <Check className="size-3 text-primary shrink-0" />}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Roster List */}
      <div className="p-0">
        <PlayerRosterList
          t={t}
          players={roster.players}
          filteredPlayers={roster.filteredPlayers}
          isOpen={isOpen}
          tournamentStatus={tournamentStatus}
          requiresFee={requiresFee}
          removingId={roster.removingId}
          updatingCheckInId={roster.updatingCheckInId}
          updatingFeeId={roster.updatingFeeId}
          onRemove={roster.removePlayer}
          onToggleCheckIn={roster.toggleCheckIn}
          onToggleFee={roster.toggleFee}
          onMarkAbsent={roster.markAbsent}
          onSelectPlayer={roster.setEditingPlayer}
          onSubstitutePlayer={(p) => setSubstitutingPlayer(p)}
          onUnpairPlayer={roster.unpairPlayer}
        />
      </div>

      {/* Removed Players Drawer */}
      {roster.archivedPlayers.length > 0 && (
        <div className="border-t border-border/40 bg-muted/5">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowArchived((prev) => !prev)}
            className="w-full h-auto px-4 sm:px-5 py-3 flex items-center justify-between text-xs text-muted-foreground hover:text-foreground hover:bg-transparent font-normal rounded-none"
          >
            <div className="flex items-center gap-2 font-medium">
              <Trash2 className="size-3.5 text-muted-foreground/70" />
              <span>
                {t('roster.removedPlayersDrawer', { count: roster.archivedPlayers.length }) ||
                  `Usunięci zawodnicy (${roster.archivedPlayers.length})`}
              </span>
            </div>
            {showArchived ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </Button>

          {showArchived && (
            <div className="px-4 sm:px-5 pb-4 flex flex-col divide-y divide-border/20">
              {roster.archivedPlayers.map((player, idx) => (
                <div
                  key={player.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs group hover:bg-muted/10 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="font-mono text-xs font-bold text-muted-foreground/50 w-6 text-right shrink-0">
                      #{idx + 1}
                    </span>

                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => roster.setEditingPlayer(player)}
                      className="h-auto p-0 text-left font-semibold text-sm truncate hover:text-primary hover:bg-transparent group-hover:text-foreground line-through text-muted-foreground"
                      title={t('playerDetails.open')}
                    >
                      <span>{player.nickname}</span>
                    </Button>

                    <TooltipGuide content={t('playerDetails.viewProfile')}>
                      <Link
                        href={`/player/${player.user_id || player.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-muted-foreground hover:text-primary rounded-md hover:bg-muted/30"
                        aria-label={t('playerDetails.viewProfile')}
                      >
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </TooltipGuide>
                  </div>

                  {isOpen && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={roster.restoringPlayerId === player.id}
                      onClick={() => roster.restorePlayer(player.id)}
                      className="h-7 px-2.5 rounded-lg text-xs font-semibold gap-1.5 border-border/60 hover:bg-muted/30 text-foreground enabled:active:scale-[0.96] shrink-0"
                    >
                      {roster.restoringPlayerId === player.id ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <RotateCcw className="size-3 text-primary" />
                      )}
                      <span>{t('roster.restorePlayerBtn')}</span>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
      )}

      {/* Player details & custom registration fields dialog */}
      <PlayerDetailsDialog
        t={t}
        player={roster.editingPlayer}
        registrationFields={registrationFields}
        requiresFee={requiresFee}
        entryFeeAmount={entryFeeAmount}
        open={Boolean(roster.editingPlayer)}
        onOpenChange={(open) => !open && roster.setEditingPlayer(null)}
        isSaving={roster.isSavingDetails}
        error={roster.detailsError}
        isOpen={isOpen}
        tournamentStatus={tournamentStatus}
        onRestore={roster.restorePlayer}
        isRestoring={Boolean(roster.restoringPlayerId)}
        onOpenSubstitute={(p) => setSubstitutingPlayer(p)}
        onSubstitute={roster.substitutePlayer}
        isSubstituting={roster.isSubstituting}
        substituteError={roster.substituteError}
        isDoubles={isDoubles}
        onSave={roster.updatePlayerDetails}
      />

      {/* Standalone Dedicated Substitute Player Dialog */}
      <SubstitutePlayerDialog
        open={Boolean(substitutingPlayer)}
        onOpenChange={(open) => !open && setSubstitutingPlayer(null)}
        player={substitutingPlayer}
        onSubstitute={roster.substitutePlayer}
        isSubstituting={roster.isSubstituting}
        error={roster.substituteError}
      />

      {/* Floating Undo Removal Toast */}
      {roster.undoState && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-2rem)] max-w-md p-3.5 rounded-2xl bg-card/95 backdrop-blur-xl border border-border/70 shadow-2xl flex items-center justify-between gap-3 animate-in fade-in-0 slide-in-from-bottom-5 duration-200"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <RotateCcw className="size-4 text-primary shrink-0" />
            <p className="text-xs font-medium text-foreground truncate">
              {t('roster.playerRemoved', { name: roster.undoState.player.nickname }) ||
                `Gracz ${roster.undoState.player.nickname} został usunięty.`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={roster.undoRemove}
              className="h-8 px-3.5 rounded-xl text-xs font-bold gap-1.5 shadow-xs enabled:active:scale-[0.96]"
            >
              <RotateCcw className="size-3.5" />
              <span>{t('roster.undoBtn') || 'Cofnij'}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={roster.dismissUndo}
              className="size-8 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors"
              aria-label="Dismiss"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Nakka (n01) Tournament Roster Importer Dialog */}
      <ImportFromNakkaDialog
        isOpen={isNakkaOpen}
        onClose={() => setIsNakkaOpen(false)}
        tournamentId={tournamentId}
      />
    </>
  );
}
