'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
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
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader onClose={() => onOpenChange(false)}>
          <DialogTitle>
            {t('title')}
          </DialogTitle>
          <DialogDescription>
            {t('subtitle')}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="p-4 sm:p-6">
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
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
