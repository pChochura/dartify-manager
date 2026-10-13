'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Loader2, Search, UserCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

  return (
    <Card className="border border-border/70 bg-card/25 backdrop-blur-[2px] rounded-3xl shadow-sm">
      <CardHeader className="p-6 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              <span>{t('waitingLobby')}</span>
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">{t('waitingLobbySubtitle')}</CardDescription>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Confirmed players counter */}
            <Badge
              variant="outline"
              className={`font-mono text-xs px-2.5 py-1 rounded-lg gap-1.5 ${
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

            {/* Total Capacity counter */}
            <Badge
              variant="outline"
              className={`font-mono text-xs px-2.5 py-1 rounded-lg ${
                roster.isFull
                  ? 'border-amber-500/30 text-amber-400 bg-amber-500/10'
                  : 'border-border/70 bg-muted/30'
              }`}
            >
              {roster.players.length} / {maxPlayers}
            </Badge>

            {/* Confirm all button */}
            {isOpen && hasUnconfirmed && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={roster.isConfirmingAll}
                onClick={roster.confirmAll}
                className="rounded-xl gap-1.5 text-xs h-9 px-3 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 font-semibold transition-colors"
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

            {isOpen && (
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
            )}
          </div>
        </div>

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
          />
        )}

        {/* Filter pills & search */}
        {roster.players.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2">
            <div className="flex items-center gap-1.5 overflow-x-auto stylized-scrollbar py-0.5">
              <button
                type="button"
                onClick={() => roster.setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  roster.statusFilter === 'all'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'bg-muted/40 text-muted-foreground hover:bg-muted/70'
                }`}
              >
                {t('rosterFilter.all') || 'Wszyscy'} ({roster.rosterStats.total})
              </button>

              <button
                type="button"
                onClick={() => roster.setStatusFilter('confirmed')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  roster.statusFilter === 'confirmed'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-muted/40 text-muted-foreground hover:bg-muted/70'
                }`}
              >
                {t('rosterFilter.confirmed') || 'Potwierdzeni'} ({roster.rosterStats.confirmed})
              </button>

              <button
                type="button"
                onClick={() => roster.setStatusFilter('registered')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  roster.statusFilter === 'registered'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-muted/40 text-muted-foreground hover:bg-muted/70'
                }`}
              >
                {t('rosterFilter.registered') || 'Oczekujący'} ({roster.rosterStats.registered})
              </button>

              {roster.rosterStats.absent > 0 && (
                <button
                  type="button"
                  onClick={() => roster.setStatusFilter('absent')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    roster.statusFilter === 'absent'
                      ? 'bg-destructive/20 text-destructive border border-destructive/30'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted/70'
                  }`}
                >
                  {t('rosterFilter.absent') || 'Nieobecni'} ({roster.rosterStats.absent})
                </button>
              )}
            </div>

            <div className="relative w-full sm:w-56 shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60" />
              <Input
                value={roster.searchQuery}
                onChange={(e) => roster.setSearchQuery(e.target.value)}
                placeholder={t('playersManagement.searchPlaceholder')}
                className="pl-8 text-xs h-8 rounded-xl bg-background/40"
              />
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="p-6 pt-0">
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
      </CardContent>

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
    </Card>
  );
}
