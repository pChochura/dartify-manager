'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Loader2, Search, UserCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { RegistrationFieldDefinition } from '@/domain/tournament/registration-fields';
import { BulkAddDialog } from './BulkAddDialog';
import { PlayerDetailsDialog } from './PlayerDetailsDialog';
import { PlayerRosterList } from './PlayerRosterList';
import { SingleAddForm } from './SingleAddForm';
import type { RosterPlayer, Translator } from './model';
import { useRosterManager } from './useRosterManager';

interface ManualPlayerManagerProps {
  tournamentId: string;
  players: RosterPlayer[];
  maxPlayers: number;
  isOpen: boolean;
  registrationFields?: RegistrationFieldDefinition[];
}

export function ManualPlayerManager({
  tournamentId,
  players,
  maxPlayers,
  isOpen,
  registrationFields = [],
}: ManualPlayerManagerProps) {
  const t = useTranslations('Tournament') as unknown as Translator;
  const roster = useRosterManager({ tournamentId, players, maxPlayers, isOpen, t });

  const hasUnconfirmed = roster.rosterStats.registered > 0;
  const showSearch = roster.players.length > 5 || roster.searchQuery.length > 0;

  return (
    <div className="rounded-2xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden shadow-xs">
      {/* Hairline Divided Header */}
      <div className="p-4 sm:p-5 border-b border-border/40 bg-muted/5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shrink-0">
              <Users className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">
                {t('waitingLobby')}
              </h2>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {t('waitingLobbySubtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Total Capacity counter */}
            <Badge
              variant="outline"
              className={`font-mono text-xs h-8 px-2.5 rounded-lg border ${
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
              className={`font-mono text-xs h-8 px-2.5 rounded-lg border gap-1.5 ${
                roster.rosterStats.canStart
                  ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                  : 'border-amber-500/30 text-amber-400 bg-amber-500/10'
              }`}
            >
              <UserCheck className="size-3.5" />
              <span>
                {roster.rosterStats.confirmed} {t('rosterStats.confirmedBadge') || 'potwierdzonych'}
              </span>
            </Badge>

            {/* Quick Confirm-all button */}
            {isOpen && hasUnconfirmed && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={roster.isConfirmingAll}
                onClick={roster.confirmAll}
                className="h-8 px-3 rounded-lg border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 font-semibold text-xs gap-1.5 transition-colors enabled:active:scale-[0.96]"
                title={t('checkIn.confirmAll') || 'Potwierdź obecność wszystkich oczekujących graczy'}
              >
                {roster.isConfirmingAll ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )}
                <span>
                  {t('checkIn.confirmAllBtn', { count: roster.rosterStats.registered }) ||
                    `Potwierdź (${roster.rosterStats.registered})`}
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
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              value={roster.searchQuery}
              onChange={(e) => roster.setSearchQuery(e.target.value)}
              placeholder={t('playersManagement.searchPlaceholder')}
              className="pl-8 text-xs h-8 rounded-xl bg-background/40 border-border/40"
            />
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
          removingId={roster.removingId}
          updatingCheckInId={roster.updatingCheckInId}
          updatingFeeId={roster.updatingFeeId}
          onRemove={roster.removePlayer}
          onToggleCheckIn={roster.toggleCheckIn}
          onToggleFee={roster.toggleFee}
          onMarkAbsent={roster.markAbsent}
          onSelectPlayer={roster.setEditingPlayer}
        />
      </div>

      {/* Player details & custom registration fields dialog */}
      <PlayerDetailsDialog
        t={t}
        player={roster.editingPlayer}
        registrationFields={registrationFields}
        open={Boolean(roster.editingPlayer)}
        onOpenChange={(open) => !open && roster.setEditingPlayer(null)}
        isSaving={roster.isSavingDetails}
        error={roster.detailsError}
        onSave={roster.updatePlayerDetails}
      />
    </div>
  );
}
