'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TooltipGuide } from '@/components/ui/tooltip';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { BulkAddDialog } from './BulkAddDialog';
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
}: ManualPlayerManagerProps) {
  const t = useTranslations('Tournament') as unknown as Translator;
  const tCommon = useTranslations('Common');
  const roster = useRosterManager({ tournamentId, players, archivedPlayers, maxPlayers, isOpen, t });
  const [showArchived, setShowArchived] = useState(false);
  const [substitutingPlayer, setSubstitutingPlayer] = useState<RosterPlayer | null>(null);

  const hasUnconfirmed = roster.rosterStats.registered > 0;
  const unpaidCount = roster.players.filter((p) => !p.fee_paid).length;
  const hasUnpaid = requiresFee && unpaidCount > 0;
  const showSearch = roster.players.length > 5 || roster.searchQuery.length > 0;

  return (
    <div className="rounded-2xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden shadow-xs">
      {/* Hairline Divided Header */}
      <div className="p-4 sm:p-5 border-b border-border/40 bg-muted/5 flex flex-col gap-4">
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
              {roster.players.length} / {maxPlayers}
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
                {roster.rosterStats.confirmed} {t('rosterStats.confirmedBadge') || 'potwierdzonych'}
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
            bulkAddButton={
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
              />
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
              <button
                type="button"
                onClick={() => roster.setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded-md"
                aria-label={tCommon('clear')}
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        )}
      </div>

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
        />
      </div>

      {/* Removed Players Drawer */}
      {roster.archivedPlayers.length > 0 && (
        <div className="border-t border-border/40 bg-muted/5">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="w-full px-4 sm:px-5 py-3 flex items-center justify-between text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <div className="flex items-center gap-2 font-medium">
              <Trash2 className="size-3.5 text-muted-foreground/70" />
              <span>
                {t('roster.removedPlayersDrawer', { count: roster.archivedPlayers.length }) ||
                  `Usunięci zawodnicy (${roster.archivedPlayers.length})`}
              </span>
            </div>
            {showArchived ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {showArchived && (
            <div className="px-4 sm:px-5 pb-4 flex flex-col divide-y divide-border/20">
              {roster.archivedPlayers.map((player) => (
                <div
                  key={player.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs group hover:bg-muted/10 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="font-mono text-xs font-bold text-muted-foreground/50 w-6 text-right shrink-0">
                      {player.seed_number ? `#${player.seed_number}` : '-'}
                    </span>

                    <button
                      type="button"
                      onClick={() => roster.setEditingPlayer(player)}
                      className="text-left font-semibold text-sm truncate hover:text-primary transition-colors cursor-pointer group-hover:text-foreground line-through text-muted-foreground"
                      title={t('playerDetails.open')}
                    >
                      <span>{player.nickname}</span>
                    </button>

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
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-2rem)] max-w-md p-3.5 rounded-2xl bg-card/95 backdrop-blur-xl border border-border/70 shadow-2xl flex items-center justify-between gap-3 animate-in fade-in-0 slide-in-from-bottom-5 duration-200"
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
    </div>
  );
}
