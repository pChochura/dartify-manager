'use client';

import { useTranslations } from 'next-intl';
import { Search, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { BulkAddDialog } from './BulkAddDialog';
import { PlayerRosterList } from './PlayerRosterList';
import { SingleAddForm } from './SingleAddForm';
import type { RosterPlayer, Translator } from './model';
import { useRosterManager } from './useRosterManager';

interface ManualPlayerManagerProps {
  tournamentId: string;
  players: RosterPlayer[];
  maxPlayers: number;
  isOpen: boolean;
}

const SEARCH_THRESHOLD = 6;

export function ManualPlayerManager({ tournamentId, players, maxPlayers, isOpen }: ManualPlayerManagerProps) {
  const t = useTranslations('Tournament') as unknown as Translator;
  const roster = useRosterManager({ tournamentId, players, maxPlayers, isOpen, t });

  return (
    <Card className="border border-border/70 bg-card/50 backdrop-blur-sm rounded-3xl shadow-sm">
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

        {roster.players.length > SEARCH_THRESHOLD && (
          <div className="relative mt-2">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              value={roster.searchQuery}
              onChange={(e) => roster.setSearchQuery(e.target.value)}
              placeholder={t('playersManagement.searchPlaceholder')}
              className="pl-9 text-xs sm:text-sm h-9 sm:h-10 rounded-xl bg-background/40"
            />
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
          onRemove={roster.removePlayer}
        />
      </CardContent>
    </Card>
  );
}
