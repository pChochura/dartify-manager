'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { GroupStandingsView } from './GroupStandingsView';
import type { GroupOverview } from '@/domain/tournament/player-in-play';
import type { MatchRow, PlayerRow, BoardRow } from '@/types/rows';

interface GroupStandingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: GroupOverview[];
  qualifiersPerGroup?: number;
  highlightPlayerId?: string | null;
  defaultGroupNumber?: number | null;
  playerMap?: Map<string, PlayerRow>;
  boardMap?: Map<string, BoardRow>;
  onSelectMatch?: (match: MatchRow) => void;
}

export function GroupStandingsDialog({
  open,
  onOpenChange,
  groups,
  qualifiersPerGroup = 2,
  highlightPlayerId,
  defaultGroupNumber,
  playerMap,
  boardMap,
  onSelectMatch,
}: GroupStandingsDialogProps) {
  const t = useTranslations('GroupStage');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-full sm:max-w-4xl max-h-[92dvh] flex flex-col p-4 sm:p-6 overflow-hidden motion-safe:animate-in motion-safe:fade-in-0 duration-200"
      >
        <DialogHeader className="shrink-0 pb-3 border-b border-border/40">
          <DialogTitle className="text-lg font-bold tracking-tight text-foreground flex items-center gap-2">
            <span>{t('title')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('subtitle')}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto stylized-scrollbar py-2 pr-1">
          <GroupStandingsView
            groups={groups}
            qualifiersPerGroup={qualifiersPerGroup}
            highlightPlayerId={highlightPlayerId}
            defaultGroupNumber={defaultGroupNumber}
            playerMap={playerMap}
            boardMap={boardMap}
            onSelectMatch={onSelectMatch}
            variant="dialog"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
